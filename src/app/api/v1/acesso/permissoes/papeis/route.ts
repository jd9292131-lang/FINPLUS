import { z } from "zod";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { PERMISSION_ACTIONS } from "@/core/permissions";
import { recordSecurityEvent } from "@/core/audit";
import { prisma } from "@/lib/prisma";

const roleGrantSchema = z.object({
  role: z.enum(["ADMIN", "MANAGER", "EMPLOYEE"]),
  permissionId: z.string().min(1),
  enabled: z.boolean(),
});

export async function PUT(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    if (tenant.permissionMode !== "ADVANCED") {
      return Response.json(
        { error: "As permissões só podem ser configuradas no modo ADVANCED." },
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

    const validation = roleGrantSchema.safeParse(body);
    if (!validation.success) {
      return Response.json(
        { error: "Os dados da permissão são inválidos." },
        { status: 400 },
      );
    }

    const permission = await prisma.permission.findUnique({
      where: { id: validation.data.permissionId },
    });
    if (
      !permission ||
      !(PERMISSION_ACTIONS as readonly string[]).includes(permission.action)
    ) {
      return Response.json(
        { error: "A permissão não existe no catálogo válido." },
        { status: 404 },
      );
    }

    const roleGrant = await prisma.$transaction(async (tx) => {
      const grant = await tx.companyRolePermission.upsert({
        where: {
          companyId_role_permissionId: {
            companyId: tenant.companyId,
            role: validation.data.role,
            permissionId: permission.id,
          },
        },
        create: {
          companyId: tenant.companyId,
          role: validation.data.role,
          permissionId: permission.id,
          enabled: validation.data.enabled,
        },
        update: { enabled: validation.data.enabled },
      });

      await recordSecurityEvent(
        {
          eventType: "PERMISSION_CHANGED",
          result: "SUCCESS",
          userId: tenant.userId,
          companyId: tenant.companyId,
          userAgent: request.headers.get("user-agent") ?? undefined,
          metadata: {
            permissionId: permission.id,
            moduleCode: permission.moduleCode,
            action: permission.action,
            role: validation.data.role,
            enabled: validation.data.enabled,
          },
        },
        tx,
      );

      return grant;
    });

    return Response.json({ roleGrant });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS ROLE PERMISSION]", error);
    return Response.json(
      { error: "Não foi possível actualizar a permissão do papel." },
      { status: 500 },
    );
  }
}
