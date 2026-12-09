import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import {
  commercialAuthErrorResponse,
  requireEnabledCommercialOwner,
} from "@/core/commercial/authorization";
import { customerFingerprint } from "@/core/commercial/fingerprint";
import { customerStatusSchema, updateCustomerSchema } from "@/core/commercial/schemas";
import { withCommercialTransactionLock } from "@/core/commercial/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

function snapshot(customer: {
  name: string;
  identificationType: string | null;
  identificationNumber: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  classification: string | null;
  status: string;
  version: number;
}): Prisma.InputJsonObject {
  return {
    name: customer.name,
    identificationType: customer.identificationType,
    identificationNumber: customer.identificationNumber,
    email: customer.email,
    phone: customer.phone,
    address: customer.address,
    classification: customer.classification,
    status: customer.status,
    version: customer.version,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Clientes");
    const { customerId } = await context.params;
    const customer = await prisma.commercialCustomer.findFirst({
      where: { id: customerId, companyId: tenant.companyId },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
        sales: {
          where: { companyId: tenant.companyId },
          orderBy: { occurredOn: "desc" },
          take: 100,
          include: { items: { orderBy: { sortOrder: "asc" } } },
        },
      },
    });
    if (!customer) {
      return Response.json({ error: "Cliente não encontrado." }, { status: 404 });
    }
    return Response.json({
      customer: {
        ...customer,
        sales: customer.sales.map((sale) => ({
          ...sale,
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
      },
    });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS CUSTOMER]", error);
    return Response.json({ error: "Não foi possível consultar o cliente." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Clientes");
    const { customerId } = await context.params;
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = updateCustomerSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Os dados do cliente são inválidos.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const input = parsed.data;
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const customer = await tx.commercialCustomer.findFirst({
          where: { id: customerId, companyId: tenant.companyId },
        });
        if (!customer) return { kind: "not_found" as const };
        if (customer.version !== input.version) return { kind: "stale" as const };

        const fingerprint = customerFingerprint({
          name: input.name,
          identificationType: input.identificationType,
          identificationNumber: input.identificationNumber,
          email: input.email,
          phone: input.phone,
          address: input.address,
          classification: input.classification,
        });
        const duplicate = await tx.commercialCustomer.findFirst({
          where: {
            companyId: tenant.companyId,
            duplicateFingerprint: fingerprint,
            id: { not: customer.id },
          },
          select: { id: true },
        });
        if (duplicate) return { kind: "duplicate" as const };

        const nextVersion = customer.version + 1;
        const before = snapshot(customer);
        const after = snapshot({
          ...customer,
          name: input.name,
          identificationType: input.identificationType ?? null,
          identificationNumber: input.identificationNumber ?? null,
          email: input.email ?? null,
          phone: input.phone ?? null,
          address: input.address ?? null,
          classification: input.classification ?? null,
          version: nextVersion,
        });
        if (JSON.stringify(before) === JSON.stringify(after)) {
          return { kind: "unchanged" as const };
        }
        await tx.commercialCustomerRevision.create({
          data: {
            companyId: tenant.companyId,
            customerId: customer.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.commercialCustomer.update({
          where: { id: customer.id },
          data: {
            name: input.name,
            identificationType: input.identificationType,
            identificationNumber: input.identificationNumber,
            email: input.email,
            phone: input.phone,
            address: input.address,
            classification: input.classification,
            duplicateFingerprint: fingerprint,
            version: nextVersion,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "CUSTOMER_UPDATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "CUSTOMER_UPDATED",
              customerId: customer.id,
              version: nextVersion,
              reason: input.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, customer: updated };
      }),
    );
    if (result.kind === "not_found") {
      return Response.json({ error: "Cliente não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O cliente foi alterado. Actualize antes de guardar." }, { status: 409 });
    }
    if (result.kind === "duplicate") {
      return Response.json({ error: "A correcção corresponde a outro cliente." }, { status: 409 });
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({ customer: result.customer });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS CUSTOMER UPDATE]", error);
    return Response.json({ error: "Não foi possível guardar a correcção do cliente." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ customerId: string }> },
) {
  try {
    const tenant = await requireEnabledCommercialOwner(request, "Clientes");
    const { customerId } = await context.params;
    const body = await readJson(request);
    if (!body.success) {
      return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    }
    const parsed = customerStatusSchema.safeParse(body.data);
    if (!parsed.success) {
      return Response.json(
        { error: "Indique a versão e o motivo da desactivação.", details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const result = await prisma.$transaction((tx) =>
      withCommercialTransactionLock(tx, async () => {
        const customer = await tx.commercialCustomer.findFirst({
          where: { id: customerId, companyId: tenant.companyId },
        });
        if (!customer) return { kind: "not_found" as const };
        if (customer.version !== parsed.data.version) return { kind: "stale" as const };
        if (customer.status === "INACTIVE") return { kind: "inactive" as const };
        const nextVersion = customer.version + 1;
        const before = snapshot(customer);
        const after = snapshot({ ...customer, status: "INACTIVE", version: nextVersion });
        await tx.commercialCustomerRevision.create({
          data: {
            companyId: tenant.companyId,
            customerId: customer.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: parsed.data.reason,
            beforeSnapshot: before,
            afterSnapshot: after,
          },
        });
        const updated = await tx.commercialCustomer.update({
          where: { id: customer.id },
          data: { status: "INACTIVE", version: nextVersion },
        });
        await recordSecurityEvent(
          {
            eventType: "CUSTOMER_DEACTIVATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "CUSTOMER_DEACTIVATED",
              customerId: customer.id,
              version: nextVersion,
              reason: parsed.data.reason,
            },
          },
          tx,
        );
        return { kind: "updated" as const, customer: updated };
      }),
    );
    if (result.kind === "not_found") {
      return Response.json({ error: "Cliente não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json({ error: "O cliente foi alterado. Actualize antes de desactivar." }, { status: 409 });
    }
    if (result.kind === "inactive") {
      return Response.json({ error: "O cliente já se encontra inactivo." }, { status: 409 });
    }
    return Response.json({ customer: result.customer });
  } catch (error) {
    const response = commercialAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS CUSTOMER DEACTIVATE]", error);
    return Response.json({ error: "Não foi possível desactivar o cliente." }, { status: 500 });
  }
}
