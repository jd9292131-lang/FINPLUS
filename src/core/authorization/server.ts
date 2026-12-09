import {
  getAuthorizationResult,
  PERMISSION_ACTIONS,
  type AuthorizationContext,
  type AuthorizationResult,
  type PermissionAction,
  type PermissionRequest,
} from "@/core/permissions";
import { getTenantContext, type TenantContext } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";

export class AuthorizationError extends Error {
  constructor(readonly reason: AuthorizationResult["reason"]) {
    super(`A operação foi negada: ${reason}.`);
    this.name = "AuthorizationError";
  }
}

export interface RequestAuthorization {
  tenant: TenantContext;
  result: AuthorizationResult;
}

function isPermissionAction(action: string): action is PermissionAction {
  return (PERMISSION_ACTIONS as readonly string[]).includes(action);
}

export async function authorizeRequest(
  request: Request,
  permissionRequest: PermissionRequest,
): Promise<RequestAuthorization> {
  const tenant = await getTenantContext(request);
  const permission = await prisma.permission.findUnique({
    where: {
      moduleCode_action: {
        moduleCode: permissionRequest.moduleCode,
        action: permissionRequest.action,
      },
    },
  });

  const validPermission =
    permission && isPermissionAction(permission.action)
      ? {
          id: permission.id,
          moduleCode: permission.moduleCode,
          action: permission.action,
        }
      : undefined;

  const [roleGrants, membershipOverrides] = validPermission
    ? await Promise.all([
        prisma.companyRolePermission.findMany({
          where: {
            companyId: tenant.companyId,
            role: tenant.membership.role,
          },
        }),
        prisma.membershipPermission.findMany({
          where: {
            membershipId: tenant.membership.id,
          },
        }),
      ])
    : [[], []];

  const context: AuthorizationContext = {
    companyId: tenant.companyId,
    permissionMode: tenant.permissionMode,
    membership: tenant.membership,
    permissions: validPermission ? [validPermission] : [],
    roleGrants: roleGrants.map((grant) => ({
      companyId: grant.companyId,
      role: grant.role,
      permissionId: grant.permissionId,
      enabled: grant.enabled,
    })),
    membershipOverrides: membershipOverrides.map((override) => ({
      membershipId: override.membershipId,
      permissionId: override.permissionId,
      allowed: override.allowed,
    })),
  };

  return {
    tenant,
    result: getAuthorizationResult(context, permissionRequest),
  };
}

export async function requireAuthorization(
  request: Request,
  permissionRequest: PermissionRequest,
): Promise<TenantContext> {
  const { tenant, result } = await authorizeRequest(request, permissionRequest);

  if (!result.allowed) {
    throw new AuthorizationError(result.reason);
  }

  return tenant;
}
