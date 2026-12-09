import { createHash } from "node:crypto";
import { z } from "zod";
import {
  companyDataSourceTypes,
  companyDataTypes,
  dateOnlySchema,
} from "@/core/company-onboarding";

export const DATA_FIELD_KINDS = ["TEXT", "DATE", "NUMBER", "MONEY"] as const;
export const DATA_VALIDATION_STATUSES = [
  "PENDING",
  "VALID",
  "WARNING",
  "INVALID",
] as const;

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_STAGED_JSON_BYTES = 20 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5_000;
export const MAX_IMPORT_COLUMNS = 50;
export const MAX_FIELD_VALUE_LENGTH = 10_000;

export const importMappingSchema = z
  .object({
    sourceIndex: z.number().int().min(0).max(MAX_IMPORT_COLUMNS - 1),
    fieldName: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine(
        (value) =>
          !["__proto__", "constructor", "prototype"].includes(
            value.toLowerCase(),
          ),
        "O nome do campo não é permitido.",
      ),
    kind: z.enum(DATA_FIELD_KINDS),
    required: z.boolean(),
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/)
      .optional(),
  })
  .superRefine((mapping, context) => {
    if (mapping.kind === "MONEY" && !mapping.currencyCode) {
      context.addIssue({
        code: "custom",
        path: ["currencyCode"],
        message: "Indique a moeda deste campo monetário.",
      });
    }
  });

export const importMappingsSchema = z
  .array(importMappingSchema)
  .min(1)
  .max(MAX_IMPORT_COLUMNS)
  .superRefine((mappings, context) => {
    const sourceIndexes = new Set<number>();
    const fieldNames = new Set<string>();

    mappings.forEach((mapping, index) => {
      if (sourceIndexes.has(mapping.sourceIndex)) {
        context.addIssue({
          code: "custom",
          path: [index, "sourceIndex"],
          message: "Cada coluna de origem só pode ser mapeada uma vez.",
        });
      }
      sourceIndexes.add(mapping.sourceIndex);

      const normalizedName = mapping.fieldName.toLocaleLowerCase();
      if (fieldNames.has(normalizedName)) {
        context.addIssue({
          code: "custom",
          path: [index, "fieldName"],
          message: "Os campos de destino devem ter nomes distintos.",
        });
      }
      fieldNames.add(normalizedName);
    });
  });

const optionalDate = z
  .preprocess(
    (value) => (value === "" ? null : value),
    dateOnlySchema.nullable().optional(),
  );

export const importPeriodSchema = z
  .object({
    periodStart: optionalDate,
    periodEnd: optionalDate,
  })
  .superRefine(({ periodStart, periodEnd }, context) => {
    if (periodStart && periodEnd && periodStart > periodEnd) {
      context.addIssue({
        code: "custom",
        path: ["periodEnd"],
        message: "O fim do período não pode anteceder o início.",
      });
    }
  });

export const createManualBatchSchema = z
  .object({
    dataType: z.enum(companyDataTypes),
    ...importPeriodSchema.shape,
    fields: z
      .array(
        z.object({
          fieldName: importMappingSchema.shape.fieldName,
          kind: z.enum(DATA_FIELD_KINDS),
          required: z.boolean(),
          currencyCode: importMappingSchema.shape.currencyCode,
          value: z.string().max(MAX_FIELD_VALUE_LENGTH),
        }),
      )
      .min(1)
      .max(MAX_IMPORT_COLUMNS),
  })
  .superRefine((value, context) => {
    const fieldNames = value.fields.map((field) =>
      field.fieldName.toLocaleLowerCase(),
    );
    if (new Set(fieldNames).size !== fieldNames.length) {
      context.addIssue({
        code: "custom",
        path: ["fields"],
        message: "Os campos devem ter nomes distintos.",
      });
    }
    value.fields.forEach((field, index) => {
      if (field.kind === "MONEY" && !field.currencyCode) {
        context.addIssue({
          code: "custom",
          path: ["fields", index, "currencyCode"],
          message: "Indique a moeda deste campo monetário.",
        });
      }
    });
  });

