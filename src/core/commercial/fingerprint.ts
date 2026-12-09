import { createHash } from "node:crypto";
import type { CustomerInput, CreateSaleInput } from "@/core/commercial/schemas";

function normalized(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase("pt-AO") ?? "";
}

export function customerFingerprint(input: CustomerInput) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        normalized(input.name),
        normalized(input.identificationType),
        normalized(input.identificationNumber),
        normalized(input.email),
        normalized(input.phone),
      ]),
    )
    .digest("hex");
}

export function saleFingerprint(input: CreateSaleInput, totalAmount: string) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.occurredOn,
        input.currencyCode,
        input.customerId ?? null,
        normalized(input.externalReference),
        totalAmount,
        input.items.map((item) => [
          normalized(item.description),
          item.quantity,
          item.unitPrice,
          item.discount ?? "0",
        ]),
      ]),
    )
    .digest("hex");
}
