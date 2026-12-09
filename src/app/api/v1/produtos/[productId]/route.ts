import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { productStatusSchema, updateProductSchema } from "@/core/commercial/schemas";
import { withCommercialTransactionLock } from "@/core/commercial/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10);
}

function serializeProduct(product: {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  unitCost: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  stockQuantity: Prisma.Decimal;
  status: "ACTIVE" | "INACTIVE";
  version: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...product,
    unitCost: product.unitCost.toString(),
    unitPrice: product.unitPrice.toString(),
    stockQuantity: product.stockQuantity.toString(),
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const { productId } = await context.params;
    const [product, movements] = await Promise.all([
      prisma.product.findFirst({
        where: { id: productId, companyId: tenant.companyId },
        include: { revisions: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } } },
      }),
      prisma.stockMovement.findMany({
        where: { companyId: tenant.companyId, productId },
        orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
        take: 500,
        include: { actor: { select: { name: true } } },
      }),
    ]);
    if (!product) return Response.json({ error: "Produto não encontrado." }, { status: 404 });
    return Response.json({
      product: serializeProduct(product),
      movements: movements.map((movement) => ({
        ...movement,
        occurredOn: dateOnly(movement.occurredOn),
        quantity: movement.quantity.toString(),
        unitCost: movement.unitCost.toString(),
        quantityBefore: movement.quantityBefore.toString(),
        quantityAfter: movement.quantityAfter.toString(),
      })),
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS PRODUCT]", error);
    return Response.json({ error: "Não foi possível consultar o produto." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const { productId } = await context.params;
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = updateProductSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json({ error: "Os dados do produto são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const product = await tx.product.findFirst({ where: { id: productId, companyId: tenant.companyId } });
        if (!product) return { kind: "not_found" as const };
        if (product.version !== input.version) return { kind: "stale" as const };
        if (input.sku) {
          const duplicate = await tx.product.findFirst({
            where: { companyId: tenant.companyId, sku: input.sku, id: { not: productId } },
            select: { id: true },
          });
          if (duplicate) return { kind: "duplicate" as const };
        }
        const before = {
          name: product.name, sku: product.sku, description: product.description,
          unitCost: product.unitCost.toString(), unitPrice: product.unitPrice.toString(),
          status: product.status, version: product.version,
        };
        const after = {
          name: input.name, sku: input.sku ?? null, description: input.description ?? null,
          unitCost: input.unitCost, unitPrice: input.unitPrice,
          status: product.status, version: product.version + 1,
        };
        if (JSON.stringify(before) === JSON.stringify(after)) return { kind: "unchanged" as const };
        await tx.productRevision.create({
          data: {
            companyId: tenant.companyId, productId, actorId: tenant.userId,
            version: product.version + 1, reason: input.reason,
            beforeSnapshot: before, afterSnapshot: after,
          },
        });
        const updated = await tx.product.update({
          where: { id: productId },
          data: {
            name: input.name, sku: input.sku ?? null, description: input.description ?? null,
            unitCost: new Prisma.Decimal(input.unitCost), unitPrice: new Prisma.Decimal(input.unitPrice),
            version: product.version + 1,
          },
        });
        await recordSecurityEvent(
          { eventType: "PRODUCT_UPDATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId,
            metadata: { operation: "PRODUCT_UPDATED", productId, version: updated.version, reason: input.reason } },
          tx,
        );
        return { kind: "updated" as const, product: updated };
      }),
    );
    if (result.kind === "not_found") return Response.json({ error: "Produto não encontrado." }, { status: 404 });
    if (result.kind === "stale") return Response.json({ error: "O produto foi alterado. Actualize antes de guardar." }, { status: 409 });
    if (result.kind === "duplicate") return Response.json({ error: "Já existe outro produto com esse código/SKU." }, { status: 409 });
    if (result.kind === "unchanged") return Response.json({ message: "Não foram detectadas alterações." });
    return Response.json({ product: serializeProduct(result.product) });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS PRODUCT UPDATE]", error);
    return Response.json({ error: "Não foi possível guardar a correcção do produto." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const { productId } = await context.params;
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = productStatusSchema.safeParse(body.data);
    if (!parsed.success) return Response.json({ error: "Indique a versão e o motivo da alteração." }, { status: 400 });
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const product = await tx.product.findFirst({ where: { id: productId, companyId: tenant.companyId } });
        if (!product) return { kind: "not_found" as const };
        if (product.version !== parsed.data.version) return { kind: "stale" as const };
        if (product.status === "INACTIVE") return { kind: "inactive" as const };
        const nextVersion = product.version + 1;
        await tx.productRevision.create({
          data: {
            companyId: tenant.companyId, productId, actorId: tenant.userId,
            version: nextVersion, reason: parsed.data.reason,
            beforeSnapshot: { status: product.status, version: product.version },
            afterSnapshot: { status: "INACTIVE", version: nextVersion },
          },
        });
        const updated = await tx.product.update({ where: { id: productId }, data: { status: "INACTIVE", version: nextVersion } });
        await recordSecurityEvent(
          { eventType: "PRODUCT_INACTIVATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId,
            metadata: { operation: "PRODUCT_INACTIVATED", productId, version: nextVersion, reason: parsed.data.reason } },
          tx,
        );
        return { kind: "updated" as const, product: updated };
      }),
    );
    if (result.kind === "not_found") return Response.json({ error: "Produto não encontrado." }, { status: 404 });
    if (result.kind === "stale") return Response.json({ error: "O produto foi alterado. Actualize antes de guardar." }, { status: 409 });
    if (result.kind === "inactive") return Response.json({ error: "O produto já se encontra inactivo." }, { status: 409 });
    return Response.json({ product: serializeProduct(result.product) });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS PRODUCT INACTIVATE]", error);
    return Response.json({ error: "Não foi possível alterar o estado do produto." }, { status: 500 });
  }
}
