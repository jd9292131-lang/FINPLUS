import { beforeEach, describe, expect, it, vi } from "vitest";

type RecordData = Record<string, unknown>;

type SetupTransaction = {
  $queryRaw: (
    strings: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<unknown>;
  user: {
    count: () => Promise<number>;
    create: (args: { data: RecordData }) => Promise<RecordData>;
  };
  account: {
    create: (args: { data: RecordData }) => Promise<RecordData>;
  };
  company: {
    count: () => Promise<number>;
    create: (args: { data: RecordData }) => Promise<RecordData>;
  };
  companySettings: {
    create: (args: { data: RecordData }) => Promise<RecordData>;
  };
  companyMembership: {
    count: () => Promise<number>;
    create: (args: { data: RecordData }) => Promise<RecordData>;
  };
};

const mocks = vi.hoisted(() => ({
  database: {
    users: [] as RecordData[],
    accounts: [] as RecordData[],
    companies: [] as RecordData[],
    settings: [] as RecordData[],
    memberships: [] as RecordData[],
  },
  failSettingsCreate: false,
  transactionOperations: [] as string[],
  transactionRolledBack: false,
  hashPassword: vi.fn(async () => "hashed-password"),
  transaction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    $context: Promise.resolve({
      password: {
        hash: mocks.hashPassword,
      },
    }),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
  },
}));

import { POST } from "@/app/api/setup/route";

function createRequest() {
  return new Request("http://localhost:3000/api/setup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
    },
    body: JSON.stringify({
      companyName: "Empresa FINPLUS",
      ownerName: "Proprietário",
      ownerEmail: "owner@example.com",
      ownerPassword: "password-segura",
    }),
  });
}

function setUpTransactionMock() {
  mocks.transaction.mockImplementation(
    async (work: (tx: SetupTransaction) => Promise<unknown>) => {
      const pending = {
        users: [] as RecordData[],
        accounts: [] as RecordData[],
        companies: [] as RecordData[],
        settings: [] as RecordData[],
        memberships: [] as RecordData[],
      };

      const tx: SetupTransaction = {
        $queryRaw: async () => [{ locked: 1 }],
        user: {
          count: async () => mocks.database.users.length,
          create: async ({ data }) => {
            mocks.transactionOperations.push("user.create");
            pending.users.push(data);
            return data;
          },
        },
        account: {
          create: async ({ data }) => {
            mocks.transactionOperations.push("account.create");
            pending.accounts.push(data);
            return data;
          },
        },
        company: {
          count: async () => mocks.database.companies.length,
          create: async ({ data }) => {
            mocks.transactionOperations.push("company.create");
            const company = { ...data, id: "company_1" };
            pending.companies.push(company);
            return company;
          },
        },
        companySettings: {
          create: async ({ data }) => {
            mocks.transactionOperations.push("companySettings.create");
            if (mocks.failSettingsCreate) {
              throw new Error("CompanySettings creation failed");
            }
            pending.settings.push(data);
            return data;
          },
        },
        companyMembership: {
          count: async () => mocks.database.memberships.length,
          create: async ({ data }) => {
            mocks.transactionOperations.push("companyMembership.create");
            pending.memberships.push(data);
            return data;
          },
        },
      };

      let result: unknown;
      try {
        result = await work(tx);
      } catch (error) {
        mocks.transactionRolledBack = true;
        throw error;
      }

      mocks.database.users.push(...pending.users);
      mocks.database.accounts.push(...pending.accounts);
      mocks.database.companies.push(...pending.companies);
      mocks.database.settings.push(...pending.settings);
      mocks.database.memberships.push(...pending.memberships);

      return result;
    },
  );
}

describe("POST /api/setup", () => {
  beforeEach(() => {
    for (const records of Object.values(mocks.database)) {
      records.length = 0;
    }
    mocks.failSettingsCreate = false;
    mocks.transactionOperations.length = 0;
    mocks.transactionRolledBack = false;
    mocks.hashPassword.mockClear();
    mocks.transaction.mockReset();
    setUpTransactionMock();
  });

  it("cria OWNER, empresa, membership ACTIVE e CompanySettings SIMPLE", async () => {
    const response = await POST(createRequest());
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.success).toBe(true);
    expect(mocks.database.users).toHaveLength(1);
    expect(mocks.database.users[0]).toMatchObject({
      name: "Proprietário",
      email: "owner@example.com",
    });
    expect(mocks.database.accounts).toHaveLength(1);
    expect(mocks.database.accounts[0].password).toBe("hashed-password");
    expect(mocks.database.companies).toEqual([
      { name: "Empresa FINPLUS", id: "company_1" },
    ]);
    expect(mocks.database.memberships).toEqual([
      {
        userId: mocks.database.users[0].id,
        companyId: "company_1",
        role: "OWNER",
        status: "ACTIVE",
      },
    ]);
    expect(mocks.database.settings).toEqual([
      { companyId: "company_1", permissionMode: "SIMPLE" },
    ]);
  });

  it("rejeita uma segunda inicialização com HTTP 409", async () => {
    await POST(createRequest());

    const response = await POST(createRequest());
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe("O FINPLUS já foi inicializado.");
    expect(mocks.transaction).toHaveBeenCalledTimes(2);
    expect(mocks.database.accounts).toHaveLength(1);
    expect(mocks.database.companies).toHaveLength(1);
    expect(mocks.database.users).toHaveLength(1);
    expect(mocks.database.settings).toHaveLength(1);
    expect(mocks.database.memberships).toHaveLength(1);
  });

  it("não confirma quaisquer registos se a criação de CompanySettings falhar", async () => {
    mocks.failSettingsCreate = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(createRequest());

    expect(response.status).toBe(500);
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.transactionRolledBack).toBe(true);
    expect(mocks.transactionOperations).toEqual([
      "user.create",
      "account.create",
      "company.create",
      "companySettings.create",
    ]);
    expect(mocks.database.users).toHaveLength(0);
    expect(mocks.database.accounts).toHaveLength(0);
    expect(mocks.database.companies).toHaveLength(0);
    expect(mocks.database.settings).toHaveLength(0);
    expect(mocks.database.memberships).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