export const updateImportBatchSchema = z.object({
  version: z.number().int().min(1),
  reason: z.string().trim().min(3).max(500),
  fieldMappings: importMappingsSchema,
  stagedRows: z
    .array(
      z
        .array(z.string().max(MAX_FIELD_VALUE_LENGTH))
        .max(MAX_IMPORT_COLUMNS),
    )
    .min(1)
    .max(MAX_IMPORT_ROWS),
}).superRefine((value, context) => {
  if (
    new TextEncoder().encode(JSON.stringify(value.stagedRows)).byteLength >
    MAX_STAGED_JSON_BYTES
  ) {
    context.addIssue({
      code: "custom",
      path: ["stagedRows"],
      message: "O conteúdo revisto excede o limite de importação.",
    });
  }
});

export const confirmImportSchema = z.object({
  version: z.number().int().min(1),
  acknowledgeWarnings: z.boolean().default(false),
});

export const correctDataRecordSchema = z.object({
  version: z.number().int().min(1),
  reason: z.string().trim().min(3).max(500),
  payload: z.record(
    z.string().max(100),
    z.string().max(MAX_FIELD_VALUE_LENGTH).nullable(),
  ),
});

export type ImportMapping = z.infer<typeof importMappingSchema>;
export type DataValidationStatus =
  (typeof DATA_VALIDATION_STATUSES)[number];
export type DataValidationIssue = {
  code: string;
  severity: "ERROR" | "WARNING";
  message: string;
  fieldName?: string;
};
export type ValidatedDataRow = {
  rowNumber: number;
  status: Exclude<DataValidationStatus, "PENDING">;
  issues: DataValidationIssue[];
  payload: Record<string, string | null>;
  fingerprint: string;
};

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function normalizedDecimal(value: string) {
  const [whole, fraction = ""] = value.split(".");
  const digits = whole.replace(/^-/, "").replace(/^0+(?=\d)/, "");
  const sign = whole.startsWith("-") && digits !== "0" ? "-" : "";
  const normalizedFraction = fraction.replace(/0+$/, "");
  return `${sign}${digits}.${normalizedFraction || "0"}`;
}

function isDecimal(value: string) {
  return value.length <= 100 && /^-?\d+(?:\.\d+)?$/.test(value);
}

