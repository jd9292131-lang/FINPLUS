
export const PERMISSION_ACTIONS = [
  "view",
  "create",
  "update",
  "delete",
  "approve",
  "export",
  "manage",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type CompanyRole =
  | "OWNER"
  | "ADMIN"
  | "MANAGER"
  | "EMPLOYEE";

export type MembershipStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED";

export type PermissionMode = "SIMPLE" | "ADVANCED";

// Modelo anterior — mantido para compatibilidade.
export interface RolePermissionGrant {
  companyId: string;
  moduleCode: string;
  action: string;
  enabled: boolean;
}

export interface IndividualPermissionOverride {
  membershipId: string;
  moduleCode: string;
  action: string;
  allowed: boolean;
}

export interface PermissionContext {
  companyId: string;
  membershipId: string;
  membershipCompanyId: string;
  role: CompanyRole;
  status: MembershipStatus;
  permissionMode: PermissionMode;
  rolePermissions: RolePermissionGrant[];
  individualPermissions: IndividualPermissionOverride[];
}

// Modelo avançado.
export interface AuthorizationContext {
  companyId: string;
  permissionMode: PermissionMode;
  membership: {
    id: string;
    companyId: string;
    role: CompanyRole;
    status: MembershipStatus;
  };
  permissions: {
    id: string;
    moduleCode: string;
    action: PermissionAction;
  }[];
  roleGrants: {
    companyId: string;
    role: CompanyRole;
    permissionId: string;
    enabled: boolean;
  }[];
  membershipOverrides: {
    membershipId: string;
    permissionId: string;
    allowed: boolean;
  }[];
}

export interface PermissionRequest {
  moduleCode: string;
  action: PermissionAction;
}

export type AuthorizationReason =
  | "AUTHORIZED"
  | "COMPANY_MISMATCH"
  | "INACTIVE_MEMBERSHIP"
  | "SIMPLE_MODE"
  | "PERMISSION_NOT_FOUND"
  | "PERMISSION_DENIED";

export interface AuthorizationResult {
  allowed: boolean;
  reason: AuthorizationReason;
}

function evaluateAuthorization(
  context: AuthorizationContext,
  request: PermissionRequest,
): AuthorizationResult {
  if (context.membership.companyId !== context.companyId) {
    return { allowed: false, reason: "COMPANY_MISMATCH" };
  }

  if (context.membership.status !== "ACTIVE") {
    return { allowed: false, reason: "INACTIVE_MEMBERSHIP" };
  }

  // OWNER tem autorização total nos dois modos.
  // Continua sujeito à validação da empresa e do estado.
  if (context.membership.role === "OWNER") {
    return { allowed: true, reason: "AUTHORIZED" };
  }

  if (context.permissionMode === "SIMPLE") {
    return { allowed: false, reason: "SIMPLE_MODE" };
  }

  const permission = context.permissions.find(
    (item) =>
      item.moduleCode === request.moduleCode &&
      item.action === request.action,
  );

  if (!permission) {
    return { allowed: false, reason: "PERMISSION_NOT_FOUND" };
  }

  const override = context.membershipOverrides.find(
    (item) =>
      item.membershipId === context.membership.id &&
      item.permissionId === permission.id,
  );

  if (override) {
    return override.allowed
      ? { allowed: true, reason: "AUTHORIZED" }
      : { allowed: false, reason: "PERMISSION_DENIED" };
  }

  const grant = context.roleGrants.find(
    (item) =>
      item.companyId === context.companyId &&
      item.role === context.membership.role &&
      item.permissionId === permission.id,
  );

  if (grant?.enabled) {
    return { allowed: true, reason: "AUTHORIZED" };
  }

  return { allowed: false, reason: "PERMISSION_DENIED" };
}

// API avançada: hasPermission(context, { moduleCode, action })
export function hasPermission(
  context: AuthorizationContext,
  request: PermissionRequest,
): boolean;

// API anterior: hasPermission(context, moduleCode, action)
export function hasPermission(
  context: PermissionContext,
  moduleCode: string,
  action: PermissionAction,
): boolean;

export function hasPermission(
  context: AuthorizationContext | PermissionContext,
  requestOrModule: PermissionRequest | string,
  legacyAction?: PermissionAction,
): boolean {
  // Compatibilidade com o modelo anterior.
  if (typeof requestOrModule === "string") {
    const legacy = context as PermissionContext;

    if (legacy.membershipCompanyId !== legacy.companyId) {
      return false;
    }

    if (legacy.status !== "ACTIVE") {
      return false;
    }

    if (legacy.role === "OWNER") {
      return true;
    }

    if (legacy.permissionMode === "SIMPLE") {
      return false;
    }

    const override = legacy.individualPermissions.find(
      (item) =>
        item.membershipId === legacy.membershipId &&
        item.moduleCode === requestOrModule &&
        item.action === legacyAction,
    );

    if (override) {
      return override.allowed;
    }

    return legacy.rolePermissions.some(
      (item) =>
        item.companyId === legacy.companyId &&
        item.moduleCode === requestOrModule &&
        item.action === legacyAction &&
        item.enabled,
    );
  }

  return evaluateAuthorization(
    context as AuthorizationContext,
    requestOrModule,
  ).allowed;
}

// Disponível para a camada de autorização.
export function getAuthorizationResult(
  context: AuthorizationContext,
  request: PermissionRequest,
): AuthorizationResult {
  return evaluateAuthorization(context, request);
}
