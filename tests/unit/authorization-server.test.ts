import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getTenantContext: vi.fn(),
  findPermission: vi.fn(),
  findRoleGrants: vi.fn(),
  findMembershipOverrides: vi.fn(),
}));

vi.mock("@/core/tenancy", () => ({
  getTenantContext: mocks.getTenantContext,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    permission: { findUnique: mocks.findPermission },
    companyRolePermission: { findMany: mocks.findRoleGrants },
    membershipPermission: { findMany: mocks.findMembershipOverrides },
  },
}));

import {
  authorizeRequest,
  requireAuthorization,
  AuthorizationError,
} from "@/core/authorization/server";

function createTenantContext(
  overrides: Record<string, unknown> = {},
) {
  return {
    userId: "user_1",
    companyId: "company_1",
    company: { id: "company_1", name: "Empresa FINPLUS" },
    membership: {
      id: "membership_1",
      userId: "user_1",
      companyId: "company_1",
      role: "EMPLOYEE",
      status: "ACTIVE",
    },
    permissionMode: "ADVANCED",
    ...overrides,
  };
}

function createRequest() {
  return new Request(
    "http://localhost:3000/api/private?companyId=company_spoofed",
    { headers: { "x-company-id": "company_spoofed" } },
  );
}

const requestPermission = {
  moduleCode: "FINANCE",
  action: "view" as const,
};

const permission = {
  id: "permission_finance_view",
  moduleCode: "FINANCE",
  action: "view",
};

describe("server authorization adapter", () => {
  beforeEach(() => {
    mocks.getTenantContext.mockReset();
    mocks.findPermission.mockReset();
    mocks.findRoleGrants.mockReset();
    mocks.findMembershipOverrides.mockReset();
    mocks.getTenantContext.mockResolvedValue(createTenantContext());
    mocks.findPermission.mockResolvedValue(permission);
    mocks.findRoleGrants.mockResolvedValue([]);
    mocks.findMembershipOverrides.mockResolvedValue([]);
  });

  it("uses the authenticated tenant's company and membership for DB queries", async () => {
    const request = createRequest();

    await authorizeRequest(request, requestPermission);

    expect(mocks.getTenantContext).toHaveBeenCalledWith(request);
    expect(mocks.findRoleGrants).toHaveBeenCalledWith({
      where: { companyId: "company_1", role: "EMPLOYEE" },
    });
    expect(mocks.findMembershipOverrides).toHaveBeenCalledWith({
      where: { membershipId: "membership_1" },
    });
  });

  it("allows OWNER even when the permission catalog has no entry", async () => {
    mocks.getTenantContext.mockResolvedValue(
      createTenantContext({
        membership: {
          id: "membership_owner",
          userId: "user_1",
          companyId: "company_1",
          role: "OWNER",
          status: "ACTIVE",
        },
      }),
    );
    mocks.findPermission.mockResolvedValue(null);

    const result = await authorizeRequest(createRequest(), requestPermission);

    expect(result.result).toEqual({ allowed: true, reason: "AUTHORIZED" });
    expect(mocks.findRoleGrants).not.toHaveBeenCalled();
  });

  it("denies non-OWNER when a permission is absent from the catalog", async () => {
    mocks.findPermission.mockResolvedValue(null);

    const result = await authorizeRequest(createRequest(), requestPermission);

    expect(result.result.allowed).toBe(false);
    expect(result.result.reason).toBe("PERMISSION_NOT_FOUND");
    expect(mocks.findRoleGrants).not.toHaveBeenCalled();
  });

  it("allows an ADVANCED grant for the tenant role", async () => {
    mocks.findRoleGrants.mockResolvedValue([
      {
        companyId: "company_1",
        role: "EMPLOYEE",
        permissionId: permission.id,
        enabled: true,
      },
    ]);

    const result = await authorizeRequest(createRequest(), requestPermission);

    expect(result.result).toEqual({ allowed: true, reason: "AUTHORIZED" });
  });

  it("lets a negative individual override take precedence over a role grant", async () => {
    mocks.findRoleGrants.mockResolvedValue([
      {
        companyId: "company_1",
        role: "EMPLOYEE",
        permissionId: permission.id,
        enabled: true,
      },
    ]);
    mocks.findMembershipOverrides.mockResolvedValue([
      {
        membershipId: "membership_1",
        permissionId: permission.id,
        allowed: false,
      },
    ]);

    const result = await authorizeRequest(createRequest(), requestPermission);

    expect(result.result).toEqual({
      allowed: false,
      reason: "PERMISSION_DENIED",
    });
  });

  it("throws a typed error when authorization is denied", async () => {
    await expect(
      requireAuthorization(createRequest(), requestPermission),
    ).rejects.toBeInstanceOf(AuthorizationError);
  });
});
