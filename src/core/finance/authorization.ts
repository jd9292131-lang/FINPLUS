import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import type { TenantContext } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";

type FinanceModule = "Financeiro" | "Tesouraria";

class FinanceModuleUnavailableError extends Error {
  constructor() {
    super("O módulo não está seleccionado para esta empresa.");
    this.name = "FinanceModuleUnavailableError";
  }
}

export async function requireEnabledOwnerModule(
  request: Request,
  moduleName: FinanceModule,
): Promise<TenantContext> {
  const tenant = await requireCompanyOwner(request);
  const companyModule = await prisma.companyModule.findFirst({
    where: { companyId: tenant.companyId, moduleName },
    select: { enabled: true },
  });
  if (!companyModule?.enabled) throw new FinanceModuleUnavailableError();
  return tenant;
}

export function financeAuthErrorResponse(error: unknown): Response | null {
  const response = authErrorResponse(error);
  if (response) return response;
  if (error instanceof FinanceModuleUnavailableError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  return null;
}
