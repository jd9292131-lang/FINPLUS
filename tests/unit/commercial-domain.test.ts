import { describe, expect, it } from "vitest";
import { calculateSaleLines, CommercialCalculationError } from "@/core/commercial/calculation";
import { createSaleSchema, customerSchema } from "@/core/commercial/schemas";
import { customerFingerprint, saleFingerprint } from "@/core/commercial/fingerprint";

describe("M06/M07 domain", () => {
  it("calculates sale totals with Decimal precision and server-side discount", () => {
    const calculation = calculateSaleLines([
      { description: "Produto A", quantity: "2.5", unitPrice: "100.125", discount: "10.00000001" },
      { description: "Produto B", quantity: "1", unitPrice: "0", discount: "0" },
    ]);

    expect(calculation.subtotal.toString()).toBe("250.3125");
    expect(calculation.discountTotal.toString()).toBe("10.00000001");
    expect(calculation.totalAmount.toString()).toBe("240.31249999");
  });

  it("rejects a discount greater than the line gross value", () => {
    expect(() =>
      calculateSaleLines([
        { description: "Linha", quantity: "1", unitPrice: "10", discount: "10.00000001" },
      ]),
    ).toThrow(CommercialCalculationError);
  });

  it("normalizes exact customer duplicates without inventing official categories", () => {
    const customer = {
      name: " Cliente Teste ",
      identificationType: null,
      identificationNumber: " A-123 ",
      email: "cliente@exemplo.ao",
      phone: null,
      address: null,
      classification: null,
    };
    expect(customerFingerprint(customer)).toBe(
      customerFingerprint({ ...customer, name: "cliente teste", identificationNumber: "a-123" }),
    );
  });

  it("validates customer and sale payloads without accepting client totals", () => {
    expect(customerSchema.safeParse({ name: "Cliente", email: "", phone: "" }).success).toBe(true);
    expect(
      createSaleSchema.safeParse({
        occurredOn: "2026-12-07",
        currencyCode: "AOA",
        customerId: null,
        sourceType: "Registos manuais",
        items: [
          { description: "Produto", quantity: "1", unitPrice: "100.00", discount: "0", totalAmount: "999" },
        ],
      }).success,
    ).toBe(false);
  });

  it("creates stable sale fingerprints while keeping each sale independent", () => {
    const input = {
      occurredOn: "2026-12-07",
      currencyCode: "AOA",
      customerId: null,
      description: null,
      externalReference: null,
      sourceType: "Registos manuais" as const,
      items: [{ description: "Produto", quantity: "1", unitPrice: "100", discount: "0" }],
    };
    expect(saleFingerprint(input, "100.0")).toBe(saleFingerprint(input, "100.0"));
  });
});
