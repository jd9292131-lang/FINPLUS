import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import type { TenantContext } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";

type CommercialModule = "Vendas" | "Clientes" | "Stock";

class CommercialModuleUnavailableError extends Error {
  constructor(moduleName: CommercialModule) {
    super(`O módulo ${moduleName} não está seleccionado para esta empresa.`);
    this.name = "CommercialModuleUnavailableError";
  }
}

export async function requireEnabledCommercialOwner(
  request: Request,
  moduleName: CommercialModule,
): Promise<TenantContext> {
  const tenant = await requireCompanyOwner(request);
  const companyModule = await prisma.companyModule.findFirst({
    where: { companyId: tenant.companyId, moduleName },
    select: { enabled: true },
  });
  if (!companyModule?.enabled) throw new CommercialModuleUnavailableError(moduleName);
  return tenant;
}

export function commercialAuthErrorResponse(error: unknown): Response | null {
  const response = authErrorResponse(error);
  if (response) return response;
  if (error instanceof CommercialModuleUnavailableError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  return null;
}
