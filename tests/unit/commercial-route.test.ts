import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireCompanyOwner: vi.fn(),
  transaction: vi.fn(),
  recordSecurityEvent: vi.fn(),
  moduleEnabled: true,
  failAudit: false,
  customers: [] as Record<string, unknown>[],
  sales: [] as Record<string, unknown>[],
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

import { POST as createCustomer } from "@/app/api/v1/clientes/route";
import { POST as createSale } from "@/app/api/v1/vendas/route";

function request(path: string, body: Record<string, unknown>) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function setUpTransaction() {
  mocks.transaction.mockImplementation(
    async (operation: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const pendingCustomers = [...mocks.customers];
      const pendingSales = [...mocks.sales];
      const pendingEvents: Record<string, unknown>[] = [];
      const tx = {
        $queryRaw: async () => [],
        companySettings: {
          findUniqueOrThrow: async () => ({
            primaryCurrency: "AOA",
            secondaryCurrencies: ["USD"],
          }),
        },
        commercialCustomer: {
          findFirst: async ({ where }: { where: Record<string, unknown> }) => {
            return pendingCustomers.find((customer) =>
              customer.companyId === where.companyId &&
              (where.duplicateFingerprint === undefined ||
                customer.duplicateFingerprint === where.duplicateFingerprint) &&
              (where.id === undefined || customer.id !== (where.id as Record<string, unknown>)?.not),
            ) ?? null;
          },
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const customer = { id: `customer_${++mocks.sequence}`, status: "ACTIVE", version: 1, ...data };
            pendingCustomers.push(customer);
            return customer;
          },
        },
        sale: {
          findFirst: async ({ where }: { where: Record<string, unknown> }) =>
            pendingSales.find((sale) =>
              sale.companyId === where.companyId &&
              sale.duplicateFingerprint === where.duplicateFingerprint,
            ) ?? null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const lineData = data.items as { create: Array<Record<string, unknown>> };
            const sale = {
              id: `sale_${++mocks.sequence}`,
              status: "ACTIVE",
              version: 1,
              sourceType: data.sourceType,
              customer: data.customerId
                ? pendingCustomers.find((customer) => customer.id === data.customerId) ?? null
                : null,
              ...data,
              items: lineData.create.map((item, sortOrder) => ({
                id: `item_${sortOrder}`,
                saleId: "sale",
                sortOrder,
                ...item,
              })),
            };
            pendingSales.push(sale);
            return sale;
          },
        },
      };
      const result = await operation(tx);
      mocks.customers.splice(0, mocks.customers.length, ...pendingCustomers);
      mocks.sales.splice(0, mocks.sales.length, ...pendingSales);
      mocks.events.push(...pendingEvents);
      return result;
    },
  );
  mocks.recordSecurityEvent.mockImplementation(
    async (event: Record<string, unknown>, tx: { $queryRaw?: unknown }) => {
      if (mocks.failAudit) throw new Error("audit failed");
      mocks.events.push(event);
      void tx;
    },
  );
}

describe("M06/M07 protected routes", () => {
  beforeEach(() => {
    mocks.requireCompanyOwner.mockReset().mockResolvedValue({
      userId: "owner_1",
      companyId: "company_authenticated",
      membership: { role: "OWNER", status: "ACTIVE" },
    });
    mocks.transaction.mockReset();
    mocks.recordSecurityEvent.mockReset();
    mocks.moduleEnabled = true;
    mocks.failAudit = false;
    mocks.customers.length = 0;
    mocks.sales.length = 0;
    mocks.events.length = 0;
    mocks.sequence = 0;
    setUpTransaction();
  });

  it("creates a customer for the authenticated tenant", async () => {
    const response = await createCustomer(
      request("/api/v1/clientes", {
        name: "Cliente Angola",
        email: "",
        phone: "923000000",
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.customers).toHaveLength(1);
    expect(mocks.customers[0]).toMatchObject({
      companyId: "company_authenticated",
      name: "Cliente Angola",
    });
  });

  it("calculates the sale total and rejects a forged client total", async () => {
    const response = await createSale(
      request("/api/v1/vendas", {
        companyId: "company_attacker",
        occurredOn: "2026-12-07",
        currencyCode: "AOA",
        customerId: null,
        sourceType: "Registos manuais",
        items: [
          { description: "Produto", quantity: "2", unitPrice: "50.125", discount: "0.25", totalAmount: "1" },
        ],
      }),
    );

    expect(response.status).toBe(400);
    expect(mocks.sales).toHaveLength(0);
  });

  it("creates a sale only with server-calculated totals", async () => {
    const response = await createSale(
      request("/api/v1/vendas", {
        occurredOn: "2026-12-07",
        currencyCode: "AOA",
        customerId: null,
        sourceType: "Registos manuais",
        items: [
          { description: "Produto", quantity: "2", unitPrice: "50.125", discount: "0.25" },
        ],
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.sales).toHaveLength(1);
    expect(body.sale.subtotal).toBe("100.25");
    expect(body.sale.discountTotal).toBe("0.25");
    expect(body.sale.totalAmount).toBe("100");
  });

  it("denies M06/M07 operations when a module is disabled", async () => {
    mocks.moduleEnabled = false;
    const customerResponse = await createCustomer(
      request("/api/v1/clientes", { name: "Cliente" }),
    );
    expect(customerResponse.status).toBe(403);
    expect(mocks.customers).toHaveLength(0);
  });

  it("rolls back customer creation when audit persistence fails", async () => {
    mocks.failAudit = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await createCustomer(
      request("/api/v1/clientes", { name: "Cliente" }),
    );

    expect(response.status).toBe(500);
    expect(mocks.customers).toHaveLength(0);
    consoleError.mockRestore();
  });
});
