import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import { financialEntryFingerprint } from "@/core/finance/fingerprint";
import { dateFromISO, dateToISO, isCurrencyEnabled, readFinanceJson } from "@/core/finance/http";
import {
  updateFinancialEntrySchema,
  voidEntrySchema,
} from "@/core/finance/schemas";
import { withFinanceTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

function snapshot(entry: {
  entryType: string;
  status: string;
  description: string;
  amount: Prisma.Decimal;
  currencyCode: string;
  occurredOn: Date;
  sourceType: string;
  classification: string | null;
  counterpartyLabel: string | null;
  externalReference: string | null;
  version: number;
}): Prisma.InputJsonObject {
  return {
    entryType: entry.entryType,
    status: entry.status,
    description: entry.description,
    amount: entry.amount.toString(),
    currencyCode: entry.currencyCode,
    occurredOn: dateToISO(entry.occurredOn),
    sourceType: entry.sourceType,
    classification: entry.classification,
    counterpartyLabel: entry.counterpartyLabel,
    externalReference: entry.externalReference,
    version: entry.version,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ entryId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Financeiro");
    const { entryId } = await context.params;
    const entry = await prisma.financialEntry.findFirst({
      where: { id: entryId, companyId: tenant.companyId },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    if (!entry) {
      return Response.json({ error: "Registo financeiro não encontrado." }, { status: 404 });
    }
    return Response.json({
      entry: {
        ...entry,
        amount: entry.amount.toString(),
        occurredOn: dateToISO(entry.occurredOn),
        revisions: entry.revisions.map((revision) => ({
          ...revision,
          actor: revision.actor,
        })),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS FINANCIAL ENTRY]", error);
    return Response.json(
      { error: "Não foi possível consultar o registo financeiro." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ entryId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Financeiro");
    const { entryId } = await context.params;
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = updateFinancialEntrySchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados da correcção são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;

    const result = await prisma.$transaction((tx) =>
      withFinanceTransactionLock(tx, async () => {
        const entry = await tx.financialEntry.findFirst({
          where: { id: entryId, companyId: tenant.companyId },
        });
        if (!entry) return { kind: "not_found" as const };
        if (entry.version !== input.version) return { kind: "stale" as const };
        if (entry.status !== "ACTIVE") return { kind: "voided" as const };
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        if (!isCurrencyEnabled(input.currencyCode, settings)) {
          return { kind: "currency" as const };
        }

        const fingerprintInput = {
          entryType: input.entryType,
          description: input.description,
          amount: input.amount,
          currencyCode: input.currencyCode,
          occurredOn: input.occurredOn,
          sourceType: input.sourceType,
          classification: input.classification,
          counterpartyLabel: input.counterpartyLabel,
          externalReference: input.externalReference,
        };
        const duplicateFingerprint = financialEntryFingerprint(fingerprintInput);
        const duplicate = await tx.financialEntry.findFirst({
          where: {
            companyId: tenant.companyId,
            duplicateFingerprint,
            id: { not: entry.id },
          },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const before = snapshot(entry);
        const nextVersion = entry.version + 1;
        const afterEntry = {
          entryType: input.entryType,
          status: entry.status,
          description: input.description,
          amount: new Prisma.Decimal(input.amount),
          currencyCode: input.currencyCode,
          occurredOn: dateFromISO(input.occurredOn),
          sourceType: input.sourceType,
          classification: input.classification ?? null,
          counterpartyLabel: input.counterpartyLabel ?? null,
          externalReference: input.externalReference ?? null,
          version: nextVersion,
        };
        if (JSON.stringify(before) === JSON.stringify(snapshot(afterEntry))) {
          return { kind: "unchanged" as const };
        }

        await tx.financialEntryRevision.create({
          data: {
            companyId: tenant.companyId,
            entryId: entry.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.reason,
            beforeSnapshot: before,
            afterSnapshot: snapshot(afterEntry),
          },
        });
        const updated = await tx.financialEntry.update({
          where: { id: entry.id },
          data: {
            ...afterEntry,
            duplicateFingerprint,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "FINANCIAL_ENTRY_UPDATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "FINANCIAL_ENTRY_UPDATED",
              entryId: entry.id,
              version: nextVersion,
              reason: input.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, entry: updated };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Registo financeiro não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O registo foi alterado. Actualize antes de corrigir." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "Um registo anulado não pode ser alterado." }, { status: 409 });
    }
    if (result.kind === "currency") {
      return Response.json({ error: "A moeda não está configurada para esta empresa." }, { status: 400 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "A correcção corresponde exactamente a outro registo." }, { status: 409 });
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({
      entry: {
        ...result.entry,
        amount: result.entry.amount.toString(),
        occurredOn: dateToISO(result.entry.occurredOn),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS FINANCIAL ENTRY UPDATE]", error);
    return Response.json(
      { error: "Não foi possível guardar a correcção financeira." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ entryId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Financeiro");
    const { entryId } = await context.params;
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = voidEntrySchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Indique a versão e o motivo da anulação.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction((tx) =>
      withFinanceTransactionLock(tx, async () => {
        const entry = await tx.financialEntry.findFirst({
          where: { id: entryId, companyId: tenant.companyId },
        });
        if (!entry) return { kind: "not_found" as const };
        if (entry.version !== parsed.data.version) return { kind: "stale" as const };
        if (entry.status === "VOIDED") return { kind: "voided" as const };

        const nextVersion = entry.version + 1;
        const before = snapshot(entry);
        const after = snapshot({ ...entry, status: "VOIDED", version: nextVersion });
        await tx.financialEntryRevision.create({
          data: {
            companyId: tenant.companyId,
            entryId: entry.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: parsed.data.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.financialEntry.update({
          where: { id: entry.id },
          data: { status: "VOIDED", version: nextVersion },
        });
        await recordSecurityEvent(
          {
            eventType: "FINANCIAL_ENTRY_VOIDED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "FINANCIAL_ENTRY_VOIDED",
              entryId: entry.id,
              version: nextVersion,
              reason: parsed.data.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, entry: updated };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Registo financeiro não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O registo foi alterado. Actualize antes de anular." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "O registo já se encontra anulado." }, { status: 409 });
    }
    return Response.json({
      entry: {
        ...result.entry,
        amount: result.entry.amount.toString(),
        occurredOn: dateToISO(result.entry.occurredOn),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS FINANCIAL ENTRY VOID]", error);
    return Response.json(
      { error: "Não foi possível anular o registo financeiro." },
      { status: 500 },
    );
  }
}
