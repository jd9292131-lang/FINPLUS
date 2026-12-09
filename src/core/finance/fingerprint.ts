import { createHash } from "node:crypto";
import type {
  CreateFinancialEntry,
  CreateTreasuryMovement,
} from "@/core/finance/schemas";

function normalized(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase("pt-AO") ?? "";
}

function normalizedAmount(value: string) {
  const negative = value.startsWith("-");
  const [whole = "0", fraction = ""] = (negative ? value.slice(1) : value).split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "");
  const normalizedFraction = fraction.replace(/0+$/, "");
  const isZero = /^0+$/.test(normalizedWhole) && normalizedFraction.length === 0;
  return `${negative && !isZero ? "-" : ""}${normalizedWhole}${
    normalizedFraction ? `.${normalizedFraction}` : ""
  }`;
}

function fingerprint(values: unknown[]) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

export function financialEntryFingerprint(input: CreateFinancialEntry) {
  return fingerprint([
    input.entryType,
    input.occurredOn,
    normalizedAmount(input.amount),
    input.currencyCode,
    normalized(input.description),
    input.sourceType,
    normalized(input.classification),
    normalized(input.counterpartyLabel),
    normalized(input.externalReference),
  ]);
}

export function treasuryMovementFingerprint(input: CreateTreasuryMovement) {
  return fingerprint([
    input.accountId,
    input.direction,
    input.occurredOn,
    normalizedAmount(input.amount),
    input.currencyCode,
    normalized(input.description),
    input.sourceType,
    normalized(input.externalReference),
  ]);
}
