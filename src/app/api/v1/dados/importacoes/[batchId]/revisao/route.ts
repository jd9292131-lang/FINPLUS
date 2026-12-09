import { Prisma } from "@/generated/prisma/client";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  updateImportBatchSchema,
  summarizeValidation,
  validateDataRows,
  withDuplicateWarnings,
} from "@/core/data-intake";
import { DataIntakeRequestError, readDataIntakeJson } from "@/core/data-intake/request";
import { withDataIntakeTransactionLock } from "@/core/data-intake/transaction";
import type { ImportMapping } from "@/core/data-intake";
import { prisma } from "@/lib/prisma";

function serializeMappings(mappings: ImportMapping[]) {
  return mappings.map((mapping) => ({
    sourceIndex: mapping.sourceIndex,
    fieldName: mapping.fieldName,
    kind: mapping.kind,
    required: mapping.required,
    ...(mapping.currencyCode ? { currencyCode: mapping.currencyCode } : {}),
  }));
}

function toJsonInput(value: Prisma.JsonValue) {
  return value === null ? Prisma.JsonNull : value;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { batchId } = await context.params;
    const body = await readDataIntakeJson(request);
    const input = updateImportBatchSchema.safeParse(body);
    if (!input.success) {
      return Response.json(
        {
          error: "Os dados de revisão são inválidos.",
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
          return { kind: "confirmed" as const };
        }
        if (batch.version !== input.data.version) {
          return { kind: "stale" as const };
        }

        const sourceRows = input.data.stagedRows;
        const sourceRowCount = Array.isArray(batch.sourceRows)
          ? batch.sourceRows.length
          : 0;
        if (sourceRows.length !== sourceRowCount) {
          return { kind: "invalid_rows" as const };
        }
        const headers = Array.isArray(batch.headers)
          ? batch.headers.filter((header): header is string => typeof header === "string")
          : [];
        const sourceRowNumbers = Array.isArray(batch.sourceRowNumbers)
          ? batch.sourceRowNumbers.filter(
              (rowNumber): rowNumber is number => typeof rowNumber === "number",
            )
          : [];
        const mappings = input.data.fieldMappings;
        const serializedMappings = serializeMappings(mappings);
        const changed =
          JSON.stringify(batch.stagedRows) !== JSON.stringify(sourceRows) ||
          JSON.stringify(batch.fieldMappings) !== JSON.stringify(serializedMappings);
        if (!changed) {
          return {
            kind: "unchanged" as const,
            batch: {
              id: batch.id,
              status: batch.status,
              version: batch.version,
              rowCount: batch.rowCount,
              validCount: batch.validCount,
              warningCount: batch.warningCount,
              invalidCount: batch.invalidCount,
              headers: batch.headers,
              stagedRows: batch.stagedRows,
              fieldMappings: batch.fieldMappings,
              validationReport: batch.validationReport,
            },
          };
        }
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
          rowNumbers: sourceRows.map(
            (_, index) => sourceRowNumbers[index] ?? index + 1,
          ),
          mappings,
          currencies: [
            settings.primaryCurrency,
            ...settings.secondaryCurrencies,
          ],
        });
        const fingerprints = validatedRows.map((row) => row.fingerprint);
        const existing = await tx.companyDataRecord.findMany({
          where: {
            companyId: tenant.companyId,
            dataType: batch.dataType,
            duplicateFingerprint: { in: fingerprints },
          },
          select: { duplicateFingerprint: true },
        });
        const rows = withDuplicateWarnings(
          validatedRows,
          new Set(existing.map((record) => record.duplicateFingerprint)),
        );
        const summary = summarizeValidation(rows);
        const nextVersion = batch.version + 1;
        await tx.dataImportBatchRevision.create({
          data: {
            companyId: tenant.companyId,
            batchId: batch.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.data.reason,
            beforeMappings: toJsonInput(batch.fieldMappings),
            afterMappings: serializedMappings,
            beforeStagedRows: toJsonInput(batch.stagedRows),
            afterStagedRows: sourceRows,
          },
        });
        const updated = await tx.dataImportBatch.update({
          where: { id: batch.id },
          data: {
            stagedRows: sourceRows,
            fieldMappings: serializedMappings,
            validationReport: { rows, ...summary },
            status: summary.status,
            rowCount: summary.rowCount,
            validCount: summary.validCount,
            warningCount: summary.warningCount,
            invalidCount: summary.invalidCount,
            version: { increment: 1 },
          },
          select: {
            id: true,
            status: true,
            version: true,
            rowCount: true,
            validCount: true,
            warningCount: true,
            invalidCount: true,
            headers: true,
            stagedRows: true,
            fieldMappings: true,
            validationReport: true,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "DATA_IMPORT_REVIEWED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "IMPORT_REVIEWED",
              batchId: batch.id,
              version: nextVersion,
              dataType: batch.dataType,
              rowCount: summary.rowCount,
              invalidCount: summary.invalidCount,
              warningCount: summary.warningCount,
            },
          },
          tx,
        );

        return { kind: "updated" as const, batch: updated, rows };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Importação não encontrada." }, { status: 404 });
    }
    if (result.kind === "confirmed") {
      return Response.json(
        { error: "Uma importação confirmada não pode ser alterada." },
        { status: 409 },
      );
    }
    if (result.kind === "stale") {
      return Response.json(
        { error: "A importação foi alterada noutro pedido. Actualize a revisão." },
        { status: 409 },
      );
    }
    if (result.kind === "unchanged") {
      return Response.json({ batch: result.batch });
    }
    if (result.kind === "invalid_rows") {
      return Response.json(
        { error: "A revisão deve preservar todas as linhas de origem." },
        { status: 400 },
      );
    }
    return Response.json({ batch: result.batch, rows: result.rows });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    if (error instanceof DataIntakeRequestError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("[FINPLUS DATA IMPORT REVIEW]", error);
    return Response.json(
      { error: "Não foi possível guardar a revisão." },
      { status: 500 },
    );
  }
}
