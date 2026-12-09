import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  companyDataTypes,
  companyModuleNames,
  requiredOnboardingSteps,
} from "@/core/company-onboarding";

type TestCompany = Record<string, unknown> & {
  status: string;
};

type TestOnboarding = Record<string, unknown> & {
  currentStep: string;
  completedSteps: string[];
  completionPercentage: number;
  completedAt: Date | null;
};

type TestState = {
  company: TestCompany;
  onboarding: TestOnboarding;
  events: Record<string, unknown>[];
};

const mocks = vi.hoisted(() => ({
  state: null as TestState | null,
  failAudit: false,
  failCompanyUpdate: false,
  transaction: vi.fn(),
  requireCompanyOwner: vi.fn(),
}));

vi.mock("@/core/auth", () => ({
  authErrorResponse: () => null,
  requireCompanyOwner: mocks.requireCompanyOwner,
}));

vi.mock("@/core/audit", () => ({
  recordSecurityEvent: async (
    event: Record<string, unknown>,
    tx: {
      securityEvent: {
        create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
      };
    },
  ) => tx.securityEvent.create({ data: event }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));

import { PATCH } from "@/app/api/v1/empresa/onboarding/route";
import { PUT } from "@/app/api/v1/empresa/onboarding/[step]/route";
import { POST } from "@/app/api/v1/empresa/onboarding/confirmar/route";

const tenant = {
  userId: "owner_1",
  companyId: "company_1",
  membership: { id: "membership_1", role: "OWNER", status: "ACTIVE" },
};

function createCompany(status = "AGUARDA_DADOS"): TestCompany {
  return {
    id: "company_1",
    name: "Empresa FINPLUS",
    legalName: null,
    taxNumber: null,
    entityType: "Sociedade",
    activityStartDate: new Date("2020-01-01T00:00:00.000Z"),
    logoDataUrl: null,
    website: null,
    email: null,
    phone: null,
    employeeCount: 5,
    annualTurnover: null,
    totalAssets: null,
    sizeClassification: null,
    address: "Rua A",
    status,
    settings: {
      primaryCurrency: "AOA",
      secondaryCurrencies: [],
      fiscalYearStart: new Date("2026-01-01T00:00:00.000Z"),
      fiscalYearEnd: new Date("2026-12-31T00:00:00.000Z"),
      timezone: "Africa/Luanda",
    },
    activities: [{ isPrimary: true }],
    modules: companyModuleNames.map((moduleName) => ({ moduleName })),
    dataSources: [{ sourceType: "Excel" }],
    dataAvailability: companyDataTypes.map((dataType) => ({
      dataType,
      status: "NA",
    })),
    location: { province: "Luanda" },
  };
}

function createOnboarding(): TestOnboarding {
  return {
    companyId: "company_1",
    currentStep: "REVIEW",
    completedSteps: [...requiredOnboardingSteps, "REVIEW"],
    completionPercentage: 100,
    completedAt: new Date("2026-04-01T12:00:00.000Z"),
  };
}

function createTransaction(state: TestState) {
  function project<T extends Record<string, unknown>>(
    record: T,
    select?: Record<string, boolean>,
  ) {
    if (!select) return record;
    return Object.fromEntries(
      Object.keys(select).map((field) => [field, record[field]]),
    );
  }

  return {
    $queryRaw: async () => [],
    companyOnboarding: {
      upsert: async ({
        create,
        update,
      }: {
        create: Partial<TestOnboarding>;
        update: Partial<TestOnboarding>;
      }) => {
        Object.assign(state.onboarding, update);
        return state.onboarding ?? Object.assign({}, create);
      },
      update: async ({ data }: { data: Partial<TestOnboarding> }) => {
        Object.assign(state.onboarding, data);
        return state.onboarding;
      },
      findUnique: async () => state.onboarding,
    },
    company: {
      findUniqueOrThrow: async ({
        select,
      }: {
        select?: Record<string, boolean>;
      }) => project(state.company, select),
      findUnique: async () => state.company,
      update: async ({ data }: { data: Partial<TestCompany> }) => {
        if (mocks.failCompanyUpdate) {
          throw new Error("Company persistence failed");
        }
        Object.assign(state.company, data);
        return state.company;
      },
    },
    securityEvent: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (mocks.failAudit) throw new Error("Audit persistence failed");
        state.events.push(data);
        return data;
      },
    },
  };
}

