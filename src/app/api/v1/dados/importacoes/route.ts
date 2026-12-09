import { z } from "zod";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  companyDataSourceTypes,
  companyDataTypes,
} from "@/core/company-onboarding";
import {
  importPeriodSchema,
  MAX_IMPORT_FILE_BYTES,
} from "@/core/data-intake";
import { ImportFileError, parseImportFile } from "@/core/data-intake/file-parser";
import {
  DataIntakeRequestError,
  readLimitedRequestBody,
} from "@/core/data-intake/request";
import { withDataIntakeTransactionLock } from "@/core/data-intake/transaction";
import { prisma } from "@/lib/prisma";

const importMetadataSchema = z.object({
  dataType: z.enum(companyDataTypes),
  sourceType: z.enum(companyDataSourceTypes),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const requestBody = await readLimitedRequestBody(
      request,
      MAX_IMPORT_FILE_BYTES + 256_000,
      "O pedido excede o limite de 10 MB.",
    );

    let form: FormData;
    try {
      form = await new Request(request.url, {
        method: request.method,
        headers: request.headers,
        body: requestBody,
      }).formData();
    } catch {
      return Response.json(
        { error: "O pedido multipart não é válido." },
        { status: 400 },
      );
    }

    const metadata = importMetadataSchema.safeParse({
      dataType: form.get("dataType"),
      sourceType: form.get("sourceType"),
      periodStart: form.get("periodStart") || undefined,
      periodEnd: form.get("periodEnd") || undefined,
    });
    if (!metadata.success) {
      return Response.json(
        {
          error: "Indique o tipo de dados, a origem e um período válido.",
          details: metadata.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const period = importPeriodSchema.safeParse({
      periodStart: metadata.data.periodStart,
      periodEnd: metadata.data.periodEnd,
    });
    if (!period.success) {
      return Response.json(
        {
          error: "O período dos dados é inválido.",
          details: period.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json(
        { error: "Seleccione um ficheiro CSV ou Excel .xlsx." },
        { status: 400 },
      );
    }

    const parsedFile = await parseImportFile(file);
    const batch = await prisma.$transaction((tx) =>
      withDataIntakeTransactionLock(tx, async () => {
        const batch = await tx.dataImportBatch.create({
          data: {
            companyId: tenant.companyId,
            createdById: tenant.userId,
            dataType: metadata.data.dataType,
            sourceType: metadata.data.sourceType,
            fileFormat: parsedFile.fileFormat,
            originalFileName: parsedFile.originalFileName,
            fileSha256: parsedFile.fileSha256,
            sheetName: parsedFile.sheetName,
            periodStart: period.data.periodStart
              ? new Date(`${period.data.periodStart}T00:00:00.000Z`)
              : null,
            periodEnd: period.data.periodEnd
              ? new Date(`${period.data.periodEnd}T00:00:00.000Z`)
              : null,
            headers: parsedFile.headers,
            sourceRows: parsedFile.rows,
            stagedRows: parsedFile.rows,
            sourceRowNumbers: parsedFile.rowNumbers,
            rowCount: parsedFile.rows.length,
          },
          select: {
            id: true,
            dataType: true,
            sourceType: true,
            fileFormat: true,
            originalFileName: true,
            fileSha256: true,
            sheetName: true,
            periodStart: true,
            periodEnd: true,
            headers: true,
            sourceRows: true,
            stagedRows: true,
            sourceRowNumbers: true,
            status: true,
            version: true,
            rowCount: true,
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
              operation: "FILE_STAGED",
              batchId: batch.id,
              dataType: batch.dataType,
              sourceType: batch.sourceType,
              fileFormat: parsedFile.fileFormat,
              fileName: parsedFile.originalFileName,
              fileSha256: parsedFile.fileSha256,
              rowCount: parsedFile.rows.length,
            },
          },
          tx,
        );

        return batch;
      }),
    );

    return Response.json({ batch }, { status: 201 });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    if (error instanceof ImportFileError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof DataIntakeRequestError) {
      return Response.json({ error: error.message }, { status: error.status });
    }

    console.error("[FINPLUS DATA IMPORT]", error);
    return Response.json(
      { error: "Não foi possível preparar a importação." },
      { status: 500 },
    );
  }
}
