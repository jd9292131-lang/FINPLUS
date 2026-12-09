import { beforeEach, describe, expect, it, vi } from "vitest";

type TestTransaction = { events: Record<string, unknown>[] };

const mocks = vi.hoisted(() => ({
  requireCompanyOwner: vi.fn(),
  transaction: vi.fn(),
  recordSecurityEvent: vi.fn(),
  failAudit: false,
  moduleEnabled: true,
  records: [] as Record<string, unknown>[],
  accounts: [] as Record<string, unknown>[],
  movements: [] as Record<string, unknown>[],
  events: [] as Record<string, unknown>[],
  sequence: 0,
}));

vi.mock("@/core/auth", () => ({
  authErrorResponse: () => null,
  requireCompanyOwner: mocks.requireCompanyOwner,
}));
vi.mock("@/core/audit", () => ({
  recordSecurityEvent: mocks.recordSecurityEvent,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    companyModule: {
      findFirst: async () => ({ enabled: mocks.moduleEnabled }),
    },
  },
}));

import { POST as createFinancialEntry } from "@/app/api/v1/financeiro/route";
import { POST as createTreasuryOverviewRecord } from "@/app/api/v1/tesouraria/route";
import { POST as createTreasuryMovement } from "@/app/api/v1/tesouraria/movimentos/route";

function createTransactionMock() {
  mocks.transaction.mockImplementation(
    async (operation: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const records = [...mocks.records];
      const accounts = [...mocks.accounts];
      const movements = [...mocks.movements];
      const events: Record<string, unknown>[] = [];
      const tx = {
        events,
        $queryRaw: async () => [],
        companySettings: {
          findUniqueOrThrow: async () => ({
            primaryCurrency: "AOA",
            secondaryCurrencies: ["USD"],
          }),
        },
        financialEntry: {
          findFirst: async ({ where }: { where: Record<string, unknown> }) =>
            records.find((item) =>
              item.companyId === where.companyId &&
              item.duplicateFingerprint === where.duplicateFingerprint &&
              (where.id === undefined || item.id !== (where.id as Record<string, unknown>).not),
            ) ?? null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const entry = {
              id: `entry_${++mocks.sequence}`,
              status: "ACTIVE",
              version: 1,
              ...data,
            };
            records.push(entry);
            return entry;
          },
        },
        treasuryAccount: {
          findFirst: async ({ where }: { where: Record<string, unknown> }) =>
            accounts.find((item) =>
              item.id === where.id &&
              item.companyId === where.companyId &&
              (where.name === undefined || item.name === where.name),
            ) ?? null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const account = {
              id: `account_${++mocks.sequence}`,
              isActive: true,
              version: 1,
              ...data,
            };
            accounts.push(account);
            return account;
          },
        },
        treasuryMovement: {
          findFirst: async ({ where }: { where: Record<string, unknown> }) =>
            movements.find((item) =>
              item.companyId === where.companyId &&
              item.duplicateFingerprint === where.duplicateFingerprint &&
              (where.id === undefined || item.id !== (where.id as Record<string, unknown>).not),
            ) ?? null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const movement = {
              id: `movement_${++mocks.sequence}`,
              status: "POSTED",
              version: 1,
              ...data,
            };
            movements.push(movement);
            return movement;
          },
        },
      };
      const result = await operation(tx);
      mocks.records.splice(0, mocks.records.length, ...records);
      mocks.accounts.splice(0, mocks.accounts.length, ...accounts);
      mocks.movements.splice(0, mocks.movements.length, ...movements);
      mocks.events.push(...events);
      return result;
    },
  );
  mocks.recordSecurityEvent.mockImplementation(
    async (event: Record<string, unknown>, tx: TestTransaction) => {
      if (mocks.failAudit) throw new Error("audit storage failed");
      tx.events.push(event);
    },
  );
}

