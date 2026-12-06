import { describe, expect, it } from "vitest";
import {
  authorize,
} from "@/core/authorization";
import {
  hasPermission,
  type AuthorizationContext,
} from "@/core/permissions";

const permission = {
  id: "permission_sales_view",
  moduleCode: "SALES",
  action: "view" as const,
};

function createContext(
  overrides: Partial<AuthorizationContext> = {},
): AuthorizationContext {
  return {
    companyId: "company_1",
    permissionMode: "ADVANCED",
    membership: {
      id: "membership_1",
      companyId: "company_1",
      role: "EMPLOYEE",
      status: "ACTIVE",
    },
    permissions: [permission],
    roleGrants: [
      {
        companyId: "company_1",
        role: "EMPLOYEE",
        permissionId: permission.id,
        enabled: true,
      },
    ],
    membershipOverrides: [],
    ...overrides,
  };
}

describe("FINPLUS authorization", () => {
  it.each(["SIMPLE", "ADVANCED"] as const)(
    "permite acesso total ao OWNER no modo %s sem grants",
    (permissionMode) => {
      const context = createContext({
        permissionMode,
        membership: {
          id: "owner_membership",
          companyId: "company_1",
          role: "OWNER",
          status: "ACTIVE",
        },
        permissions: [],
        roleGrants: [],
        membershipOverrides: [],
      });

      expect(
        hasPermission(context, {
          moduleCode: "ANY_MODULE",
          action: "manage",
        }),
      ).toBe(true);
    },
  );

  it.each(["INACTIVE", "SUSPENDED"] as const)(
    "nega acesso a uma membership %s, incluindo OWNER",
    (status) => {
      const context = createContext({
        membership: {
          id: "owner_membership",
          companyId: "company_1",
          role: "OWNER",
          status,
        },
      });

      expect(
        hasPermission(context, {
          moduleCode: "SALES",
          action: "view",
        }),
      ).toBe(false);
    },
  );

  it("nega acesso funcional aos restantes perfis em SIMPLE", () => {
    const context = createContext({
      permissionMode: "SIMPLE",
    });

    expect(
      authorize(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toEqual({
      allowed: false,
      reason: "SIMPLE_MODE",
    });
  });

  it("permite acesso quando existe grant activo para o papel", () => {
    const context = createContext();

    expect(
      authorize(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toEqual({
      allowed: true,
      reason: "AUTHORIZED",
    });
  });

  it("nega acesso quando o grant do papel está desactivado", () => {
    const context = createContext({
      roleGrants: [
        {
          companyId: "company_1",
          role: "EMPLOYEE",
          permissionId: permission.id,
          enabled: false,
        },
      ],
    });

    expect(
      hasPermission(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toBe(false);
  });

  it("permite que um override individual conceda acesso", () => {
    const context = createContext({
      roleGrants: [],
      membershipOverrides: [
        {
          membershipId: "membership_1",
          permissionId: permission.id,
          allowed: true,
        },
      ],
    });

    expect(
      hasPermission(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toBe(true);
  });

  it("permite que um override individual retire acesso concedido ao papel", () => {
    const context = createContext({
      membershipOverrides: [
        {
          membershipId: "membership_1",
          permissionId: permission.id,
          allowed: false,
        },
      ],
    });

    expect(
      hasPermission(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toBe(false);
  });

  it("não aceita grants atribuídos a outra empresa", () => {
    const context = createContext({
      roleGrants: [
        {
          companyId: "company_2",
          role: "EMPLOYEE",
          permissionId: permission.id,
          enabled: true,
        },
      ],
    });

    expect(
      hasPermission(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toBe(false);
  });

  it("nega acesso quando a membership pertence a outra empresa", () => {
    const context = createContext({
      membership: {
        id: "membership_1",
        companyId: "company_2",
        role: "EMPLOYEE",
        status: "ACTIVE",
      },
    });

    expect(
      authorize(context, {
        moduleCode: "SALES",
        action: "view",
      }),
    ).toEqual({
      allowed: false,
      reason: "COMPANY_MISMATCH",
    });
  });

  it("nega acesso quando a permissão não existe no catálogo", () => {
    const context = createContext();

    expect(
      hasPermission(context, {
        moduleCode: "FINANCE",
        action: "delete",
      }),
    ).toBe(false);
  });
});
