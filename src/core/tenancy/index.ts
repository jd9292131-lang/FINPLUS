import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  CompanyRole,
  MembershipStatus,
  PermissionMode,
} from "@/core/permissions";

export type TenantContextErrorCode =
  | "UNAUTHENTICATED"
  | "MEMBERSHIP_NOT_FOUND"
  | "MEMBERSHIP_NOT_ACTIVE"
  | "MULTIPLE_MEMBERSHIPS"
  | "COMPANY_SETTINGS_NOT_FOUND"
  | "INCONSISTENT_CONTEXT";

const errorMessages: Record<TenantContextErrorCode, string> = {
  UNAUTHENTICATED: "É necessária uma sessão autenticada.",
  MEMBERSHIP_NOT_FOUND: "Não existe uma associação empresarial para o utilizador.",
  MEMBERSHIP_NOT_ACTIVE: "A associação empresarial não está activa.",
  MULTIPLE_MEMBERSHIPS:
    "O utilizador tem várias associações empresariais e não foi seleccionada uma empresa.",
  COMPANY_SETTINGS_NOT_FOUND:
    "Não existem definições para a empresa associada.",
  INCONSISTENT_CONTEXT: "Os dados da associação empresarial são inconsistentes.",
};

export class TenantContextError extends Error {
  constructor(readonly code: TenantContextErrorCode) {
    super(errorMessages[code]);
    this.name = "TenantContextError";
  }
}

export interface TenantContext {
  userId: string;
  sessionId: string;
  companyId: string;
  company: {
    id: string;
    name: string;
  };
  membership: {
    id: string;
    userId: string;
    companyId: string;
    role: CompanyRole;
    status: MembershipStatus;
  };
  permissionMode: PermissionMode;
}

export async function getTenantContext(
  request: Request,
): Promise<TenantContext> {
  const authenticatedSession = await auth.api.getSession({
    headers: request.headers,
  });

  if (!authenticatedSession) {
    throw new TenantContextError("UNAUTHENTICATED");
  }

  const userId = authenticatedSession.user.id;
  const memberships = await prisma.companyMembership.findMany({
    where: { userId },
    include: {
      company: {
        include: {
          settings: true,
        },
      },
    },
  });

  if (memberships.length === 0) {
    throw new TenantContextError("MEMBERSHIP_NOT_FOUND");
  }

  if (memberships.length > 1) {
    throw new TenantContextError("MULTIPLE_MEMBERSHIPS");
  }

  const membership = memberships[0];

  if (!membership || membership.userId !== userId) {
    throw new TenantContextError("INCONSISTENT_CONTEXT");
  }

  if (membership.status !== "ACTIVE") {
    throw new TenantContextError("MEMBERSHIP_NOT_ACTIVE");
  }

  const company = membership.company;

  if (!company || membership.companyId !== company.id) {
    throw new TenantContextError("INCONSISTENT_CONTEXT");
  }

  const settings = company.settings;

  if (!settings) {
    throw new TenantContextError("COMPANY_SETTINGS_NOT_FOUND");
  }

  if (
    settings.companyId !== company.id ||
    (settings.permissionMode !== "SIMPLE" &&
      settings.permissionMode !== "ADVANCED")
  ) {
    throw new TenantContextError("INCONSISTENT_CONTEXT");
  }

  return {
    userId,
    sessionId: authenticatedSession.session.id,
    companyId: company.id,
    company: {
      id: company.id,
      name: company.name,
    },
    membership: {
      id: membership.id,
      userId: membership.userId,
      companyId: membership.companyId,
      role: membership.role,
      status: membership.status,
    },
    permissionMode: settings.permissionMode,
  };
}