export function createDataFingerprint(
  dataType: string,
  periodStart: string | null,
  periodEnd: string | null,
  payload: Record<string, string | null>,
  fieldDefinitions: Record<
    string,
    { kind: string; currencyCode: string | null }
  > = {},
) {
  const stablePayload = Object.fromEntries(
    Object.keys(payload)
      .sort()
      .map((key) => [key, payload[key]]),
  );
  const stableDefinitions = Object.fromEntries(
    Object.keys(fieldDefinitions)
      .sort()
      .map((key) => [key, fieldDefinitions[key]]),
  );
  const canonical = JSON.stringify({
    dataType,
    periodStart,
    periodEnd,
    payload: stablePayload,
    fieldDefinitions: stableDefinitions,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function validateDataRows({
  dataType,
  periodStart,
  periodEnd,
  headers,
  rows,
  rowNumbers,
  mappings,
  currencies,
}: {
  dataType: string;
  periodStart: string | null;
  periodEnd: string | null;
  headers: string[];
  rows: string[][];
  rowNumbers: number[];
  mappings: ImportMapping[];
  currencies: string[];
}): ValidatedDataRow[] {
  const mappedColumns = new Set(mappings.map((mapping) => mapping.sourceIndex));
  const fieldDefinitions = Object.fromEntries(
    mappings.map((mapping) => [
      mapping.fieldName,
      {
        kind: mapping.kind,
        currencyCode: mapping.currencyCode ?? null,
      },
    ]),
  );

  return rows.map((row, rowIndex) => {
    const issues: DataValidationIssue[] = [];
    const payload: Record<string, string | null> = {};

    mappings.forEach((mapping) => {
      const header = headers[mapping.sourceIndex];
      if (header === undefined) {
        issues.push({
          code: "SOURCE_COLUMN_MISSING",
          severity: "ERROR",
          message: "A coluna mapeada já não existe no ficheiro.",
          fieldName: mapping.fieldName,
        });
        payload[mapping.fieldName] = null;
        return;
      }

      const rawValue = row[mapping.sourceIndex]?.trim() ?? "";
      if (!rawValue) {
        payload[mapping.fieldName] = null;
        if (mapping.required) {
          issues.push({
            code: "REQUIRED_VALUE_MISSING",
            severity: "ERROR",
            message: `O campo obrigatório “${mapping.fieldName}” está vazio.`,
            fieldName: mapping.fieldName,
          });
        }
        return;
      }

      if (mapping.kind === "TEXT") {
        payload[mapping.fieldName] = rawValue;
        return;
      }

      if (mapping.kind === "DATE") {
        if (!isIsoDate(rawValue)) {
          issues.push({
            code: "INVALID_DATE",
            severity: "ERROR",
            message: "Use uma data ISO válida no formato AAAA-MM-DD.",
            fieldName: mapping.fieldName,
          });
          payload[mapping.fieldName] = rawValue;
          return;
        }
        payload[mapping.fieldName] = rawValue;
        return;
      }

      if (!isDecimal(rawValue)) {
        issues.push({
          code: "INVALID_NUMBER",
          severity: "ERROR",
          message:
            "Use um número decimal sem separador de milhares; o valor zero é válido.",
          fieldName: mapping.fieldName,
        });
        payload[mapping.fieldName] = rawValue;
        return;
      }

      if (
        mapping.kind === "MONEY" &&
        (!mapping.currencyCode || !currencies.includes(mapping.currencyCode))
      ) {
        issues.push({
          code: "UNCONFIGURED_CURRENCY",
          severity: "ERROR",
          message:
            "A moeda do campo não está configurada nas definições financeiras da empresa.",
          fieldName: mapping.fieldName,
        });
      }
      payload[mapping.fieldName] = normalizedDecimal(rawValue);
    });

    headers.forEach((header, columnIndex) => {
      if (!mappedColumns.has(columnIndex) && row[columnIndex]?.trim()) {
        issues.push({
          code: "UNMAPPED_COLUMN",
          severity: "WARNING",
          message: `A coluna “${header || `Coluna ${columnIndex + 1}`}” não está mapeada.`,
        });
      }
    });

    if (!Object.values(payload).some((value) => value !== null)) {
      issues.push({
        code: "NO_MAPPED_DATA",
        severity: "ERROR",
        message: "O registo não contém valores nos campos mapeados.",
      });
    }

    const status: Exclude<DataValidationStatus, "PENDING"> = issues.some(
      (issue) => issue.severity === "ERROR",
    )
      ? "INVALID"
      : issues.length > 0
        ? "WARNING"
        : "VALID";

    return {
      rowNumber: rowNumbers[rowIndex] ?? rowIndex + 1,
      status,
      issues,
      payload,
      fingerprint: createDataFingerprint(
        dataType,
        periodStart,
        periodEnd,
        payload,
        fieldDefinitions,
      ),
    };
  });
}

export function withDuplicateWarnings(
  rows: ValidatedDataRow[],
  existingFingerprints: ReadonlySet<string>,
): ValidatedDataRow[] {
  const seen = new Set(existingFingerprints);

  return rows.map<ValidatedDataRow>((row) => {
    if (seen.has(row.fingerprint)) {
      const issues = [
        ...row.issues,
        {
          code: "EXACT_DUPLICATE",
          severity: "WARNING" as const,
          message:
            "Existe um registo com conteúdo, tipo e período exactamente iguais. Confirme se pretende manter ambos.",
        },
      ];
      return {
        ...row,
        status: row.status === "INVALID" ? "INVALID" : "WARNING",
        issues,
      };
    }

    seen.add(row.fingerprint);
    return row;
  });
}

export function summarizeValidation(rows: ValidatedDataRow[]) {
  const validCount = rows.filter((row) => row.status === "VALID").length;
  const warningCount = rows.filter((row) => row.status === "WARNING").length;
  const invalidCount = rows.filter((row) => row.status === "INVALID").length;

  return {
    rowCount: rows.length,
    validCount,
    warningCount,
    invalidCount,
    status: invalidCount === 0 ? "READY" as const : "DRAFT" as const,
  };
}

export function isAllowedDataType(value: string) {
  return (companyDataTypes as readonly string[]).includes(value);
}

export function isAllowedSourceType(value: string) {
  return (companyDataSourceTypes as readonly string[]).includes(value);
}
