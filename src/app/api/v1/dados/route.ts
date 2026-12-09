import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  createManualBatchSchema,
  importPeriodSchema,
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

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const [availability, batches, records, settings] = await Promise.all([
      prisma.companyDataAvailability.findMany({
        where: { companyId: tenant.companyId },
        orderBy: { dataType: "asc" },
        select: { dataType: true, status: true },
      }),
      prisma.dataImportBatch.findMany({
        where: { companyId: tenant.companyId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          dataType: true,
          sourceType: true,
          fileFormat: true,
          originalFileName: true,
          status: true,
          rowCount: true,
          validCount: true,
          warningCount: true,
          invalidCount: true,
          version: true,
          createdAt: true,
          confirmedAt: true,
        },
      }),
      prisma.companyDataRecord.findMany({
        where: { companyId: tenant.companyId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          dataType: true,
          sourceType: true,
          periodStart: true,
          periodEnd: true,
          sourceRow: true,
          payload: true,
          fieldMappings: true,
          validationStatus: true,
          validationIssues: true,
          version: true,
          createdAt: true,
          batch: {
            select: { id: true, originalFileName: true, fileFormat: true },
          },
        },
      }),
      prisma.companySettings.findUniqueOrThrow({
        where: { companyId: tenant.companyId },
        select: { primaryCurrency: true, secondaryCurrencies: true },
      }),
    ]);

    return Response.json({
      availability,
      batches,
      records,
      currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
    });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS DATA INTAKE]", error);
    return Response.json(
      { error: "Não foi possível consultar os dados da empresa." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const body = await readDataIntakeJson(request);
    const validation = createManualBatchSchema.safeParse(body);
    if (!validation.success) {
      return Response.json(
        {
          error: "Os dados manuais são inválidos.",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;
    const period = importPeriodSchema.safeParse({
      periodStart: data.periodStart,
      periodEnd: data.periodEnd,
    });
    if (!period.success) {
      return Response.json(
        { error: "O período dos dados é inválido.", details: period.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const headers = data.fields.map((field) => field.fieldName);
    const sourceRows = [data.fields.map((field) => field.value)];
    const mappings = data.fields.map((field, sourceIndex) => ({
      sourceIndex,
      fieldName: field.fieldName,
      kind: field.kind,
      required: field.required,
      ...(field.currencyCode ? { currencyCode: field.currencyCode } : {}),
    }));

    const result = await prisma.$transaction((tx) =>
      withDataIntakeTransactionLock(tx, async () => {
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        const currencies = [
          settings.primaryCurrency,
          ...settings.secondaryCurrencies,
        ];
        const validatedRows = validateDataRows({
          dataType: data.dataType,
          periodStart: period.data.periodStart ?? null,
          periodEnd: period.data.periodEnd ?? null,
          headers,
          rows: sourceRows,
          rowNumbers: [1],
          mappings,
          currencies,
        });
        const fingerprints = validatedRows.map((row) => row.fingerprint);
        const existing = await tx.companyDataRecord.findMany({
          where: {
            companyId: tenant.companyId,
            dataType: data.dataType,
            duplicateFingerprint: { in: fingerprints },
          },
          select: { duplicateFingerprint: true },
        });
        const rows = withDuplicateWarnings(
          validatedRows,
          new Set(existing.map((record) => record.duplicateFingerprint)),
        );
        const summary = summarizeValidation(rows);
        const batch = await tx.dataImportBatch.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            dataType: data.dataType,
            sourceType: "Registos manuais",
            periodStart: period.data.periodStart
              ? new Date(`${period.data.periodStart}T00:00:00.000Z`)
              : null,
            periodEnd: period.data.periodEnd
              ? new Date(`${period.data.periodEnd}T00:00:00.000Z`)
              : null,
            headers,
            sourceRows,
            stagedRows: sourceRows,
            sourceRowNumbers: [1],
            fieldMappings: serializeMappings(mappings),
            validationReport: { rows, ...summary },
            status: summary.status,
            rowCount: summary.rowCount,
            validCount: summary.validCount,
            warningCount: summary.warningCount,
            invalidCount: summary.invalidCount,
          },
          select: {
            id: true,
            status: true,
            version: true,
            rowCount: true,
            validCount: true,
            warningCount: true,
            invalidCount: true,
          },
        });

        await recordSecurityEvent(
          {
            eventType: "DATA_IMPORT_CREATED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "MANUAL_DATA_STAGED",
              batchId: batch.id,
              dataType: data.dataType,
              sourceType: "Registos manuais",
              rowCount: summary.rowCount,
            },
          },
          tx,
        );

        return { batch, headers, rows };
      }),
    );

    return Response.json(result, { status: 201 });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    if (error instanceof DataIntakeRequestError) {
      return Response.json({ error: error.message }, { status: error.status });
    }

    console.error("[FINPLUS DATA INTAKE]", error);
    return Response.json(
      { error: "Não foi possível guardar a entrada manual." },
      { status: 500 },
    );
  }
}
