import { Prisma } from "@/generated/prisma/client";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  correctDataRecordSchema,
  createDataFingerprint,
  importMappingsSchema,
  validateDataRows,
  withDuplicateWarnings,
} from "@/core/data-intake";
import { DataIntakeRequestError, readDataIntakeJson } from "@/core/data-intake/request";
import { withDataIntakeTransactionLock } from "@/core/data-intake/transaction";
import { prisma } from "@/lib/prisma";

function toJsonInput(value: Prisma.JsonValue) {
  return value === null ? Prisma.JsonNull : value;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ recordId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { recordId } = await context.params;
    const record = await prisma.companyDataRecord.findFirst({
      where: { id: recordId, companyId: tenant.companyId },
      include: {
        batch: {
          select: {
            id: true,
            originalFileName: true,
            fileFormat: true,
            fileSha256: true,
            confirmedAt: true,
          },
        },
        history: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: {
            actor: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    if (!record) {
      return Response.json({ error: "Registo não encontrado." }, { status: 404 });
    }

    return Response.json({ record });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS DATA RECORD]", error);
    return Response.json(
      { error: "Não foi possível consultar o registo." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ recordId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { recordId } = await context.params;
    const body = await readDataIntakeJson(request);
    const input = correctDataRecordSchema.safeParse(body);
    if (!input.success) {
      return Response.json(
        {
          error: "Os dados de correcção são inválidos.",
          details: input.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction((tx) =>
      withDataIntakeTransactionLock(tx, async () => {
        const record = await tx.companyDataRecord.findFirst({
          where: { id: recordId, companyId: tenant.companyId },
        });
        if (!record) return { kind: "not_found" as const };
        if (record.version !== input.data.version) {
          return { kind: "stale" as const };
        }
        const mappingsResult = importMappingsSchema.safeParse(
          record.fieldMappings,
        );
        if (!mappingsResult.success) {
          return { kind: "invalid_mapping" as const };
        }

        const mappedFieldNames = new Set(
          mappingsResult.data.map((mapping) => mapping.fieldName),
        );
        const extraFields = Object.keys(input.data.payload).filter(
          (fieldName) => !mappedFieldNames.has(fieldName),
        );
        if (extraFields.length > 0) {
          return {
            kind: "invalid_payload" as const,
            issues: extraFields.map((fieldName) => ({
              code: "UNMAPPED_CORRECTION_FIELD",
              severity: "ERROR" as const,
              message: `O campo “${fieldName}” não faz parte do mapeamento do registo.`,
              fieldName,
            })),
          };
        }

        const mappings = mappingsResult.data.map((mapping, index) => ({
          ...mapping,
          sourceIndex: index,
        }));
        const headers = mappings.map((mapping) => mapping.fieldName);
        const sourceRow = mappings.map(
          (mapping) => input.data.payload[mapping.fieldName] ?? "",
        );
        const settings = await tx.companySettings.findUniqueOrThrow({
          where: { companyId: tenant.companyId },
          select: { primaryCurrency: true, secondaryCurrencies: true },
        });
        const periodStart = record.periodStart?.toISOString().slice(0, 10) ?? null;
        const periodEnd = record.periodEnd?.toISOString().slice(0, 10) ?? null;
        const validated = validateDataRows({
          dataType: record.dataType,
          periodStart,
          periodEnd,
          headers,
          rows: [sourceRow],
          rowNumbers: [record.sourceRow],
          mappings,
          currencies: [settings.primaryCurrency, ...settings.secondaryCurrencies],
        })[0];
        if (!validated) return { kind: "invalid_mapping" as const };

        const existing = await tx.companyDataRecord.findMany({
          where: {
            companyId: tenant.companyId,
            dataType: record.dataType,
            id: { not: record.id },
            duplicateFingerprint: validated.fingerprint,
          },
          select: { duplicateFingerprint: true },
        });
        const [updatedValidation] = withDuplicateWarnings(
          [validated],
          new Set(existing.map((item) => item.duplicateFingerprint)),
        );
        if (!updatedValidation) return { kind: "invalid_mapping" as const };
        if (updatedValidation.status === "INVALID") {
          return {
            kind: "invalid_payload" as const,
            issues: updatedValidation.issues,
          };
        }

        const payloadChanged =
          JSON.stringify(record.payload) !== JSON.stringify(updatedValidation.payload);
        const validationChanged =
          record.validationStatus !== updatedValidation.status ||
          JSON.stringify(record.validationIssues) !==
            JSON.stringify(updatedValidation.issues);
        if (!payloadChanged && !validationChanged) {
          return { kind: "unchanged" as const };
        }

        const nextVersion = record.version + 1;
        await tx.companyDataRecordHistory.create({
          data: {
            companyId: tenant.companyId,
            recordId: record.id,
            actorId: tenant.userId,
            version: nextVersion,
            reason: input.data.reason,
            beforePayload: toJsonInput(record.payload),
            afterPayload: updatedValidation.payload,
            beforeValidationStatus: record.validationStatus,
            afterValidationStatus: updatedValidation.status,
            beforeValidationIssues: toJsonInput(record.validationIssues),
            afterValidationIssues: updatedValidation.issues,
          },
        });
        const updatedRecord = await tx.companyDataRecord.update({
          where: { id: record.id },
          data: {
            payload: updatedValidation.payload,
            validationStatus: updatedValidation.status,
            validationIssues: updatedValidation.issues,
            duplicateFingerprint: createDataFingerprint(
              record.dataType,
              periodStart,
              periodEnd,
              updatedValidation.payload,
              Object.fromEntries(
                mappings.map((mapping) => [
                  mapping.fieldName,
                  {
                    kind: mapping.kind,
                    currencyCode: mapping.currencyCode ?? null,
                  },
                ]),
              ),
            ),
            version: { increment: 1 },
          },
          select: {
            id: true,
            dataType: true,
            sourceType: true,
            sourceRow: true,
            payload: true,
            validationStatus: true,
            validationIssues: true,
            duplicateFingerprint: true,
            version: true,
            updatedAt: true,
          },
        });
        await recordSecurityEvent(
          {
            eventType: "DATA_RECORD_CORRECTED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "DATA_RECORD_CORRECTED",
              recordId: record.id,
              dataType: record.dataType,
              version: nextVersion,
              reason: input.data.reason,
              validationStatus: updatedValidation.status,
            },
          },
          tx,
        );

        return { kind: "updated" as const, record: updatedRecord };
      }),
    );

    if (result.kind === "not_found") {
      return Response.json({ error: "Registo não encontrado." }, { status: 404 });
    }
    if (result.kind === "stale") {
      return Response.json(
        { error: "O registo foi alterado. Actualize antes de corrigir." },
        { status: 409 },
      );
    }
    if (result.kind === "invalid_mapping") {
      return Response.json(
        { error: "O mapeamento do registo não pode ser validado." },
        { status: 409 },
      );
    }
    if (result.kind === "invalid_payload") {
      return Response.json(
        { error: "A correcção não passou a validação.", issues: result.issues },
        { status: 400 },
      );
    }
    if (result.kind === "unchanged") {
      return Response.json({ message: "Não foram detectadas alterações." });
    }
    return Response.json({ record: result.record });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    if (error instanceof DataIntakeRequestError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("[FINPLUS DATA RECORD CORRECTION]", error);
    return Response.json(
      { error: "Não foi possível guardar a correcção." },
      { status: 500 },
    );
  }
}
