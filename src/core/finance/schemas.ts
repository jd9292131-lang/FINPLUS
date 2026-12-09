import { z } from "zod";
import { companyDataSourceTypes } from "@/core/company-onboarding";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Utilize uma data válida.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Utilize uma data válida.");

const currencyCode = z.string().regex(/^[A-Z]{3}$/, "Indique uma moeda ISO de três letras.");
const signedAmount = z
  .string()
  .regex(/^-?\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor com até 16 dígitos e 8 casas decimais.");
const nonNegativeAmount = z
  .string()
  .regex(/^\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor não negativo com até 8 casas decimais.");
const reason = z.string().trim().min(3).max(500);
const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null).optional();

export const financialEntryTypes = ["REVENUE", "COST", "EXPENSE"] as const;
export const treasuryAccountTypes = ["CASH", "BANK"] as const;
export const treasuryDirections = ["INFLOW", "OUTFLOW"] as const;
export const dataSourceTypes = companyDataSourceTypes;
const dataSource = z.enum(dataSourceTypes);

const financialEntryFields = {
  entryType: z.enum(financialEntryTypes),
  description: z.string().trim().min(1).max(200),
  amount: signedAmount,
  currencyCode,
  occurredOn: dateOnly,
  classification: optionalText(100),
  counterpartyLabel: optionalText(120),
  externalReference: optionalText(120),
};

export const createFinancialEntrySchema = z.object({
  ...financialEntryFields,
  sourceType: dataSource.default("Registos manuais"),
});
export const updateFinancialEntrySchema = z
  .object({
    ...financialEntryFields,
    sourceType: dataSource,
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export const voidEntrySchema = z
  .object({ version: z.number().int().positive(), reason })
  .strict();

export const createTreasuryAccountSchema = z
  .object({
    accountType: z.enum(treasuryAccountTypes),
    name: z.string().trim().min(1).max(100),
    institutionName: optionalText(120),
    currencyCode,
  })
  .strict();

export const updateTreasuryAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    institutionName: optionalText(120),
    isActive: z.boolean(),
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export const createTreasuryMovementSchema = z
  .object({
    accountId: z.string().min(1).max(100),
    direction: z.enum(treasuryDirections),
    description: z.string().trim().min(1).max(200),
    amount: nonNegativeAmount,
    currencyCode,
    occurredOn: dateOnly,
    sourceType: dataSource.default("Registos manuais"),
    externalReference: optionalText(120),
  })
  .strict();

export const updateTreasuryMovementSchema = z
  .object({
    direction: z.enum(treasuryDirections),
    description: z.string().trim().min(1).max(200),
    amount: nonNegativeAmount,
    currencyCode,
    occurredOn: dateOnly,
    sourceType: dataSource,
    externalReference: optionalText(120),
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export type CreateFinancialEntry = z.infer<typeof createFinancialEntrySchema>;
export type UpdateFinancialEntry = z.infer<typeof updateFinancialEntrySchema>;
export type CreateTreasuryAccount = z.infer<typeof createTreasuryAccountSchema>;
export type UpdateTreasuryAccount = z.infer<typeof updateTreasuryAccountSchema>;
export type CreateTreasuryMovement = z.infer<typeof createTreasuryMovementSchema>;
export type UpdateTreasuryMovement = z.infer<typeof updateTreasuryMovementSchema>;
