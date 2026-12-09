import { beforeEach, describe, expect, it, vi } from "vitest";

type TestTransaction = {
  events: Record<string, unknown>[];
};

const mocks = vi.hoisted(() => ({
  requireCompanyOwner: vi.fn(),
  transaction: vi.fn(),
  recordSecurityEvent: vi.fn(),
  failAudit: false,
  committedBatches: [] as Record<string, unknown>[],
  committedEvents: [] as Record<string, unknown>[],
}));

vi.mock("@/core/auth", () => ({
  authErrorResponse: () => null,
  requireCompanyOwner: mocks.requireCompanyOwner,
}));

vi.mock("@/core/audit", () => ({
  recordSecurityEvent: mocks.recordSecurityEvent,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));

import { POST } from "@/app/api/v1/dados/route";

function setUpTransactionMock() {
  mocks.transaction.mockImplementation(
    async (operation: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const pendingBatches: Record<string, unknown>[] = [];
      const pendingEvents: Record<string, unknown>[] = [];
      const tx = {
        events: pendingEvents,
        $queryRaw: async () => [],
        companySettings: {
          findUniqueOrThrow: async () => ({
            primaryCurrency: "AOA",
            secondaryCurrencies: [],
          }),
        },
        companyDataRecord: { findMany: async () => [] },
        dataImportBatch: {
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const batch = { id: "batch_1", version: 1, ...data };
            pendingBatches.push(batch);
            return batch;
          },
        },
      };

      const result = await operation(tx);
      mocks.committedBatches.push(...pendingBatches);
      mocks.committedEvents.push(...pendingEvents);
      return result;
    },
  );
  mocks.recordSecurityEvent.mockImplementation(
    async (
      event: Record<string, unknown>,
      tx: TestTransaction,
    ) => {
      if (mocks.failAudit) {
        throw new Error("audit storage failed");
      }
      tx.events.push(event);
    },
  );
}

function createRequest(companyId = "company_attacker") {
  return new Request("http://localhost:3000/api/v1/dados", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      companyId,
      dataType: "Vendas",
      fields: [
        {
          fieldName: "Quantidade",
          kind: "NUMBER",
          required: true,
          value: "0",
        },
      ],
    }),
  });
}

describe("POST /api/v1/dados", () => {
  beforeEach(() => {
    mocks.requireCompanyOwner.mockReset().mockResolvedValue({
      userId: "owner_1",
      companyId: "company_authenticated",
      membership: { role: "OWNER", status: "ACTIVE" },
    });
    mocks.transaction.mockReset();
    mocks.recordSecurityEvent.mockReset();
    mocks.failAudit = false;
    mocks.committedBatches.length = 0;
    mocks.committedEvents.length = 0;
    setUpTransactionMock();
  });

  it("uses the authenticated tenant and stages a zero value without auto-confirming", async () => {
    const response = await POST(createRequest());
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.committedBatches).toHaveLength(1);
    expect(mocks.committedBatches[0]).toMatchObject({
      companyId: "company_authenticated",
      dataType: "Vendas",
      status: "READY",
      validCount: 1,
      invalidCount: 0,
    });
    expect(mocks.committedBatches[0]?.companyId).not.toBe("company_attacker");
    expect(body.rows[0]).toMatchObject({
      status: "VALID",
      payload: { Quantidade: "0.0" },
    });
    expect(mocks.committedEvents).toHaveLength(1);
    expect(mocks.committedEvents[0]).toMatchObject({
      eventType: "DATA_IMPORT_CREATED",
      userId: "owner_1",
      companyId: "company_authenticated",
    });
  });

  it("rolls back the staged batch when the audit event cannot be written", async () => {
    mocks.failAudit = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await POST(createRequest());

    expect(response.status).toBe(500);
    expect(mocks.committedBatches).toHaveLength(0);
    expect(mocks.committedEvents).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
