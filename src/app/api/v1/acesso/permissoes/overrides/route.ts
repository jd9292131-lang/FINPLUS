import { z } from "zod";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { PERMISSION_ACTIONS } from "@/core/permissions";
import { recordSecurityEvent } from "@/core/audit";
import { prisma } from "@/lib/prisma";

const membershipOverrideSchema = z.object({
  membershipId: z.string().min(1),
  permissionId: z.string().min(1),
  allowed: z.boolean(),
});

export async function PUT(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    if (tenant.permissionMode !== "ADVANCED") {
      return Response.json(
        { error: "Os overrides só podem ser configurados no modo ADVANCED." },
        { status: 409 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    const validation = membershipOverrideSchema.safeParse(body);
    if (!validation.success) {
      return Response.json(
        { error: "Os dados do override são inválidos." },
        { status: 400 },
      );
    }

    const [membership, permission] = await Promise.all([
      prisma.companyMembership.findFirst({
        where: {
          id: validation.data.membershipId,
          companyId: tenant.companyId,
        },
        select: { id: true, role: true },
      }),
      prisma.permission.findUnique({
        where: { id: validation.data.permissionId },
      }),
    ]);

    if (!membership || membership.role === "OWNER") {
      return Response.json(
        { error: "A membership não existe ou não aceita overrides." },
        { status: 404 },
      );
    }

    if (
      !permission ||
      !(PERMISSION_ACTIONS as readonly string[]).includes(permission.action)
    ) {
      return Response.json(
        { error: "A permissão não existe no catálogo válido." },
        { status: 404 },
      );
    }

    const override = await prisma.$transaction(async (tx) => {
      const value = await tx.membershipPermission.upsert({
        where: {
          membershipId_permissionId: {
            membershipId: membership.id,
            permissionId: permission.id,
          },
        },
        create: {
          membershipId: membership.id,
          permissionId: permission.id,
          allowed: validation.data.allowed,
        },
        update: { allowed: validation.data.allowed },
      });

      await recordSecurityEvent(
        {
          eventType: "PERMISSION_CHANGED",
          result: "SUCCESS",
          userId: tenant.userId,
          companyId: tenant.companyId,
          userAgent: request.headers.get("user-agent") ?? undefined,
          metadata: {
            membershipId: membership.id,
            permissionId: permission.id,
            moduleCode: permission.moduleCode,
            action: permission.action,
            allowed: validation.data.allowed,
          },
        },
        tx,
      );

      return value;
    });

    return Response.json({ override });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS MEMBERSHIP OVERRIDE]", error);
    return Response.json(
      { error: "Não foi possível actualizar o override." },
      { status: 500 },
    );
  }
}
