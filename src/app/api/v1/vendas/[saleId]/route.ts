import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { calculateSaleLines, CommercialCalculationError } from "@/core/commercial/calculation";
import { saleFingerprint } from "@/core/commercial/fingerprint";
import { updateSaleSchema, voidSaleSchema } from "@/core/commercial/schemas";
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

function saleSnapshot(sale: {
  occurredOn: Date;
  currencyCode: string;
  status: string;
  description: string | null;
  externalReference: string | null;
  sourceType: string;
  customerId: string | null;
  subtotal: Prisma.Decimal;
  discountTotal: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  version: number;
}, items: Array<{
  productId: string | null;
  description: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  discount: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  sortOrder: number;
}>): Prisma.InputJsonObject {
  return {
    occurredOn: dateOnly(sale.occurredOn),
    currencyCode: sale.currencyCode,
    status: sale.status,
    description: sale.description,
    externalReference: sale.externalReference,
    sourceType: sale.sourceType,
    customerId: sale.customerId,
    subtotal: sale.subtotal.toString(),
    discountTotal: sale.discountTotal.toString(),
    totalAmount: sale.totalAmount.toString(),
    version: sale.version,
    items: items.map((item) => ({
      productId: item.productId,
      description: item.description,
      quantity: item.quantity.toString(),
      unitPrice: item.unitPrice.toString(),
      discount: item.discount.toString(),
      lineTotal: item.lineTotal.toString(),
      sortOrder: item.sortOrder,
    })),
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ saleId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Vendas");
    const { saleId } = await context.params;
    const sale = await prisma.sale.findFirst({
      where: { id: saleId, companyId: tenant.companyId },
      include: {
        customer: { select: { id: true, name: true, status: true } },
        items: { orderBy: { sortOrder: "asc" }, include: { product: { select: { id: true, name: true, sku: true } } } },
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    if (!sale) {
      return Response.json({ error: "Venda não encontrada." }, { status: 404 });
    }
    return Response.json({
      sale: {
        ...sale,
        occurredOn: dateOnly(sale.occurredOn),
        subtotal: sale.subtotal.toString(),
        discountTotal: sale.discountTotal.toString(),
        totalAmount: sale.totalAmount.toString(),
        items: sale.items.map((item) => ({
          ...item,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          discount: item.discount.toString(),
          lineTotal: item.lineTotal.toString(),
        })),
      },
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS SALE]", error);
    return Response.json({ error: "Não foi possível consultar a venda." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ saleId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Vendas");
    const { saleId } = await context.params;
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = updateSaleSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados da venda são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;
    let calculation;
    try {
      calculation = calculateSaleLines(input.items);
    } catch (error) {
      if (error instanceof CommercialCalculationError) {
        return Response.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }

    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const sale = await tx.sale.findFirst({
          where: { id: saleId, companyId: tenant.companyId },
          include: { items: { orderBy: { sortOrder: "asc" } } },
        });
        if (!sale) return { kind: "not_found" as const };
        if (sale.version !== input.version) return { kind: "stale" as const };
        if (sale.status !== "ACTIVE") return { kind: "voided" as const };

        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        if (![settings.primaryCurrency, ...settings.secondaryCurrencies].includes(input.currencyCode)) {
          return { kind: "currency" as const };
        }
        if (input.customerId) {
          const customer = await tx.commercialCustomer.findFirst({
            where: { id: input.customerId, companyId: tenant.companyId, status: "ACTIVE" },
            select: { id: true },
          });
          if (!customer) return { kind: "customer" as const };
        }
        const productQuantities = new Map<string, { quantity: Prisma.Decimal }>();
        for (const line of calculation.lines) {
          const productId = input.items[line.sortOrder]?.productId;
          if (!productId) continue;
          const product = await tx.product.findFirst({
            where: { id: productId, companyId: tenant.companyId, status: "ACTIVE" },
            select: { id: true },
          });
          if (!product) return { kind: "product" as const };
          const existing = productQuantities.get(productId);
          productQuantities.set(productId, { quantity: existing ? existing.quantity.plus(line.quantity) : line.quantity });
        }
        for (const [productId, aggregate] of productQuantities) {
          const oldQuantity = sale.items
            .filter((item) => item.productId === productId)
            .reduce((sum, item) => sum.plus(item.quantity), new Prisma.Decimal(0));
          const product = await tx.product.findUnique({ where: { id: productId }, select: { stockQuantity: true } });
          if (!product) return { kind: "product" as const };
          if (aggregate.quantity.minus(oldQuantity).greaterThan(product.stockQuantity)) return { kind: "insufficient" as const };
        }

        const fingerprint = saleFingerprint(input, calculation.totalAmount.toString());
        const duplicate = await tx.sale.findFirst({
          where: {
            companyId: tenant.companyId,
            duplicateFingerprint: fingerprint,
            id: { not: sale.id },
          },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const nextVersion = sale.version + 1;
        const before = saleSnapshot(sale, sale.items);
        const afterItems = calculation.lines.map((line) => ({
          productId: input.items[line.sortOrder]?.productId ?? null,
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discount: line.discount,
          lineTotal: line.lineTotal,
          sortOrder: line.sortOrder,
        }));
        const afterSnapshot = saleSnapshot({
          occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
          currencyCode: input.currencyCode,
          status: sale.status,
          description: input.description ?? null,
          externalReference: input.externalReference ?? null,
          sourceType: input.sourceType,
          customerId: input.customerId ?? null,
          subtotal: calculation.subtotal,
          discountTotal: calculation.discountTotal,
          totalAmount: calculation.totalAmount,
          version: nextVersion,
        }, afterItems);
        if (JSON.stringify(before) === JSON.stringify(afterSnapshot)) {
          return { kind: "unchanged" as const };
        }

        await tx.saleRevision.create({
          data: {
            companyId: tenant.companyId,
            saleId: sale.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.reason,
            beforeSnapshot: before,
            afterSnapshot: afterSnapshot,
          },
        });
        await tx.saleItem.deleteMany({ where: { saleId: sale.id } });
        const updated = await tx.sale.update({
          where: { id: sale.id },
          data: {
            occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
            currencyCode: input.currencyCode,
            customerId: input.customerId ?? null,
            description: input.description,
            externalReference: input.externalReference,
            sourceType: input.sourceType,
            subtotal: calculation.subtotal,
            discountTotal: calculation.discountTotal,
            totalAmount: calculation.totalAmount,
            duplicateFingerprint: fingerprint,
            version: nextVersion,
            items: {
              create: calculation.lines.map((line) => ({
                productId: input.items[line.sortOrder]?.productId ?? null,
                description: line.description,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                discount: line.discount,
                lineTotal: line.lineTotal,
                sortOrder: line.sortOrder,
              })),
            },
          },
          include: { customer: true, items: { orderBy: { sortOrder: "asc" } } },
        });
        const oldByProduct = new Map<string, Prisma.Decimal>();
        for (const item of sale.items) {
          if (!item.productId) continue;
          oldByProduct.set(item.productId, (oldByProduct.get(item.productId) ?? new Prisma.Decimal(0)).plus(item.quantity));
        }
        for (const [productId, quantity] of oldByProduct) {
          const product = await tx.product.findFirst({
            where: { id: productId, companyId: tenant.companyId },
            select: { stockQuantity: true, unitCost: true },
          });
          if (!product) return { kind: "product" as const };
          const before = product.stockQuantity;
          const after = before.plus(quantity);
          await tx.product.update({ where: { id: productId }, data: { stockQuantity: after } });
          await tx.stockMovement.create({
            data: {
              companyId: tenant.companyId, productId, actorId: tenant.userId,
              occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
              type: "SALE_REVERSAL", quantity, unitCost: product.unitCost,
              quantityBefore: before, quantityAfter: after,
              reason: `Correcção da venda ${sale.id}`, referenceType: "SALE", referenceId: sale.id,
            },
          });
        }
        for (const [productId, aggregate] of productQuantities) {
          const product = await tx.product.findUnique({
            where: { id: productId },
            select: { stockQuantity: true, unitCost: true },
          });
          if (!product) return { kind: "product" as const };
          const before = product.stockQuantity;
          const after = before.minus(aggregate.quantity);
          await tx.product.update({ where: { id: productId }, data: { stockQuantity: after } });
          await tx.stockMovement.create({
            data: {
              companyId: tenant.companyId, productId, actorId: tenant.userId,
              occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
              type: "SALE", quantity: aggregate.quantity, unitCost: product.unitCost,
              quantityBefore: before, quantityAfter: after,
              reason: `Correcção da venda ${sale.id}`, referenceType: "SALE", referenceId: sale.id,
            },
          });
        }
        await recordSecurityEvent(
          {
            eventType: "SALE_UPDATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "SALE_UPDATED",
              saleId: sale.id,
              version: nextVersion,
              reason: input.reason,
              totalAmount: updated.totalAmount.toString(),
            },
          },
          tx,
        );
        return { kind: "updated" as const, sale: updated };
      }),
    );
    if (result.kind === "not_found") {
      return Response.json({ error: "Venda não encontrada." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "A venda foi alterada. Actualize antes de guardar." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "Uma venda anulada não pode ser alterada." }, { status: 409 });
    }
    if (result.kind === "currency") {
      return Response.json({ error: "A moeda não está configurada para esta empresa." }, { status: 400 });
    }
    if (result.kind === "customer") {
      return Response.json({ error: "O cliente não existe ou está inactivo nesta empresa." }, { status: 400 });
    }
    if (result.kind === "product") {
      return Response.json({ error: "Uma das linhas refere um produto inexistente ou inactivo nesta empresa." }, { status: 400 });
    }
    if (result.kind === "insufficient") {
      return Response.json({ error: "Não existe quantidade suficiente em stock para esta correcção." }, { status: 409 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "A correcção corresponde exactamente a outra venda." }, { status: 409 });
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({
      sale: {
        ...result.sale,
        occurredOn: dateOnly(result.sale.occurredOn),
        subtotal: result.sale.subtotal.toString(),
        discountTotal: result.sale.discountTotal.toString(),
        totalAmount: result.sale.totalAmount.toString(),
      },
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS SALE UPDATE]", error);
    return Response.json({ error: "Não foi possível guardar a correcção da venda." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ saleId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Vendas");
    const { saleId } = await context.params;
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = voidSaleSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Indique a versão e o motivo da anulação.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const sale = await tx.sale.findFirst({
          where: { id: saleId, companyId: tenant.companyId },
          include: { items: { orderBy: { sortOrder: "asc" } } },
        });
        if (!sale) return { kind: "not_found" as const };
        if (sale.version !== parsed.data.version) return { kind: "stale" as const };
        if (sale.status === "VOIDED") return { kind: "voided" as const };
        const nextVersion = sale.version + 1;
        const before = saleSnapshot(sale, sale.items);
        const after = saleSnapshot({ ...sale, status: "VOIDED", version: nextVersion }, sale.items);
        await tx.saleRevision.create({
          data: {
            companyId: tenant.companyId,
            saleId: sale.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: parsed.data.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.sale.update({
          where: { id: sale.id },
          data: { status: "VOIDED", version: nextVersion },
        });
        const reversedByProduct = new Map<string, Prisma.Decimal>();
        for (const item of sale.items) {
          if (!item.productId) continue;
          reversedByProduct.set(item.productId, (reversedByProduct.get(item.productId) ?? new Prisma.Decimal(0)).plus(item.quantity));
        }
        for (const [productId, quantity] of reversedByProduct) {
          const product = await tx.product.findFirst({
            where: { id: productId, companyId: tenant.companyId },
            select: { stockQuantity: true, unitCost: true },
          });
          if (!product) return { kind: "product" as const };
          const before = product.stockQuantity;
          const after = before.plus(quantity);
          await tx.product.update({ where: { id: productId }, data: { stockQuantity: after } });
          await tx.stockMovement.create({
            data: {
              companyId: tenant.companyId, productId, actorId: tenant.userId,
              occurredOn: new Date(sale.occurredOn.toISOString().slice(0, 10) + "T00:00:00.000Z"),
              type: "SALE_REVERSAL", quantity, unitCost: product.unitCost,
              quantityBefore: before, quantityAfter: after,
              reason: `Anulação da venda ${sale.id}`,
              referenceType: "SALE", referenceId: sale.id,
            },
          });
        }
        await recordSecurityEvent(
          {
            eventType: "SALE_VOIDED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "SALE_VOIDED",
              saleId: sale.id,
              version: nextVersion,
              reason: parsed.data.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, sale: updated };
      }),
    );
    if (result.kind === "not_found") {
      return Response.json({ error: "Venda não encontrada." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "A venda foi alterada. Actualize antes de anular." }, { status: 409 });
    }
    if (result.kind === "voided") {
      return Response.json({ error: "A venda já se encontra anulada." }, { status: 409 });
    }
    if (result.kind === "product") {
      return Response.json({ error: "Não foi possível localizar um produto associado à venda." }, { status: 409 });
    }
    return Response.json({
      sale: {
        ...result.sale,
        occurredOn: dateOnly(result.sale.occurredOn),
        subtotal: result.sale.subtotal.toString(),
        discountTotal: result.sale.discountTotal.toString(),
        totalAmount: result.sale.totalAmount.toString(),
      },
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS SALE VOID]", error);
    return Response.json({ error: "Não foi possível anular a venda." }, { status: 500 });
  }
}
