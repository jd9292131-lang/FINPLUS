import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findManyMemberships: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    companyMembership: {
      findMany: mocks.findManyMemberships,
    },
  },
}));

import { getTenantContext } from "@/core/tenancy";

type MembershipFixture = {
  id: string;
  userId: string;
  companyId: string;
  role: "OWNER" | "ADMIN" | "MANAGER" | "EMPLOYEE";
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  company: {
    id: string;
    name: string;
    settings: {
      companyId: string;
      permissionMode: "SIMPLE" | "ADVANCED";
    } | null;
  };
};

function createRequest(companyId?: string) {
  const target = companyId
    ? `http://localhost:3000/api/private?companyId=${companyId}`
    : "http://localhost:3000/api/private";

  return new Request(target, {
    headers: companyId ? { "x-company-id": companyId } : undefined,
  });
}

function createMembership(
  overrides: Partial<MembershipFixture> = {},
): MembershipFixture {
  const companyId = overrides.companyId ?? "company_1";
  const companyOverrides = overrides.company;

  return {
    id: overrides.id ?? "membership_1",
    userId: overrides.userId ?? "user_1",
    companyId,
    role: overrides.role ?? "OWNER",
    status: overrides.status ?? "ACTIVE",
    company: {
      id: companyOverrides?.id ?? companyId,
      name: companyOverrides?.name ?? "Empresa FINPLUS",
      settings:
        companyOverrides?.settings === undefined
          ? { companyId, permissionMode: "SIMPLE" }
          : companyOverrides.settings,
    },
  };
}

function authenticate(userId = "user_1") {
  mocks.getSession.mockResolvedValue({
    user: { id: userId },
    session: { id: "session_1" },
  });
}

describe("getTenantContext", () => {
  beforeEach(() => {
    mocks.getSession.mockReset();
    mocks.findManyMemberships.mockReset();
  });

  it("rejeita quando não existe uma sessão autenticada", async () => {
    mocks.getSession.mockResolvedValue(null);

    await expect(getTenantContext(createRequest())).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    expect(mocks.findManyMemberships).not.toHaveBeenCalled();
  });

  it("rejeita um utilizador sem membership empresarial", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([]);

    await expect(getTenantContext(createRequest())).rejects.toMatchObject({
      code: "MEMBERSHIP_NOT_FOUND",
    });
    expect(mocks.findManyMemberships).toHaveBeenCalledWith({
      where: { userId: "user_1" },
      include: { company: { include: { settings: true } } },
    });
  });

  it("devolve o contexto de uma membership ACTIVE e as definições da empresa", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([createMembership()]);

    await expect(getTenantContext(createRequest())).resolves.toEqual({
      userId: "user_1",
      sessionId: "session_1",
      companyId: "company_1",
      company: {
        id: "company_1",
        name: "Empresa FINPLUS",
      },
      membership: {
        id: "membership_1",
        userId: "user_1",
        companyId: "company_1",
        role: "OWNER",
        status: "ACTIVE",
      },
      permissionMode: "SIMPLE",
    });
  });

  it.each(["INACTIVE", "SUSPENDED"] as const)(
    "rejeita uma membership %s",
    async (status) => {
      authenticate();
      mocks.findManyMemberships.mockResolvedValue([
        createMembership({ status }),
      ]);

      await expect(getTenantContext(createRequest())).rejects.toMatchObject({
        code: "MEMBERSHIP_NOT_ACTIVE",
      });
    },
  );

  it("ignora o identificador de empresa enviado pelo cliente", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([createMembership()]);

    const context = await getTenantContext(createRequest("company_spoofed"));

    expect(context.companyId).toBe("company_1");
    expect(mocks.findManyMemberships).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_1" },
      }),
    );
  });

  it("rejeita uma empresa sem CompanySettings", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([
      createMembership({
        company: {
          id: "company_1",
          name: "Empresa FINPLUS",
          settings: null,
        },
      }),
    ]);

    await expect(getTenantContext(createRequest())).rejects.toMatchObject({
      code: "COMPANY_SETTINGS_NOT_FOUND",
    });
  });

  it("rejeita dados inconsistentes entre membership e empresa", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([
      createMembership({
        company: {
          id: "company_2",
          name: "Outra empresa",
          settings: {
            companyId: "company_2",
            permissionMode: "ADVANCED",
          },
        },
      }),
    ]);

    await expect(getTenantContext(createRequest())).rejects.toMatchObject({
      name: "TenantContextError",
      code: "INCONSISTENT_CONTEXT",
    });
  });

  it("rejeita várias memberships em vez de seleccionar uma empresa arbitrariamente", async () => {
    authenticate();
    mocks.findManyMemberships.mockResolvedValue([
      createMembership(),
      createMembership({
        id: "membership_2",
        companyId: "company_2",
        company: {
          id: "company_2",
          name: "Outra empresa",
          settings: {
            companyId: "company_2",
            permissionMode: "ADVANCED",
          },
        },
      }),
    ]);

    await expect(getTenantContext(createRequest())).rejects.toMatchObject({
      code: "MULTIPLE_MEMBERSHIPS",
    });
  });
});
