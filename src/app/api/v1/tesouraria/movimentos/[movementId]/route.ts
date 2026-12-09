import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import {
  dateFromISO,
  dateToISO,
  readFinanceJson,
} from "@/core/finance/http";
import {
  updateTreasuryMovementSchema,
  voidEntrySchema,
} from "@/core/finance/schemas";
import { treasuryMovementFingerprint } from "@/core/finance/fingerprint";
import { withTreasuryTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

function snapshot(movement: {
  accountId: string;
  direction: string;
  status: string;
  description: string;
  amount: Prisma.Decimal;
  currencyCode: string;
  occurredOn: Date;
  sourceType: string;
  externalReference: string | null;
  version: number;
}): Prisma.InputJsonObject {
  return {
    accountId: movement.accountId,
    direction: movement.direction,
    status: movement.status,
    description: movement.description,
    amount: movement.amount.toString(),
    currencyCode: movement.currencyCode,
    occurredOn: dateToISO(movement.occurredOn),
    sourceType: movement.sourceType,
    externalReference: movement.externalReference,
    version: movement.version,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ movementId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { movementId } = await context.params;
    const movement = await prisma.treasuryMovement.findFirst({
      where: { id: movementId, companyId: tenant.companyId },
      include: {
        account: { select: { id: true, name: true, accountType: true, currencyCode: true } },
        creator: { select: { id: true, name: true, email: true } },
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    if (!movement) {
      return Response.json({ error: "Movimento de tesouraria não encontrado." }, { status: 404 });
    }
    return Response.json({
      movement: {
        ...movement,
        amount: movement.amount.toString(),
        occurredOn: dateToISO(movement.occurredOn),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY MOVEMENT]", error);
    return Response.json(
      { error: "Não foi possível consultar o movimento de tesouraria." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ movementId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { movementId } = await context.params;
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = updateTreasuryMovementSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados da correcção são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;

    const result = await prisma.$transaction((tx) =>
      withTreasuryTransactionLock(tx, async () => {
        const movement = await tx.treasuryMovement.findFirst({
          where: { id: movementId, companyId: tenant.companyId },
        });
        if (!movement) return { kind: "not_found" as const };
        if (movement.version !== input.version) return { kind: "stale" as const };
        if (movement.status !== "POSTED") return { kind: "voided" as const };
        const account = await tx.treasuryAccount.findFirst({
          where: { id: movement.accountId, companyId: tenant.companyId },
          select: { currencyCode: true },
        });
        if (!account) return { kind: "account_not_found" as const };
        if (account.currencyCode !== input.currencyCode) {
          return { kind: "account_currency" as const };
        }

        const fingerprintInput = {
          accountId: movement.accountId,
          direction: input.direction,
          description: input.description,
          amount: input.amount,
          currencyCode: input.currencyCode,
          occurredOn: input.occurredOn,
          sourceType: input.sourceType,
          externalReference: input.externalReference,
        };
        const duplicateFingerprint = treasuryMovementFingerprint(fingerprintInput);
        const duplicate = await tx.treasuryMovement.findFirst({
          where: {
            companyId: tenant.companyId,
            duplicateFingerprint,
            id: { not: movement.id },
          },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const nextVersion = movement.version + 1;
        const before = snapshot(movement);
        const next = {
          ...movement,
          direction: input.direction,
          description: input.description,
          amount: new Prisma.Decimal(input.amount),
          currencyCode: input.currencyCode,
          occurredOn: dateFromISO(input.occurredOn),
          sourceType: input.sourceType,
          externalReference: input.externalReference ?? null,
          version: nextVersion,
        };
        const after = snapshot(next);
        if (JSON.stringify(before) === JSON.stringify(after)) {
          return { kind: "unchanged" as const };
        }

        await tx.treasuryMovementRevision.create({
          data: {
            companyId: tenant.companyId,
            movementId: movement.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.treasuryMovement.update({
          where: { id: movement.id },
          data: {
            direction: input.direction,
            description: input.description,
            amount: input.amount,
            currencyCode: input.currencyCode,
            occurredOn: dateFromISO(input.occurredOn),
            sourceType: input.sourceType,
            externalReference: input.externalReference,
            duplicateFingerprint,
            version: nextVersion,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "TREASURY_MOVEMENT_UPDATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "TREASURY_MOVEMENT_UPDATED",
              movementId: movement.id,
              version: nextVersion,
              reason: input.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, movement: updated };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Movimento de tesouraria não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O movimento foi alterado. Actualize antes de corrigir." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "Um movimento anulado não pode ser alterado." }, { status: 409 });
    }
    if (result.kind === "account_not_found") {
      return Response.json({ error: "A conta associada já não está disponível." }, { status: 409 });
    }
    if (result.kind === "account_currency") {
      return Response.json({ error: "A moeda do movimento deve corresponder à moeda da conta." }, { status: 400 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "A correcção corresponde exactamente a outro movimento." }, { status: 409 });
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({
      movement: {
        ...result.movement,
        amount: result.movement.amount.toString(),
        occurredOn: dateToISO(result.movement.occurredOn),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY MOVEMENT UPDATE]", error);
    return Response.json(
      { error: "Não foi possível guardar a correcção do movimento." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ movementId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { movementId } = await context.params;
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
      withTreasuryTransactionLock(tx, async () => {
        const movement = await tx.treasuryMovement.findFirst({
          where: { id: movementId, companyId: tenant.companyId },
        });
        if (!movement) return { kind: "not_found" as const };
        if (movement.version !== parsed.data.version) return { kind: "stale" as const };
        if (movement.status === "VOIDED") return { kind: "voided" as const };

        const nextVersion = movement.version + 1;
        const before = snapshot(movement);
        const after = snapshot({ ...movement, status: "VOIDED", version: nextVersion });
        await tx.treasuryMovementRevision.create({
          data: {
            companyId: tenant.companyId,
            movementId: movement.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: parsed.data.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.treasuryMovement.update({
          where: { id: movement.id },
          data: { status: "VOIDED", version: nextVersion },
        });
        await recordSecurityEvent(
          {
            eventType: "TREASURY_MOVEMENT_VOIDED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "TREASURY_MOVEMENT_VOIDED",
              movementId: movement.id,
              version: nextVersion,
              reason: parsed.data.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, movement: updated };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Movimento de tesouraria não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O movimento foi alterado. Actualize antes de anular." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "O movimento já se encontra anulado." }, { status: 409 });
    }
    return Response.json({
      movement: {
        ...result.movement,
        amount: result.movement.amount.toString(),
        occurredOn: dateToISO(result.movement.occurredOn),
      },
    });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY MOVEMENT VOID]", error);
    return Response.json(
      { error: "Não foi possível anular o movimento de tesouraria." },
      { status: 500 },
    );
  }
}
