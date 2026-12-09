import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  financeAuthErrorResponse,
  requireEnabledOwnerModule,
} from "@/core/finance/authorization";
import { readFinanceJson } from "@/core/finance/http";
import { updateTreasuryAccountSchema } from "@/core/finance/schemas";
import { withTreasuryTransactionLock } from "@/core/finance/transaction";
import { prisma } from "@/lib/prisma";

function snapshot(account: {
  accountType: string;
  name: string;
  institutionName: string | null;
  currencyCode: string;
  isActive: boolean;
  version: number;
}): Prisma.InputJsonObject {
  return {
    accountType: account.accountType,
    name: account.name,
    institutionName: account.institutionName,
    currencyCode: account.currencyCode,
    isActive: account.isActive,
    version: account.version,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ accountId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { accountId } = await context.params;
    const account = await prisma.treasuryAccount.findFirst({
      where: { id: accountId, companyId: tenant.companyId },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    if (!account) {
      return Response.json({ error: "Conta de tesouraria não encontrada." }, { status: 404 });
    }
    return Response.json({ account });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY ACCOUNT]", error);
    return Response.json(
      { error: "Não foi possível consultar a conta de tesouraria." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ accountId: string }> },
) {
  try {
    const tenant = await requireEnabledOwnerModule(request, "Tesouraria");
    const { accountId } = await context.params;
    const body = await readFinanceJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = updateTreasuryAccountSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados da conta são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;

    const result = await prisma.$transaction((tx) =>
      withTreasuryTransactionLock(tx, async () => {
        const account = await tx.treasuryAccount.findFirst({
          where: { id: accountId, companyId: tenant.companyId },
        });
        if (!account) return { kind: "not_found" as const };
        if (account.version !== input.version) return { kind: "stale" as const };
        const duplicate = await tx.treasuryAccount.findFirst({
          where: {
            companyId: tenant.companyId,
            name: input.name,
            id: { not: account.id },
          },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const nextVersion = account.version + 1;
        const before = snapshot(account);
        const next = {
          ...account,
          name: input.name,
          institutionName: input.institutionName ?? null,
          isActive: input.isActive,
          version: nextVersion,
        };
        const after = snapshot(next);
        if (JSON.stringify(before) === JSON.stringify(after)) {
          return { kind: "unchanged" as const };
        }

        await tx.treasuryAccountRevision.create({
          data: {
            companyId: tenant.companyId,
            accountId: account.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.treasuryAccount.update({
          where: { id: account.id },
          data: {
            name: input.name,
            institutionName: input.institutionName,
            isActive: input.isActive,
            version: nextVersion,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "TREASURY_ACCOUNT_UPDATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "TREASURY_ACCOUNT_UPDATED",
              accountId: account.id,
              version: nextVersion,
              reason: input.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, account: updated };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Conta de tesouraria não encontrada." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "A conta foi alterada. Actualize antes de guardar." }, { status: 409 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "Já existe uma conta com este nome." }, { status: 409 });
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({ account: result.account });
  } catch (error) {
    const response = financeAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS TREASURY ACCOUNT UPDATE]", error);
    return Response.json(
      { error: "Não foi possível guardar a conta de tesouraria." },
      { status: 500 },
    );
  }
}
