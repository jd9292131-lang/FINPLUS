import { z } from "zod";
import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import { financialEntryFingerprint } from "@/core/finance/fingerprint";
import {
  dateFromISO,
  dateToISO,
  isCurrencyEnabled,
  parseFinancePeriod,
  periodWhere,
  readFinanceJson,
} from "@/core/finance/http";
import {
  createFinancialEntrySchema,
  financialEntryTypes,
} from "@/core/finance/schemas";
import { withFinanceTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Financeiro");
    const { searchParams } = new URL(request.url);
    const period = parseFinancePeriod(searchParams);
    if (!period.success) {
      return Response.json(
        { error: "Indique um período válido, com início e fim." },
        { status: 400 },
      );
    }
    const type = searchParams.get("type");
    const parsedType = z.enum(financialEntryTypes).safeParse(type);
    if (type && !parsedType.success) {
      return Response.json({ error: "O tipo de registo não é válido." }, { status: 400 });
    }
    const status = searchParams.get("status") ?? "ACTIVE";
    if (status !== "ACTIVE" && status !== "VOIDED") {
      return Response.json({ error: "O estado do registo não é válido." }, { status: 400 });
    }

    const settings = await prisma.companySettings.findUniqueOrThrow({
      where: { companyId: tenant.companyId },
      select: {
        primaryCurrency: true,
        secondaryCurrencies: true,
        fiscalYearStart: true,
        fiscalYearEnd: true,
      },
    });
    const range = periodWhere(
      period.data.start,
      period.data.end,
      settings.fiscalYearStart,
      settings.fiscalYearEnd,
    );
    const entries = await prisma.financialEntry.findMany({
        where: {
          companyId: tenant.companyId,
          ...(type && parsedType.success ? { entryType: parsedType.data } : {}),
          status,
          ...(range ? { occurredOn: range } : {}),
        },
        orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
        take: 501,
      });

    return Response.json({
      entries: entries.slice(0, 500).map((entry) => ({
        ...entry,
        amount: entry.amount.toString(),
        occurredOn: dateToISO(entry.occurredOn),
      })),
      hasMore: entries.length > 500,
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
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS FINANCIAL ENTRIES]", error);
    return Response.json(
      { error: "Não foi possível consultar os registos financeiros." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Financeiro");
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = createFinancialEntrySchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados financeiros são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withFinanceTransactionLock(tx, async () => {
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        if (!isCurrencyEnabled(input.currencyCode, settings)) {
          return { kind: "currency" as const };
        }

        const duplicateFingerprint = financialEntryFingerprint(input);
        const duplicate = await tx.financialEntry.findFirst({
          where: { companyId: tenant.companyId, duplicateFingerprint },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const entry = await tx.financialEntry.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            entryType: input.entryType,
            description: input.description,
            amount: input.amount,
            currencyCode: input.currencyCode,
            occurredOn: dateFromISO(input.occurredOn),
            sourceType: input.sourceType,
            classification: input.classification,
            counterpartyLabel: input.counterpartyLabel,
            externalReference: input.externalReference,
            duplicateFingerprint,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "FINANCIAL_ENTRY_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "FINANCIAL_ENTRY_CREATED",
              entryId: entry.id,
              entryType: entry.entryType,
              amount: entry.amount.toString(),
              currencyCode: entry.currencyCode,
            },
          },
          tx,
        );
        return { kind: "created" as const, entry };
      }),
    );

    if (result.kind === "currency") {
      return Response.json(
        { error: "A moeda não está configurada para esta empresa." },
        { status: 400 },
      );
    }
    if (result.kind === "duplicate") {
      return Response.json(
        { error: "Este registo corresponde exactamente a um registo existente." },
        { status: 409 },
      );
    }
    return Response.json(
      {
        entry: {
          ...result.entry,
          amount: result.entry.amount.toString(),
          occurredOn: dateToISO(result.entry.occurredOn),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS FINANCIAL ENTRY CREATE]", error);
    return Response.json(
      { error: "Não foi possível guardar o registo financeiro." },
      { status: 500 },
    );
  }
}
