import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.union([
  z.string().trim().max(max).transform((value) => value || null),
  z.null(),
]).optional();
const reason = z.string().trim().min(3).max(500);
const version = z.number().int().positive();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

export const departmentSchema = z.object({
  name: text(200),
  description: optionalText(500),
}).strict();
export const updateDepartmentSchema = departmentSchema.extend({ version, reason }).strict();
export const departmentStatusSchema = z.object({ version, reason }).strict();

export const jobPositionSchema = z.object({
  name: text(200),
  description: optionalText(500),
}).strict();
export const updateJobPositionSchema = jobPositionSchema.extend({ version, reason }).strict();
export const jobPositionStatusSchema = z.object({ version, reason }).strict();

export const employeeSchema = z.object({
  name: text(200),
  email: z.union([z.string().trim().email().max(254), z.literal("").transform(() => null), z.null()]).optional(),
  phone: optionalText(50),
  departmentId: z.string().trim().min(1).max(100).nullable().optional(),
  jobPositionId: z.string().trim().min(1).max(100).nullable().optional(),
}).strict();
export const updateEmployeeSchema = employeeSchema.extend({ version, reason }).strict();
export const employeeStatusSchema = z.object({ version, reason }).strict();

export const remunerationSchema = z.object({
  amount: z.string().regex(/^\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor decimal válido."),
  currencyCode: z.string().regex(/^[A-Z]{3}$/, "Indique uma moeda ISO de três letras."),
  effectiveDate: dateOnly,
  notes: optionalText(500),
}).strict().refine((value) => value.amount !== "0" && value.amount !== "0.0", {
  message: "O valor remuneratório deve ser superior a zero.",
});
