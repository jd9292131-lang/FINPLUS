import { z } from "zod";

export const dataSourceTypes = [
  "Excel",
  "Software de gestão",
  "Software contabilístico",
  "Registos manuais",
  "Sistema próprio",
  "Sem sistema estruturado",
  "Outro",
] as const;

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Utilize uma data válida.");
const decimalText = z
  .string()
  .regex(/^\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor numérico válido com até 8 casas decimais.");
const currencyCode = z.string().regex(/^[A-Z]{3}$/, "Indique uma moeda ISO de três letras.");
const reason = z.string().trim().min(3).max(500);
const optionalText = (max: number) =>
  z.string().trim().max(max).transform((value) => value || null).optional();

export const customerSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    identificationType: optionalText(50),
    identificationNumber: optionalText(100),
    email: z.union([
      z.string().trim().email("Indique um email válido").max(254),
      z.literal("").transform(() => null),
      z.null(),
    ]).optional(),
    phone: optionalText(50),
    address: optionalText(300),
    classification: optionalText(100),
  })
  .strict();

export const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    identificationType: optionalText(50),
    identificationNumber: optionalText(100),
    email: z.union([
      z.string().trim().email("Indique um email válido").max(254),
      z.literal("").transform(() => null),
      z.null(),
    ]).optional(),
    phone: optionalText(50),
    address: optionalText(300),
    classification: optionalText(100),
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export const customerStatusSchema = z
  .object({ version: z.number().int().positive(), reason })
  .strict();

export const saleItemSchema = z
  .object({
    productId: z.string().trim().min(1).max(100).nullable().optional(),
    description: z.string().trim().min(1).max(200),
    quantity: z
      .string()
      .regex(/^(?:\d{1,16})(?:\.\d{1,8})?$/, "A quantidade deve ser positiva."),
    unitPrice: decimalText,
    discount: decimalText.optional().default("0"),
  })
  .strict()
  .refine((item) => item.quantity !== "0" && item.quantity !== "0.0", {
    message: "A quantidade deve ser superior a zero.",
  });

export const createSaleSchema = z
  .object({
    occurredOn: dateOnly,
    currencyCode,
    customerId: z.string().trim().min(1).max(100).nullable().optional(),
    description: optionalText(300),
    externalReference: optionalText(120),
    sourceType: z.enum(dataSourceTypes).default("Registos manuais"),
    items: z.array(saleItemSchema).min(1).max(100),
  })
  .strict();

export const updateSaleSchema = z
  .object({
    occurredOn: dateOnly,
    currencyCode,
    customerId: z.string().trim().min(1).max(100).nullable().optional(),
    description: optionalText(300),
    externalReference: optionalText(120),
    sourceType: z.enum(dataSourceTypes),
    items: z.array(saleItemSchema).min(1).max(100),
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export const voidSaleSchema = z
  .object({ version: z.number().int().positive(), reason })
  .strict();

const optionalNullableText = (max: number) =>
  z.union([
    z.string().trim().max(max).transform((value) => value || null),
    z.null(),
  ]).optional();

export const productSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    sku: optionalNullableText(100),
    description: optionalNullableText(500),
    unitCost: decimalText,
    unitPrice: decimalText,
  })
  .strict();

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    sku: optionalNullableText(100),
    description: optionalNullableText(500),
    unitCost: decimalText,
    unitPrice: decimalText,
    version: z.number().int().positive(),
    reason,
  })
  .strict();

export const productStatusSchema = z
  .object({ version: z.number().int().positive(), reason })
  .strict();

export const stockMovementSchema = z
  .object({
    occurredOn: dateOnly,
    type: z.enum(["ENTRY", "EXIT"]),
    quantity: z.string().regex(/^(?:\d{1,16})(?:\.\d{1,8})?$/, "A quantidade deve ser superior a zero."),
    reason: reason,
  })
  .strict()
  .refine((movement) => movement.quantity !== "0" && movement.quantity !== "0.0", {
    message: "A quantidade deve ser superior a zero.",
  });

export type CustomerInput = z.infer<typeof customerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type UpdateSaleInput = z.infer<typeof updateSaleSchema>;
