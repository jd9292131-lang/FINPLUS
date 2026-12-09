import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import { treasuryMovementFingerprint } from "@/core/finance/fingerprint";
import {
  dateFromISO,
  dateToISO,
  isCurrencyEnabled,
  parseFinancePeriod,
  periodWhere,
  readFinanceJson,
} from "@/core/finance/http";
import { createTreasuryMovementSchema } from "@/core/finance/schemas";
import { withTreasuryTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { searchParams } = new URL(request.url);
    const period = parseFinancePeriod(searchParams);
    if (!period.success) {
      return Response.json(
        { error: "Indique um período válido, com início e fim." },
        { status: 400 },
      );
    }
    const accountId = searchParams.get("accountId") ?? undefined;
    const settings = await prisma.companySettings.findUniqueOrThrow({
      where: { companyId: tenant.companyId },
      select: {
        primaryCurrency: true,
        secondaryCurrencies: true,
        fiscalYearStart: true,
        fiscalYearEnd: true,
      },
    });
    const status = searchParams.get("status") ?? "POSTED";
    if (status !== "POSTED" && status !== "VOIDED") {
      return Response.json({ error: "O estado do movimento não é válido." }, { status: 400 });
    }
    const range = periodWhere(
      period.data.start,
      period.data.end,
      settings.fiscalYearStart,
      settings.fiscalYearEnd,
    );
    const [movements, grouped] = await Promise.all([
      prisma.treasuryMovement.findMany({
        where: {
          companyId: tenant.companyId,
          ...(accountId ? { accountId } : {}),
          status,
          ...(range ? { occurredOn: range } : {}),
        },
        orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
        take: 501,
        include: {
          account: { select: { id: true, name: true, accountType: true } },
        },
      }),
      prisma.treasuryMovement.groupBy({
        by: ["currencyCode", "direction"],
        where: {
          companyId: tenant.companyId,
          status,
          ...(range ? { occurredOn: range } : {}),
          ...(accountId ? { accountId } : {}),
        },
        _sum: { amount: true },
      }),
    ]);
    const aggregates = new Map<
      string,
      { currencyCode: string; inflows: Prisma.Decimal; outflows: Prisma.Decimal }
    >();
    for (const item of grouped) {
      const current = aggregates.get(item.currencyCode) ?? {
        currencyCode: item.currencyCode,
        inflows: new Prisma.Decimal(0),
        outflows: new Prisma.Decimal(0),
      };
      if (item.direction === "INFLOW") {
        current.inflows = item._sum.amount ?? new Prisma.Decimal(0);
      } else {
        current.outflows = item._sum.amount ?? new Prisma.Decimal(0);
      }
      aggregates.set(item.currencyCode, current);
    }

    return Response.json({
      movements: movements.slice(0, 500).map((movement) => ({
        ...movement,
        amount: movement.amount.toString(),
        occurredOn: dateToISO(movement.occurredOn),
      })),
      hasMore: movements.length > 500,
      currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
      fiscalYear: {
        start: settings.fiscalYearStart ? dateToISO(settings.fiscalYearStart) : null,
        end: settings.fiscalYearEnd ? dateToISO(settings.fiscalYearEnd) : null,
      },
      appliedPeriod: periodWhere(
        period.data.start,
        period.data.end,
        settings.fiscalYearStart,
        settings.fiscalYearEnd,
      )
        ? {
            start:
              period.data.start ??
              (settings.fiscalYearStart ? dateToISO(settings.fiscalYearStart) : null),
            end:
              period.data.end ??
              (settings.fiscalYearEnd ? dateToISO(settings.fiscalYearEnd) : null),
          }
        : null,
      flowTotals: [...aggregates.values()].map((item) => ({
        currencyCode: item.currencyCode,
        inflows: item.inflows.toString(),
        outflows: item.outflows.toString(),
        netMovement: item.inflows.minus(item.outflows).toString(),
      })),
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY MOVEMENTS]", error);
    return Response.json(
      { error: "Não foi possível consultar os movimentos de tesouraria." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = createTreasuryMovementSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados do movimento são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withTreasuryTransactionLock(tx, async () => {
        const account = await tx.treasuryAccount.findFirst({
          where: { id: input.accountId, companyId: tenant.companyId },
        });
        if (!account) return { kind: "account_not_found" as const };
        if (!account.isActive) return { kind: "inactive" as const };
        if (input.currencyCode !== account.currencyCode) {
          return { kind: "account_currency" as const };
        }
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        if (!isCurrencyEnabled(input.currencyCode, settings)) {
          return { kind: "currency" as const };
        }

        const duplicateFingerprint = treasuryMovementFingerprint(input);
        const duplicate = await tx.treasuryMovement.findFirst({
          where: { companyId: tenant.companyId, duplicateFingerprint },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const movement = await tx.treasuryMovement.create({
          data: {
            companyId: tenant.companyId,
            accountId: account.id,
            createdById: tenant.userId,
            direction: input.direction,
            description: input.description,
            amount: input.amount,
            currencyCode: input.currencyCode,
            occurredOn: dateFromISO(input.occurredOn),
            sourceType: input.sourceType,
            externalReference: input.externalReference,
            duplicateFingerprint,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "TREASURY_MOVEMENT_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "TREASURY_MOVEMENT_CREATED",
              movementId: movement.id,
              accountId: account.id,
              direction: movement.direction,
              amount: movement.amount.toString(),
              currencyCode: movement.currencyCode,
            },
          },
          tx,
        );
        return { kind: "created" as const, movement };
      }),
    );

    if (result.kind === "account_not_found") {
      return Response.json({ error: "A conta não foi encontrada nesta empresa." }, { status: 404 });
    }
    if (result.kind === "inactive") {
      return Response.json({ error: "Não é possível registar movimentos numa conta inactiva." }, { status: 409 });
    }
    if (result.kind === "account_currency") {
      return Response.json({ error: "A moeda do movimento deve corresponder à moeda da conta." }, { status: 400 });
    }
    if (result.kind === "currency") {
      return Response.json({ error: "A moeda não está configurada para esta empresa." }, { status: 400 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "Este movimento corresponde exactamente a um movimento existente." }, { status: 409 });
    }
    return Response.json(
      {
        movement: {
          ...result.movement,
          amount: result.movement.amount.toString(),
          occurredOn: dateToISO(result.movement.occurredOn),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY MOVEMENT CREATE]", error);
    return Response.json(
      { error: "Não foi possível guardar o movimento de tesouraria." },
      { status: 500 },
    );
  }
}
