
import { describe, expect, it } from "vitest";
import {
  hasPermission,
  type PermissionContext,
} from "@/core/permissions";

function createContext(
  overrides: Partial<PermissionContext> = {},
): PermissionContext {
  return {
    companyId: "company-1",
    membershipId: "membership-1",
    membershipCompanyId: "company-1",
    role: "EMPLOYEE",
    status: "ACTIVE",
    permissionMode: "ADVANCED",
    rolePermissions: [],
    individualPermissions: [],
    ...overrides,
  };
}

describe("Permission service", () => {
  it("permite ao OWNER todas as operações em SIMPLE", () => {
    const context = createContext({
      role: "OWNER",
      permissionMode: "SIMPLE",
    });

    expect(hasPermission(context, "FINANCE", "manage")).toBe(true);
    expect(hasPermission(context, "SALES", "delete")).toBe(true);
  });

  it("permite ao OWNER todas as operações em ADVANCED", () => {
    const context = createContext({
      role: "OWNER",
      permissionMode: "ADVANCED",
    });

    expect(hasPermission(context, "FINANCE", "approve")).toBe(true);
    expect(hasPermission(context, "STOCK", "export")).toBe(true);
  });

  it("não exige grants individuais para o OWNER", () => {
    const context = createContext({
      role: "OWNER",
      rolePermissions: [],
      individualPermissions: [],
    });

    expect(hasPermission(context, "ANY_MODULE", "manage")).toBe(true);
  });

  it.each(["INACTIVE", "SUSPENDED"] as const)(
    "bloqueia memberships com estado %s",
    (status) => {
      const context = createContext({
        role: "OWNER",
        status,
      });

      expect(hasPermission(context, "FINANCE", "view")).toBe(false);
    },
  );

  it.each(["ADMIN", "MANAGER", "EMPLOYEE"] as const)(
    "bloqueia %s no modo SIMPLE",
    (role) => {
      const context = createContext({
        role,
        permissionMode: "SIMPLE",
      });

      expect(hasPermission(context, "FINANCE", "view")).toBe(false);
    },
  );

  it("permite uma operação com grant do perfil", () => {
    const context = createContext({
      rolePermissions: [
        {
          companyId: "company-1",
          moduleCode: "FINANCE",
          action: "view",
          enabled: true,
        },
      ],
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(true);
  });

  it("bloqueia uma operação sem grant", () => {
    const context = createContext();

    expect(hasPermission(context, "FINANCE", "view")).toBe(false);
  });

  it("permite uma excepção individual positiva", () => {
    const context = createContext({
      individualPermissions: [
        {
          membershipId: "membership-1",
          moduleCode: "FINANCE",
          action: "view",
          allowed: true,
        },
      ],
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(true);
  });

  it("nega uma excepção individual mesmo com grant do perfil", () => {
    const context = createContext({
      rolePermissions: [
        {
          companyId: "company-1",
          moduleCode: "FINANCE",
          action: "view",
          enabled: true,
        },
      ],
      individualPermissions: [
        {
          membershipId: "membership-1",
          moduleCode: "FINANCE",
          action: "view",
          allowed: false,
        },
      ],
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(false);
  });

  it("ignora grants pertencentes a outra empresa", () => {
    const context = createContext({
      rolePermissions: [
        {
          companyId: "company-2",
          moduleCode: "FINANCE",
          action: "view",
          enabled: true,
        },
      ],
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(false);
  });

  it("bloqueia memberships associadas a outra empresa", () => {
    const context = createContext({
      membershipCompanyId: "company-2",
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(false);
  });

  it("ignora excepções individuais de outra membership", () => {
    const context = createContext({
      individualPermissions: [
        {
          membershipId: "membership-2",
          moduleCode: "FINANCE",
          action: "view",
          allowed: true,
        },
      ],
    });

    expect(hasPermission(context, "FINANCE", "view")).toBe(false);
  });
});
