import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { PERMISSION_ACTIONS } from "@/core/permissions";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const [settings, permissions, roleGrants, membershipOverrides] =
      await Promise.all([
        prisma.companySettings.findUnique({
          where: { companyId: tenant.companyId },
          select: { permissionMode: true },
        }),
        prisma.permission.findMany({
          where: { action: { in: [...PERMISSION_ACTIONS] } },
          orderBy: [{ moduleCode: "asc" }, { action: "asc" }],
        }),
        prisma.companyRolePermission.findMany({
          where: { companyId: tenant.companyId },
        }),
        prisma.membershipPermission.findMany({
          where: { membership: { companyId: tenant.companyId } },
          include: {
            membership: {
              select: {
                id: true,
                role: true,
                status: true,
                user: { select: { id: true, name: true, email: true } },
              },
            },
            permission: {
              select: { id: true, moduleCode: true, action: true },
            },
          },
        }),
      ]);

    return Response.json({
      permissionMode: settings?.permissionMode ?? null,
      permissions,
      roleGrants,
      membershipOverrides,
    });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS PERMISSIONS]", error);
    return Response.json(
      { error: "Não foi possível consultar as permissões." },
      { status: 500 },
    );
  }
}
