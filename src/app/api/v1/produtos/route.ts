import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { productSchema } from "@/core/commercial/schemas";
import { withCommercialTransactionLock } from "@/core/commercial/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

export async function GET(request: Request) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status");
    if (status && status !== "ACTIVE" && status !== "INACTIVE") {
      return Response.json({ error: "O estado do produto é inválido." }, { status: 400 });
    }
    const products = await prisma.product.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ name: "asc" }],
      take: 501,
    });
    return Response.json({
      products: products.slice(0, 500).map((product) => ({
        ...product,
        unitCost: product.unitCost.toString(),
        unitPrice: product.unitPrice.toString(),
        stockQuantity: product.stockQuantity.toString(),
      })),
      hasMore: products.length > 500,
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS PRODUCTS]", error);
    return Response.json({ error: "Não foi possível consultar os produtos." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Stock");
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = productSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados do produto são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        if (input.sku) {
          const duplicate = await tx.product.findFirst({
            where: { companyId: tenant.companyId, sku: input.sku },
            select: { id: true },
          });
          if (duplicate) return { kind: "duplicate" as const };
        }
        const product = await tx.product.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            name: input.name,
            sku: input.sku ?? null,
            description: input.description ?? null,
            unitCost: new Prisma.Decimal(input.unitCost),
            unitPrice: new Prisma.Decimal(input.unitPrice),
          },
        });
        await recordSecurityEvent(
          {
            eventType: "PRODUCT_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: { operation: "PRODUCT_CREATED", productId: product.id, sku: product.sku },
          },
          tx,
        );
        return { kind: "created" as const, product };
      }),
    );
    if (result.kind === "duplicate") {
      return Response.json({ error: "Já existe um produto com esse código/SKU nesta empresa." }, { status: 409 });
    }
    return Response.json({
      product: {
        ...result.product,
        unitCost: result.product.unitCost.toString(),
        unitPrice: result.product.unitPrice.toString(),
        stockQuantity: result.product.stockQuantity.toString(),
      },
    }, { status: 201 });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS PRODUCT CREATE]", error);
    return Response.json({ error: "Não foi possível guardar o produto." }, { status: 500 });
  }
}
