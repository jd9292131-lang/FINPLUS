import { z } from "zod";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

const periodSchema = z
  .object({
    start: dateOnly.optional(),
    end: dateOnly.optional(),
  })
  .refine(
    ({ start, end }) =>
      (start === undefined && end === undefined) ||
      (start !== undefined && end !== undefined && start <= end),
  );

export async function readFinanceJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

export function parseFinancePeriod(searchParams: URLSearchParams) {
  return periodSchema.safeParse({
    start: searchParams.get("start") ?? undefined,
    end: searchParams.get("end") ?? undefined,
  });
}

export function dateFromISO(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function dateToISO(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function isCurrencyEnabled(
  code: string,
  settings: { primaryCurrency: string; secondaryCurrencies: string[] },
) {
  return [settings.primaryCurrency, ...settings.secondaryCurrencies].includes(code);
}

export function periodWhere(
  start: string | undefined,
  end: string | undefined,
  fiscalYearStart: Date | null,
  fiscalYearEnd: Date | null,
) {
  const effectiveStart =
    start ?? (fiscalYearStart ? dateToISO(fiscalYearStart) : undefined);
  const effectiveEnd = end ?? (fiscalYearEnd ? dateToISO(fiscalYearEnd) : undefined);

  if (!effectiveStart || !effectiveEnd) return undefined;
  return {
    gte: dateFromISO(effectiveStart),
    lte: dateFromISO(effectiveEnd),
  };
}
