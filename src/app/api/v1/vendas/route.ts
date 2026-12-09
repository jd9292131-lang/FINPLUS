import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import {
  calculateSaleLines,
  CommercialCalculationError,
} from "@/core/commercial/calculation";
import { saleFingerprint } from "@/core/commercial/fingerprint";
import { createSaleSchema } from "@/core/commercial/schemas";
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

export async function GET(request: Request) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Vendas");
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const customerId = searchParams.get("customerId");
    const q = searchParams.get("q")?.trim() ?? "";
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    if (status && status !== "ACTIVE" && status !== "VOIDED") {
      return Response.json({ error: "O estado da venda é inválido." }, { status: 400 });
    }
    if ((start && !end) || (!start && end)) {
      return Response.json({ error: "Indique ambas as datas do período." }, { status: 400 });
    }
    if (start && end) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start > end) {
        return Response.json({ error: "O período da venda é inválido." }, { status: 400 });
      }
    }
    const [settings, sales] = await Promise.all([
      prisma.companySettings.findUniqueOrThrow({
        where: { companyId: tenant.companyId },
        select: { primaryCurrency: true, secondaryCurrencies: true },
      }),
      prisma.sale.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status: status as "ACTIVE" | "VOIDED" } : {}),
        ...(customerId ? { customerId } : {}),
        ...(start && end
          ? {
              occurredOn: {
                gte: new Date(`${start}T00:00:00.000Z`),
                lte: new Date(`${end}T00:00:00.000Z`),
              },
            }
          : {}),
        ...(q
          ? {
              OR: [
                { description: { contains: q, mode: "insensitive" } },
                { externalReference: { contains: q, mode: "insensitive" } },
                { customer: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        items: { orderBy: { sortOrder: "asc" }, include: { product: { select: { id: true, name: true, sku: true } } } },
      },
      orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
      take: 501,
      }),
    ]);
    return Response.json({
      sales: sales.slice(0, 500).map((sale) => ({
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
      })),
      hasMore: sales.length > 500,
      currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS SALES]", error);
    return Response.json({ error: "Não foi possível consultar as vendas." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Vendas");
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = createSaleSchema.safeParse(body.data);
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
        const productQuantities = new Map<string, { quantity: typeof calculation.lines[number]["quantity"]; productName: string }>();
        for (const line of calculation.lines) {
          const productId = input.items[line.sortOrder]?.productId;
          if (!productId) continue;
          const product = await tx.product.findFirst({
            where: { id: productId, companyId: tenant.companyId, status: "ACTIVE" },
            select: { id: true, name: true, stockQuantity: true, unitCost: true },
          });
          if (!product) return { kind: "product" as const };
          const existing = productQuantities.get(productId);
          productQuantities.set(productId, {
            quantity: existing ? existing.quantity.plus(line.quantity) : line.quantity,
            productName: product.name,
          });
        }
        for (const [productId, aggregate] of productQuantities) {
          const product = await tx.product.findUnique({ where: { id: productId }, select: { stockQuantity: true, unitCost: true } });
          if (!product || aggregate.quantity.greaterThan(product.stockQuantity)) return { kind: "insufficient" as const };
        }
        const fingerprint = saleFingerprint(input, calculation.totalAmount.toString());
        const duplicate = await tx.sale.findFirst({
          where: { companyId: tenant.companyId, duplicateFingerprint: fingerprint },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const sale = await tx.sale.create({
          data: {
            companyId: tenant.companyId,
            customerId: input.customerId ?? null,
            createdById: tenant.userId,
            occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
            currencyCode: input.currencyCode,
            description: input.description,
            externalReference: input.externalReference,
            sourceType: input.sourceType,
            subtotal: calculation.subtotal,
            discountTotal: calculation.discountTotal,
            totalAmount: calculation.totalAmount,
            duplicateFingerprint: fingerprint,
            items: {
              create: calculation.lines.map((line) => ({
                description: line.description,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                discount: line.discount,
                lineTotal: line.lineTotal,
                sortOrder: line.sortOrder,
                productId: input.items[line.sortOrder]?.productId ?? null,
              })),
            },
          },
          include: { customer: true, items: { orderBy: { sortOrder: "asc" } } },
        });
        for (const [productId, aggregate] of productQuantities) {
          const product = await tx.product.findUnique({ where: { id: productId }, select: { stockQuantity: true, unitCost: true } });
          if (!product) return { kind: "product" as const };
          const before = product.stockQuantity;
          const after = before.minus(aggregate.quantity);
          await tx.product.update({ where: { id: productId }, data: { stockQuantity: after } });
          await tx.stockMovement.create({
            data: {
              companyId: tenant.companyId,
              productId,
              actorId: tenant.userId,
              occurredOn: new Date(`${input.occurredOn}T00:00:00.000Z`),
              type: "SALE",
              quantity: aggregate.quantity,
              unitCost: product.unitCost,
              quantityBefore: before,
              quantityAfter: after,
              reason: `Venda ${sale.id}`,
              referenceType: "SALE",
              referenceId: sale.id,
            },
          });
        }
        await recordSecurityEvent(
          {
            eventType: "SALE_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "SALE_CREATED",
              saleId: sale.id,
              customerId: sale.customerId ?? null,
              totalAmount: sale.totalAmount.toString(),
              currencyCode: sale.currencyCode,
            },
          },
          tx,
        );
        return { kind: "created" as const, sale };
      }),
    );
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
      return Response.json({ error: "Não existe quantidade suficiente em stock para uma das linhas da venda." }, { status: 409 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "Esta venda corresponde exactamente a uma venda existente." }, { status: 409 });
    }
    return Response.json({
      sale: {
        ...result.sale,
        occurredOn: dateOnly(result.sale.occurredOn),
        subtotal: result.sale.subtotal.toString(),
        discountTotal: result.sale.discountTotal.toString(),
        totalAmount: result.sale.totalAmount.toString(),
        items: result.sale.items.map((item) => ({
          ...item,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          discount: item.discount.toString(),
          lineTotal: item.lineTotal.toString(),
        })),
      },
    }, { status: 201 });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS SALE CREATE]", error);
    return Response.json({ error: "Não foi possível guardar a venda." }, { status: 500 });
  }
}