function request(path: string, body: Record<string, unknown>) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("finance and treasury APIs", () => {
  beforeEach(() => {
    mocks.requireCompanyOwner.mockReset().mockResolvedValue({
      userId: "owner_1",
      companyId: "company_authenticated",
      membership: { role: "OWNER", status: "ACTIVE" },
    });
    mocks.transaction.mockReset();
    mocks.recordSecurityEvent.mockReset();
    mocks.failAudit = false;
    mocks.moduleEnabled = true;
    mocks.records.length = 0;
    mocks.accounts.length = 0;
    mocks.movements.length = 0;
    mocks.events.length = 0;
    mocks.sequence = 0;
    createTransactionMock();
  });

  it("stores a financial record for the authenticated company with exact decimal input", async () => {
    const response = await createFinancialEntry(
      request("/api/v1/financeiro", {
        companyId: "forged_company",
        entryType: "REVENUE",
        description: "Venda",
        amount: "1234567890123456.12345678",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.records).toHaveLength(1);
    expect(mocks.records[0]).toMatchObject({
      companyId: "company_authenticated",
      amount: "1234567890123456.12345678",
      currencyCode: "AOA",
    });

    expect(mocks.records[0]?.companyId).not.toBe("forged_company");
    expect(mocks.events).toHaveLength(1);
    expect(body.entry.amount).toBe("1234567890123456.12345678");
  });

  it("denies operations when the company has not enabled the module", async () => {
    mocks.moduleEnabled = false;
    const response = await createFinancialEntry(
      request("/api/v1/financeiro", {
        entryType: "REVENUE",
        description: "Venda",
        amount: "1",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }),
    );

    expect(response.status).toBe(403);
    expect(mocks.records).toHaveLength(0);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects exact duplicate records without persisting an extra event", async () => {
    const payload = {
      entryType: "EXPENSE",
      description: "Renda",
      amount: "100.00",
      currencyCode: "AOA",
      occurredOn: "2026-12-07",
    };
    expect((await createFinancialEntry(request("/api/v1/financeiro", payload))).status).toBe(201);
    expect((await createFinancialEntry(request("/api/v1/financeiro", { ...payload, amount: "100" }))).status).toBe(409);
    expect(mocks.records).toHaveLength(1);
    expect(mocks.events).toHaveLength(1);
  });

  it("rolls back a financial record when its audit event fails", async () => {
    mocks.failAudit = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await createFinancialEntry(
      request("/api/v1/financeiro", {
        entryType: "COST",
        description: "Compra",
        amount: "0",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }),
    );

    expect(response.status).toBe(500);
    expect(mocks.records).toHaveLength(0);
    expect(mocks.events).toHaveLength(0);
    consoleError.mockRestore();
  });

  it("uses only a company-owned treasury account and records movement provenance atomically", async () => {
    mocks.accounts.push({
      id: "cash_1",
      companyId: "company_authenticated",
      currencyCode: "AOA",
      isActive: true,
    });
    const response = await createTreasuryMovement(
      request("/api/v1/tesouraria/movimentos", {
        accountId: "cash_1",
        direction: "INFLOW",
        description: "Recebimento em caixa",
        amount: "0.00000001",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.movements).toHaveLength(1);
    expect(mocks.movements[0]).toMatchObject({
      companyId: "company_authenticated",
      accountId: "cash_1",
      amount: "0.00000001",
      status: "POSTED",
    });
    expect(body.movement.amount).toBe("0.00000001");
    expect(mocks.events).toHaveLength(1);
  });

  it("rejects an exact duplicate treasury movement", async () => {
    mocks.accounts.push({
      id: "cash_1",
      companyId: "company_authenticated",
      currencyCode: "AOA",
      isActive: true,
    });
    const payload = {
      accountId: "cash_1",
      direction: "OUTFLOW",
      description: "Pagamento",
      amount: "12.50",
      currencyCode: "AOA",
      occurredOn: "2026-12-07",
    };
    expect(
      (await createTreasuryMovement(request("/api/v1/tesouraria/movimentos", payload))).status,
    ).toBe(201);
    expect(
      (await createTreasuryMovement(request("/api/v1/tesouraria/movimentos", { ...payload, amount: "12.5" }))).status,
    ).toBe(409);
    expect(mocks.movements).toHaveLength(1);
    expect(mocks.events).toHaveLength(1);
  });

  it("rejects a treasury account from another company without writing data", async () => {
    mocks.accounts.push({
      id: "cash_foreign",
      companyId: "company_other",
      currencyCode: "AOA",
      isActive: true,
    });
    const response = await createTreasuryMovement(
      request("/api/v1/tesouraria/movimentos", {
        accountId: "cash_foreign",
        direction: "OUTFLOW",
        description: "Pagamento",
        amount: "10",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }),
    );

    expect(response.status).toBe(404);
    expect(mocks.movements).toHaveLength(0);
    expect(mocks.events).toHaveLength(0);
  });

  it("rolls back treasury account creation when audit persistence fails", async () => {
    mocks.failAudit = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await createTreasuryOverviewRecord(
      request("/api/v1/tesouraria", {
        accountType: "BANK",
        name: "Conta principal",
        institutionName: "Banco local",
        currencyCode: "AOA",
      }),
    );

    expect(response.status).toBe(500);
    expect(mocks.accounts).toHaveLength(0);
    expect(mocks.events).toHaveLength(0);
    consoleError.mockRestore();
  });
});
