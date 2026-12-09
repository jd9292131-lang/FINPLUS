import { requireAuthorization, AuthorizationError } from "@/core/authorization/server";
import { authErrorResponse } from "@/core/auth";
import type { TenantContext } from "@/core/tenancy";
import type { PermissionAction } from "@/core/permissions";
import { prisma } from "@/lib/prisma";

class HrModuleUnavailableError extends Error {
  constructor() {
    super("O módulo RH não está seleccionado para esta empresa.");
  }
}

export async function requireHrAuthorization(
  request: Request,
  action: PermissionAction,
): Promise<TenantContext> {
  const tenant = await requireAuthorization(request, { moduleCode: "RH", action });
  const module = await prisma.companyModule.findFirst({
    where: { companyId: tenant.companyId, moduleName: "RH" },
    select: { enabled: true },
  });
  if (!module?.enabled) throw new HrModuleUnavailableError();
  return tenant;
}

export function hrAuthErrorResponse(error: unknown): Response | null {
  const response = authErrorResponse(error);
  if (response) return response;
  if (error instanceof AuthorizationError) {
    return Response.json({ error: "Operação não autorizada." }, { status: 403 });
  }
  if (error instanceof HrModuleUnavailableError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  return null;
}
