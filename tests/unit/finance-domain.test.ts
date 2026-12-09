import { describe, expect, it } from "vitest";
import {
  createFinancialEntrySchema,
  createTreasuryMovementSchema,
} from "@/core/finance/schemas";
import {
  financialEntryFingerprint,
  treasuryMovementFingerprint,
} from "@/core/finance/fingerprint";

describe("financial data validation", () => {
  it("preserves exact signed decimal strings including negative and zero values", () => {
    expect(
      createFinancialEntrySchema.safeParse({
        entryType: "REVENUE",
        description: "Ajustamento",
        amount: "-1234567890123456.12345678",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }).success,
    ).toBe(true);
    expect(
      createFinancialEntrySchema.safeParse({
        entryType: "COST",
        description: "Valor nulo registado",
        amount: "0",
        currencyCode: "AOA",
        occurredOn: "2026-12-07",
      }).success,
    ).toBe(true);
  });

  it("rejects values beyond Decimal precision and invalid calendar dates", () => {
    const base = {
      entryType: "EXPENSE",
      description: "Despesa",
      currencyCode: "AOA",
      occurredOn: "2026-02-30",
    };
    expect(
      createFinancialEntrySchema.safeParse({
        ...base,
        amount: "12345678901234567.123456789",
      }).success,
    ).toBe(false);
    expect(
      createFinancialEntrySchema.safeParse({ ...base, amount: "1.00" }).success,
    ).toBe(false);
  });

  it("requires non-negative treasury amounts and distinguishes direction", () => {
    const movement = {
      accountId: "cash_1",
      direction: "OUTFLOW",
      description: "Pagamento",
      amount: "0",
      currencyCode: "AOA",
      occurredOn: "2026-12-07",
    };
    expect(createTreasuryMovementSchema.safeParse(movement).success).toBe(true);
    expect(
      createTreasuryMovementSchema.safeParse({ ...movement, amount: "-1" }).success,
    ).toBe(false);
  });

  it("normalizes exact duplicate signatures without converting money to floating point", () => {
    const entry = {
      entryType: "REVENUE" as const,
      description: "Venda",
      amount: "00012.3400",
      currencyCode: "AOA",
      occurredOn: "2026-12-07",
      sourceType: "Registos manuais" as const,
      classification: null,
      counterpartyLabel: null,
      externalReference: null,
    };
    expect(financialEntryFingerprint(entry)).toBe(
      financialEntryFingerprint({ ...entry, amount: "12.34" }),
    );

    const movement = {
      accountId: "cash_1",
      direction: "INFLOW" as const,
      description: "Recebimento",
      amount: "0.00",
      currencyCode: "AOA",
      occurredOn: "2026-12-07",
      sourceType: "Registos manuais" as const,
      externalReference: null,
    };
    expect(treasuryMovementFingerprint(movement)).toBe(
      treasuryMovementFingerprint({ ...movement, amount: "0" }),
    );
  });
});
