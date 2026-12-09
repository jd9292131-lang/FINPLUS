import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { customerFingerprint } from "@/core/commercial/fingerprint";
import { customerSchema } from "@/core/commercial/schemas";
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
    const tenant = await requireEnabledCommercialOwner(request, "Clientes");
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const status = searchParams.get("status");
    if (status && status !== "ACTIVE" && status !== "INACTIVE") {
      return Response.json({ error: "O estado do cliente é inválido." }, { status: 400 });
    }
    const customers = await prisma.commercialCustomer.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}),
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { identificationNumber: { contains: query, mode: "insensitive" } },
                { email: { contains: query, mode: "insensitive" } },
                { phone: { contains: query, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ name: "asc" }],
      take: 501,
      include: { _count: { select: { sales: true } } },
    });
    return Response.json({
      customers: customers.slice(0, 500),
      hasMore: customers.length > 500,
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS CUSTOMERS]", error);
    return Response.json({ error: "Não foi possível consultar os clientes." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Clientes");
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = customerSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados do cliente são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const fingerprint = customerFingerprint(parsed.data);
        const duplicate = await tx.commercialCustomer.findFirst({
          where: { companyId: tenant.companyId, duplicateFingerprint: fingerprint },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };
        const customer = await tx.commercialCustomer.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            name: parsed.data.name,
            identificationType: parsed.data.identificationType,
            identificationNumber: parsed.data.identificationNumber,
            email: parsed.data.email,
            phone: parsed.data.phone,
            address: parsed.data.address,
            classification: parsed.data.classification,
            duplicateFingerprint: fingerprint,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "CUSTOMER_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "CUSTOMER_CREATED",
              customerId: customer.id,
              status: customer.status,
            },
          },
          tx,
        );
        return { kind: "created" as const, customer };
      }),
    );
    if (result.kind === "duplicate") {
      return Response.json(
        { error: "Já existe um cliente com estes dados identificativos." },
        { status: 409 },
      );
    }
    return Response.json({ customer: result.customer }, { status: 201 });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS CUSTOMER CREATE]", error);
    return Response.json({ error: "Não foi possível guardar o cliente." }, { status: 500 });
  }
}