function createRequest(
  method: string,
  body: unknown = {},
) {
  return new Request("http://localhost:3000/api/v1/empresa/onboarding", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("M02 onboarding routes", () => {
  beforeEach(() => {
    mocks.state = {
      company: createCompany(),
      onboarding: createOnboarding(),
      events: [],
    };
    mocks.failAudit = false;
    mocks.failCompanyUpdate = false;
    mocks.requireCompanyOwner.mockReset().mockResolvedValue(tenant);
    mocks.transaction.mockReset().mockImplementation(
      async (operation: (tx: ReturnType<typeof createTransaction>) => unknown) => {
        const state = mocks.state;
        if (!state) throw new Error("Test state is unavailable");
        const draft = structuredClone(state);
        const result = await operation(createTransaction(draft));
        Object.assign(state, draft);
        return result;
      },
    );
  });

  it("navigates without invalidating confirmation or creating an audit event", async () => {
    const confirmedAt = mocks.state?.onboarding.completedAt;
    const response = await PATCH(
      createRequest("PATCH", { currentStep: "GOALS" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.state?.company.status).toBe("AGUARDA_DADOS");
    expect(mocks.state?.onboarding.completedAt).toEqual(confirmedAt);
    expect(mocks.state?.events).toHaveLength(0);
  });

  it("ignores a client-supplied company status", async () => {
    const response = await PATCH(
      createRequest("PATCH", {
        currentStep: "ACTIVITY",
        status: "ACTIVA",
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.state?.company.status).toBe("AGUARDA_DADOS");
  });

  it("invalidates confirmation after an effective edit and permits reconfirmation", async () => {
    const edit = await PUT(
      createRequest("PUT", {
        employeeCount: 10,
        annualTurnover: null,
        totalAssets: null,
        sizeClassification: null,
      }),
      { params: Promise.resolve({ step: "DIMENSION" }) },
    );

    expect(edit.status).toBe(200);
    expect(mocks.state?.company.employeeCount).toBe(10);
    expect(mocks.state?.company.status).toBe("CONFIGURADA");
    expect(mocks.state?.onboarding.completedAt).toBeNull();
    expect(mocks.state?.events).toHaveLength(1);

    const confirmation = await POST(createRequest("POST"));

    expect(confirmation.status).toBe(200);
    expect(mocks.state?.company.status).toBe("AGUARDA_DADOS");
    expect(mocks.state?.onboarding.completedAt).toBeInstanceOf(Date);
    expect(mocks.state?.events).toHaveLength(2);
  });

  it("rejects confirmation when required configuration is incomplete", async () => {
    const state = mocks.state;
    if (!state) throw new Error("Test state is unavailable");
    state.company.activities = [];
    state.onboarding.completedSteps = [];
    state.onboarding.completionPercentage = 0;
    state.onboarding.completedAt = null;

    const response = await POST(createRequest("POST"));

    expect(response.status).toBe(409);
    expect(mocks.state?.company.status).toBe("AGUARDA_DADOS");
    expect(mocks.state?.onboarding.completedAt).toBeNull();
    expect(mocks.state?.events).toHaveLength(0);
  });

  it("rolls back a configuration write when audit persistence fails", async () => {
    mocks.failAudit = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await PUT(
      createRequest("PUT", {
        employeeCount: 12,
        annualTurnover: null,
        totalAssets: null,
        sizeClassification: null,
      }),
      { params: Promise.resolve({ step: "DIMENSION" }) },
    );

    expect(response.status).toBe(500);
    expect(mocks.state?.company.employeeCount).toBe(5);
    expect(mocks.state?.company.status).toBe("AGUARDA_DADOS");
    expect(mocks.state?.onboarding.completedAt).toBeInstanceOf(Date);
    expect(mocks.state?.events).toHaveLength(0);
    consoleError.mockRestore();
  });

  it("returns an error and preserves persisted state when company persistence fails", async () => {
    mocks.failCompanyUpdate = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await PUT(
      createRequest("PUT", {
        employeeCount: 12,
        annualTurnover: null,
        totalAssets: null,
        sizeClassification: null,
      }),
      { params: Promise.resolve({ step: "DIMENSION" }) },
    );

    expect(response.status).toBe(500);
    expect(mocks.state?.company.employeeCount).toBe(5);
    expect(mocks.state?.onboarding.completedAt).toBeInstanceOf(Date);
    expect(mocks.state?.events).toHaveLength(0);
    consoleError.mockRestore();
  });
});
