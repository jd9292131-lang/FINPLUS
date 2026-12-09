import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  confirmImportSchema,
  importMappingsSchema,
  summarizeValidation,
  validateDataRows,
  withDuplicateWarnings,
} from "@/core/data-intake";
import { DataIntakeRequestError, readDataIntakeJson } from "@/core/data-intake/request";
import { withDataIntakeTransactionLock } from "@/core/data-intake/transaction";
import { prisma } from "@/lib/prisma";

function isStringRows(value: unknown): value is string[][] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) =>
        Array.isArray(row) &&
        row.length <= 50 &&
        row.every((cell) => typeof cell === "string"),
    )
  );
}

function serializeMappings(
  mappings: ReturnType<typeof importMappingsSchema.parse>,
) {
  return mappings.map((mapping) => ({
    sourceIndex: mapping.sourceIndex,
    fieldName: mapping.fieldName,
    kind: mapping.kind,
    required: mapping.required,
    ...(mapping.currencyCode ? { currencyCode: mapping.currencyCode } : {}),
  }));
}

export async function POST(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { batchId } = await context.params;
    const body = await readDataIntakeJson(request);
    const input = confirmImportSchema.safeParse(body);
    if (!input.success) {
      return Response.json(
        {
          error: "Os dados de confirmação são inválidos.",
          details: input.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction((tx) =>
      withDataIntakeTransactionLock(tx, async () => {
        const batch = await tx.dataImportBatch.findFirst({
          where: { id: batchId, companyId: tenant.companyId },
        });
        if (!batch) return { kind: "not_found" as const };
        if (batch.status === "IMPORTED") {
          return { kind: "already_imported" as const };
        }
        if (batch.version !== input.data.version) {
          return { kind: "stale" as const };
        }
        if (batch.status !== "READY" || batch.invalidCount > 0) {
          return { kind: "not_ready" as const };
        }

        const sourceRows = batch.stagedRows;
        if (!isStringRows(sourceRows) || sourceRows.length === 0) {
          return { kind: "invalid_staging" as const };
        }
        const parsedMappings = importMappingsSchema.safeParse(batch.fieldMappings);
        if (!parsedMappings.success) {
          return { kind: "invalid_staging" as const };
        }
        const headers = Array.isArray(batch.headers)
          ? batch.headers.filter((header): header is string => typeof header === "string")
          : [];
        const sourceRowNumbers = Array.isArray(batch.sourceRowNumbers)
          ? batch.sourceRowNumbers.filter(
              (rowNumber): rowNumber is number => typeof rowNumber === "number",
            )
          : [];
        const rowNumbers = sourceRows.map(
          (_, index) => sourceRowNumbers[index] ?? index + 1,
        );
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        const validatedRows = validateDataRows({
          dataType: batch.dataType,
          periodStart: batch.periodStart?.toISOString().slice(0, 10) ?? null,
          periodEnd: batch.periodEnd?.toISOString().slice(0, 10) ?? null,
          headers,
          rows: sourceRows,
          rowNumbers,
          mappings: parsedMappings.data,
          currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
        });
        const existing = await tx.companyDataRecord.findMany({
          where: {
            companyId: tenant.companyId,
            dataType: batch.dataType,
            duplicateFingerprint: {
              in: validatedRows.map((row) => row.fingerprint),
            },
          },
          select: { duplicateFingerprint: true },
        });
        const rows = withDuplicateWarnings(
          validatedRows,
          new Set(existing.map((record) => record.duplicateFingerprint)),
        );
        const summary = summarizeValidation(rows);
        if (summary.invalidCount > 0) {
          return { kind: "not_ready" as const };
        }
        if (summary.warningCount > 0 && !input.data.acknowledgeWarnings) {
          return {
            kind: "warnings" as const,
            warningCount: summary.warningCount,
          };
        }

        const mappings = serializeMappings(parsedMappings.data);
        const records = await tx.companyDataRecord.createManyAndReturn({
          data: rows.map((row, index) => ({
            companyId: tenant.companyId,
            batchId: batch.id,
            createdById: tenant.userId,
            dataType: batch.dataType,
            sourceType: batch.sourceType,
            periodStart: batch.periodStart,
            periodEnd: batch.periodEnd,
            sourceRow: row.rowNumber,
            payload: row.payload,
            sourceData: {
              fileName: batch.originalFileName,
              fileFormat: batch.fileFormat,
              fileSha256: batch.fileSha256,
              sheetName: batch.sheetName,
              sourceType: batch.sourceType,
              originalRow: Array.isArray(batch.sourceRows)
                ? (batch.sourceRows[index] ?? null)
                : null,
              importedRow: sourceRows[index],
              headers,
            },
            fieldMappings: mappings,
            validationStatus: row.status,
            validationIssues: row.issues,
            duplicateFingerprint: row.fingerprint,
          })),
          select: { id: true, sourceRow: true, validationStatus: true },
        });
        const updatedBatch = await tx.dataImportBatch.update({
          where: { id: batch.id },
          data: {
            status: "IMPORTED",
            confirmedAt: new Date(),
            validationReport: { rows, ...summary },
            rowCount: summary.rowCount,
            validCount: summary.validCount,
            warningCount: summary.warningCount,
            invalidCount: summary.invalidCount,
            version: { increment: 1 },
          },
          select: { id: true, status: true, confirmedAt: true, version: true },
        });
        await recordSecurityEvent(
          {
            eventType: "DATA_IMPORT_CONFIRMED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "IMPORT_CONFIRMED",
              batchId: batch.id,
              dataType: batch.dataType,
              rowCount: summary.rowCount,
              warningCount: summary.warningCount,
              acknowledgedWarnings: input.data.acknowledgeWarnings,
            },
          },
          tx,
        );
        return {
          kind: "imported" as const,
          batch: updatedBatch,
          records,
        };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Importação não encontrada." }, { status: 404 });
    }
    if (result.kind === "already_imported") {
      return Response.json(
        { error: "Esta importação já foi confirmada." },
        { status: 409 },
      );
    }
    if (result.kind === "stale") {
      return Response.json(
        { error: "A importação foi alterada. Actualize a página antes de confirmar." },
        { status: 409 },
      );
    }
    if (result.kind === "not_ready") {
      return Response.json(
        { error: "Corrija os registos inválidos antes de confirmar a importação." },
        { status: 409 },
      );
    }
    if (result.kind === "invalid_staging") {
      return Response.json(
        { error: "Os dados preparados não podem ser validados com segurança." },
        { status: 409 },
      );
    }
    if (result.kind === "warnings") {
      return Response.json(
        {
          error: "Confirme expressamente que reviu os avisos antes de importar.",
          warningCount: result.warningCount,
        },
        { status: 409 },
      );
    }
    return Response.json(result, { status: 201 });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    if (error instanceof DataIntakeRequestError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("[FINPLUS DATA IMPORT CONFIRMATION]", error);
    return Response.json(
      { error: "Não foi possível confirmar a importação." },
      { status: 500 },
    );
  }
}
