import { z } from "zod";
import {
  authErrorResponse,
  requireCompanyOwner,
} from "@/core/auth";
import {
  canModifyOwnerMembership,
} from "@/core/authorization";
import { recordSecurityEvent } from "@/core/audit";
import { prisma } from "@/lib/prisma";

const updateMembershipSchema = z
  .object({
    role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),
  })
  .refine((value) => value.role !== undefined || value.status !== undefined);

class MembershipUpdateConflictError extends Error {}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ membershipId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { membershipId } = await context.params;
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    const validation = updateMembershipSchema.safeParse(body);

    if (!validation.success) {
      return Response.json(
        { error: "Os dados da associação são inválidos." },
        { status: 400 },
      );
    }

    const membership = await prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId: tenant.companyId },
      select: {
        id: true,
        userId: true,
        role: true,
        status: true,
      },
    });

    if (!membership) {
      return Response.json(
        { error: "A associação não existe nesta empresa." },
        { status: 404 },
      );
    }

    const operation =
      validation.data.role !== undefined
        ? "CHANGE_ROLE"
        : validation.data.status === "SUSPENDED"
          ? "SUSPEND"
          : "DEACTIVATE";

    if (!canModifyOwnerMembership(membership.role, operation)) {
      return Response.json(
        { error: "A associação OWNER não pode ser alterada." },
        { status: 409 },
      );
    }

    const data: {
      role?: "ADMIN" | "MANAGER" | "EMPLOYEE";
      status?: "ACTIVE" | "INACTIVE" | "SUSPENDED";
    } = {};
    if (validation.data.role !== undefined) data.role = validation.data.role;
    if (validation.data.status !== undefined) {
      data.status = validation.data.status;
    }

    await prisma.$transaction(async (tx) => {
      const updated = await tx.companyMembership.updateMany({
        where: {
          id: membership.id,
          companyId: tenant.companyId,
          role: { not: "OWNER" },
        },
        data,
      });

      if (updated.count !== 1) {
        throw new MembershipUpdateConflictError();
      }

      if (
        validation.data.status !== undefined &&
        validation.data.status !== "ACTIVE"
      ) {
        await tx.session.deleteMany({
          where: { userId: membership.userId },
        });
      }

      if (
        validation.data.role !== undefined &&
        validation.data.role !== membership.role
      ) {
        await recordSecurityEvent(
          {
            eventType: "ROLE_CHANGED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              membershipId,
              previousRole: membership.role,
              newRole: validation.data.role,
            },
          },
          tx,
        );
      }

      if (
        validation.data.status !== undefined &&
        validation.data.status !== membership.status
      ) {
        const eventType =
          validation.data.status === "SUSPENDED"
            ? "USER_SUSPENDED"
            : validation.data.status === "INACTIVE"
              ? "USER_DEACTIVATED"
              : "USER_REACTIVATED";

        await recordSecurityEvent(
          {
            eventType,
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              membershipId,
              previousStatus: membership.status,
              newStatus: validation.data.status,
            },
          },
          tx,
        );
      }
    });

    const updatedMembership = await prisma.companyMembership.findFirst({
      where: { id: membershipId, companyId: tenant.companyId },
      include: {
        user: {
          select: { id: true, name: true, email: true, emailVerified: true },
        },
      },
    });

    return Response.json({ membership: updatedMembership });
  } catch (error) {
    if (error instanceof MembershipUpdateConflictError) {
      return Response.json(
        { error: "A associação foi alterada por outra operação." },
        { status: 409 },
      );
    }

    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS USER UPDATE]", error);
    return Response.json(
      { error: "Não foi possível actualizar a associação." },
      { status: 500 },
    );
  }
}
