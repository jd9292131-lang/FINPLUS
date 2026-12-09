import { AuthorizationError } from "@/core/authorization/server";
import { TenantContextError, getTenantContext } from "@/core/tenancy";
import type { TenantContext } from "@/core/tenancy";

export class OwnerRequiredError extends Error {
  constructor() {
    super("Apenas o OWNER pode executar esta operação.");
    this.name = "OwnerRequiredError";
  }
}

export async function requireCompanyOwner(
  request: Request,
): Promise<TenantContext> {
  const tenant = await getTenantContext(request);

  if (tenant.membership.role !== "OWNER") {
    throw new OwnerRequiredError();
  }

  return tenant;
}

export function authErrorResponse(error: unknown): Response | null {
  if (error instanceof AuthorizationError || error instanceof OwnerRequiredError) {
    return Response.json({ error: "Operação não autorizada." }, { status: 403 });
  }

  if (error instanceof TenantContextError) {
    if (error.code === "UNAUTHENTICATED") {
      return Response.json({ error: "Sessão não autenticada." }, { status: 401 });
    }

    if (
      error.code === "MEMBERSHIP_NOT_FOUND" ||
      error.code === "MEMBERSHIP_NOT_ACTIVE"
    ) {
      return Response.json({ error: "Acesso empresarial não autorizado." }, { status: 403 });
    }

    if (error.code === "MULTIPLE_MEMBERSHIPS") {
      return Response.json(
        { error: "O contexto empresarial é ambíguo." },
        { status: 409 },
      );
    }

    return Response.json(
      { error: "Não foi possível validar o contexto empresarial." },
      { status: 500 },
    );
  }

  return null;
}
