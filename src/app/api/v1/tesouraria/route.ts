import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import {
  dateToISO,
  isCurrencyEnabled,
  readFinanceJson,
} from "@/core/finance/http";
import { createTreasuryAccountSchema } from "@/core/finance/schemas";
import { withTreasuryTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const [settings, accounts] = await Promise.all([
      prisma.companySettings.findUniqueOrThrow({
        where: { companyId: tenant.companyId },
        select: {
          primaryCurrency: true,
          secondaryCurrencies: true,
          fiscalYearStart: true,
          fiscalYearEnd: true,
        },
      }),
      prisma.treasuryAccount.findMany({
        where: { companyId: tenant.companyId },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
        include: {
          _count: { select: { movements: true } },
        },
      }),
    ]);

    return Response.json({
      accounts,
      currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
      fiscalYear: {
        start: settings.fiscalYearStart ? dateToISO(settings.fiscalYearStart) : null,
        end: settings.fiscalYearEnd ? dateToISO(settings.fiscalYearEnd) : null,
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY]", error);
    return Response.json(
      { error: "Não foi possível consultar a tesouraria." },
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
    const parsed = createTreasuryAccountSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados da conta são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;

    const result = await prisma.$transaction((tx) =>
      withTreasuryTransactionLock(tx, async () => {
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        if (!isCurrencyEnabled(input.currencyCode, settings)) {
          return { kind: "currency" as const };
        }
        const existing = await tx.treasuryAccount.findFirst({
          where: { companyId: tenant.companyId, name: input.name },
          select: { id: true },
        });
        if (existing) return { kind: "duplicate" as const };

        const account = await tx.treasuryAccount.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            accountType: input.accountType,
            name: input.name,
            institutionName: input.institutionName,
            currencyCode: input.currencyCode,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "TREASURY_ACCOUNT_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "TREASURY_ACCOUNT_CREATED",
              accountId: account.id,
              accountType: account.accountType,
              currencyCode: account.currencyCode,
            },
          },
          tx,
        );
        return { kind: "created" as const, account };
      }),
    );

    if (result.kind === "currency") {
      return Response.json({ error: "A moeda não está configurada para esta empresa." }, { status: 400 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "Já existe uma conta com este nome." }, { status: 409 });
    }
    return Response.json({ account: result.account }, { status: 201 });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY ACCOUNT CREATE]", error);
    return Response.json(
      { error: "Não foi possível guardar a conta de tesouraria." },
      { status: 500 },
    );
  }
}
