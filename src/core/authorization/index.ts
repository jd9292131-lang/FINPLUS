
import {
  getAuthorizationResult,
  type AuthorizationContext,
  type PermissionRequest,
} from "@/core/permissions";

import type { CompanyRole } from "@/core/permissions";

export type ProtectedMembershipOperation =
  | "DELETE"
  | "DEACTIVATE"
  | "SUSPEND"
  | "CHANGE_ROLE"
  | "REPLACE";

export function canModifyOwnerMembership(
  targetRole: CompanyRole,
  operation: ProtectedMembershipOperation,
): boolean {
  void operation;
  // O OWNER é obrigatório e não pode ser removido,
  // suspenso, desactivado, substituído ou convertido.
  if (targetRole === "OWNER") {
    return false;
  }

  return true;
}

export function authorize(
  context: AuthorizationContext,
  request: PermissionRequest,
) {
  return getAuthorizationResult(context, request);
}
