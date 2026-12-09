import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { stockMovementSchema } from "@/core/commercial/schemas";
import { withCommercialTransactionLock } from "@/core/commercial/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const { productId } = await context.params;
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = stockMovementSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json({ error: "Os dados do movimento são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const product = await tx.product.findFirst({
          where: { id: productId, companyId: tenant.companyId },
          select: { id: true, unitCost: true, stockQuantity: true, status: true },
        });
        if (!product) return { kind: "not_found" as const };
        if (product.status !== "ACTIVE") return { kind: "inactive" as const };
        const quantity = new Prisma.Decimal(input.quantity);
        const before = product.stockQuantity;
        const after = input.type === "ENTRY" ? before.plus(quantity) : before.minus(quantity);
        if (after.isNegative()) return { kind: "insufficient" as const };
        const movement = await tx.stockMovement.create({
          data: {
            companyId: tenant.companyId,
            productId,
            actorId: tenant.userId,
            occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
            type: input.type,
            quantity,
            unitCost: product.unitCost,
            quantityBefore: before,
            quantityAfter: after,
            reason: input.reason,
            referenceType: "MANUAL",
          },
        });
        const updated = await tx.product.update({
          where: { id: productId },
          data: { stockQuantity: after },
        });
        await recordSecurityEvent(
          {
            eventType: "STOCK_MOVEMENT_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            metadata: {
              operation: "STOCK_MOVEMENT_CREATED",
              productId,
              movementId: movement.id,
              type: input.type,
              quantity: input.quantity,
            },
          },
          tx,
        );
        return { kind: "created" as const, movement, stockQuantity: updated.stockQuantity };
      }),
    );
    if (result.kind === "not_found") return Response.json({ error: "Produto não encontrado." }, { status: 404 });
    if (result.kind === "inactive") return Response.json({ error: "Não é possível movimentar um produto inactivo." }, { status: 409 });
    if (result.kind === "insufficient") return Response.json({ error: "A quantidade disponível é insuficiente para esta saída." }, { status: 409 });
    return Response.json({
      movement: {
        ...result.movement,
        occurredOn: result.movement.occurredOn.toISOString().slice(0, 10),
        quantity: result.movement.quantity.toString(),
        unitCost: result.movement.unitCost.toString(),
        quantityBefore: result.movement.quantityBefore.toString(),
        quantityAfter: result.movement.quantityAfter.toString(),
      },
      stockQuantity: result.stockQuantity.toString(),
    }, { status: 201 });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS STOCK MOVEMENT]", error);
    return Response.json({ error: "Não foi possível registar o movimento." }, { status: 500 });
  }
}
