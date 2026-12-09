"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import {
  companyDataSourceTypes,
  companyDataTypes,
} from "@/core/company-onboarding";

const fieldKinds = ["TEXT", "DATE", "NUMBER", "MONEY"] as const;
const batchStatuses = ["DRAFT", "READY", "IMPORTED", "REJECTED"] as const;
const validationStatuses = ["PENDING", "VALID", "WARNING", "INVALID"] as const;

const mappingSchema = z.object({
  sourceIndex: z.number().int().nonnegative(),
  fieldName: z.string(),
  kind: z.enum(fieldKinds),
  required: z.boolean(),
  currencyCode: z.string().optional(),
});

const issueSchema = z.object({
  code: z.string(),
  severity: z.enum(["ERROR", "WARNING"]),
  message: z.string(),
  fieldName: z.string().optional(),
});

const validatedRowSchema = z.object({
  rowNumber: z.number(),
  status: z.enum(["VALID", "WARNING", "INVALID"]),
  issues: z.array(issueSchema),
  payload: z.record(z.string(), z.string().nullable()),
  fingerprint: z.string(),
});

const batchSchema = z.object({
  id: z.string(),
  status: z.enum(batchStatuses),
  version: z.number(),
  rowCount: z.number(),
  validCount: z.number(),
  warningCount: z.number(),
  invalidCount: z.number(),
  dataType: z.string().optional(),
  sourceType: z.string().optional(),
  fileFormat: z.string().nullable().optional(),
  originalFileName: z.string().nullable().optional(),
  fileSha256: z.string().nullable().optional(),
  sheetName: z.string().nullable().optional(),
  periodStart: z.string().nullable().optional(),
  periodEnd: z.string().nullable().optional(),
  headers: z.array(z.string()).optional(),
  stagedRows: z.array(z.array(z.string())).optional(),
  sourceRowNumbers: z.array(z.number()).optional(),
  fieldMappings: z.array(mappingSchema).optional(),
  validationReport: z
    .object({ rows: z.array(validatedRowSchema) })
    .passthrough()
    .nullable()
    .optional(),
});

const workspaceSchema = z.object({
  availability: z.array(
    z.object({ dataType: z.string(), status: z.string() }),
  ),
  batches: z.array(
    z.object({
      id: z.string(),
      dataType: z.string(),
      sourceType: z.string(),
      fileFormat: z.string().nullable(),
      originalFileName: z.string().nullable(),
      status: z.enum(batchStatuses),
      rowCount: z.number(),
      validCount: z.number(),
      warningCount: z.number(),
      invalidCount: z.number(),
      version: z.number(),
      createdAt: z.string(),
      confirmedAt: z.string().nullable(),
    }),
  ),
  records: z.array(
    z.object({
      id: z.string(),
      dataType: z.string(),
      sourceType: z.string(),
      periodStart: z.string().nullable(),
      periodEnd: z.string().nullable(),
      sourceRow: z.number(),
      payload: z.record(z.string(), z.unknown()),
      fieldMappings: z.unknown(),
      validationStatus: z.enum(validationStatuses),
      validationIssues: z.unknown(),
      version: z.number(),
      createdAt: z.string(),
      batch: z.object({
        id: z.string(),
        originalFileName: z.string().nullable(),
        fileFormat: z.string().nullable(),
      }),
    }),
  ),
  currencies: z.array(z.string()),
});

const recordDetailSchema = z.object({
  record: z.object({
    id: z.string(),
    dataType: z.string(),
    sourceType: z.string(),
    periodStart: z.string().nullable(),
    periodEnd: z.string().nullable(),
    sourceRow: z.number(),
    payload: z.record(z.string(), z.string().nullable()),
    sourceData: z.unknown(),
    fieldMappings: z.unknown(),
    validationStatus: z.enum(validationStatuses),
    validationIssues: z.unknown(),
    version: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
    batch: z.object({
      id: z.string(),
      originalFileName: z.string().nullable(),
      fileFormat: z.string().nullable(),
      fileSha256: z.string().nullable(),
      confirmedAt: z.string().nullable(),
    }),
    history: z.array(
      z.object({
        id: z.string(),
        version: z.number(),
        reason: z.string(),
        beforePayload: z.unknown(),
        afterPayload: z.unknown(),
        beforeValidationStatus: z.enum(validationStatuses),
        afterValidationStatus: z.enum(validationStatuses),
        createdAt: z.string(),
        actor: z
          .object({ id: z.string(), name: z.string(), email: z.string() })
          .nullable(),
      }),
    ),
  }),
});

type Mapping = z.infer<typeof mappingSchema> & { enabled: boolean };
type ValidatedRow = z.infer<typeof validatedRowSchema>;
type Batch = z.infer<typeof batchSchema>;
type Workspace = z.infer<typeof workspaceSchema>;
type RecordDetail = z.infer<typeof recordDetailSchema>["record"];
type RecordSummary = Workspace["records"][number];
type ManualField = {
  fieldName: string;
  kind: (typeof fieldKinds)[number];
  required: boolean;
  currencyCode: string;
  value: string;
};

class WorkspaceRequestError extends Error {}

async function requestJson<T>(
  url: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData)) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(url, { ...init, headers });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new WorkspaceRequestError("O servidor devolveu uma resposta inválida.");
  }
  if (!response.ok) {
    const parsedError = z.object({ error: z.string() }).safeParse(payload);
    throw new WorkspaceRequestError(
      parsedError.success
        ? parsedError.data.error
        : "Não foi possível concluir o pedido.",
    );
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new WorkspaceRequestError(
      "A resposta do servidor tem um formato inesperado.",
    );
  }
  return parsed.data;
}

function uniqueFieldName(value: string, index: number, used: Set<string>) {
  const base = value.trim() || `Coluna ${index + 1}`;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate.toLocaleLowerCase())) {
    candidate = `${base} ${suffix}`;
    suffix += 1;
  }
  used.add(candidate.toLocaleLowerCase());
  return candidate;
}

function createDefaultMappings(headers: string[]): Mapping[] {
  const usedNames = new Set<string>();
  return headers.map((header, sourceIndex) => ({
    sourceIndex,
    fieldName: uniqueFieldName(header, sourceIndex, usedNames),
    kind: "TEXT",
    required: false,
    enabled: true,
  }));
}

function statusLabel(status: string) {
  return {
    NA: "N/A",
    SEM_DADOS: "Sem dados",
    COM_DADOS: "Com dados",
    DRAFT: "Por validar",
    READY: "Pronta para confirmação",
    IMPORTED: "Importada",
    REJECTED: "Rejeitada",
    VALID: "Válido",
    WARNING: "Aviso",
    INVALID: "Inválido",
    PENDING: "Pendente",
  }[status] ?? status;
}

const emptyManualField = (): ManualField => ({
  fieldName: "",
  kind: "TEXT",
  required: false,
  currencyCode: "",
  value: "",
});

export function DataIntakeWorkspace() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeBatch, setActiveBatch] = useState<Batch | null>(null);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [stagedRows, setStagedRows] = useState<string[][]>([]);
  const [reviewDirty, setReviewDirty] = useState(false);
  const [validationRows, setValidationRows] = useState<ValidatedRow[]>([]);
  const [reviewReason, setReviewReason] = useState(
    "Revisão dos dados antes da importação",
  );
  const [acknowledgeWarnings, setAcknowledgeWarnings] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [manualDataType, setManualDataType] =
    useState<(typeof companyDataTypes)[number]>("Vendas");
  const [manualPeriodStart, setManualPeriodStart] = useState("");
  const [manualPeriodEnd, setManualPeriodEnd] = useState("");
  const [manualFields, setManualFields] = useState<ManualField[]>([
    emptyManualField(),
  ]);
  const [fileDataType, setFileDataType] =
    useState<(typeof companyDataTypes)[number]>("Vendas");
  const [fileSourceType, setFileSourceType] =
    useState<(typeof companyDataSourceTypes)[number]>("Excel");
  const [filePeriodStart, setFilePeriodStart] = useState("");
  const [filePeriodEnd, setFilePeriodEnd] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<RecordDetail | null>(null);
  const [correctedPayload, setCorrectedPayload] = useState<
    Record<string, string | null>
  >({});
  const [correctionReason, setCorrectionReason] = useState("");

  const loadWorkspace = useCallback(async () => {
    const result = await requestJson(
      "/api/v1/dados",
      workspaceSchema,
    );
    setWorkspace(result);
  }, []);

  useEffect(() => {
    let active = true;
    requestJson("/api/v1/dados", workspaceSchema)
      .then((result) => {
        if (active) setWorkspace(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os dados.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(stagedRows.length / 20));
  const visibleRows = useMemo(
    () => stagedRows.slice(currentPage * 20, currentPage * 20 + 20),
    [currentPage, stagedRows],
  );

  function clearMessages() {
    setError("");
    setNotice("");
  }

  function canReplaceActiveReview() {
    return (
      !reviewDirty ||
      window.confirm(
        "Existem alterações da revisão ainda não guardadas. Pretende descartá-las?",
      )
    );
  }

  function setActiveReview(
    batch: Batch,
    rows: string[][],
    rowResults: ValidatedRow[] = [],
    batchMappings?: Mapping[],
  ) {
    const headers = batch.headers ?? [];
    setActiveBatch(batch);
    setStagedRows(rows);
    setMappings(
      batchMappings ??
        (batch.fieldMappings?.length
          ? batch.fieldMappings.map((mapping) => ({
              ...mapping,
              enabled: true,
            }))
          : createDefaultMappings(headers)),
    );
    setValidationRows(rowResults);
    setReviewDirty(false);
    setCurrentPage(0);
    setAcknowledgeWarnings(false);
  }

  async function submitManualEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canReplaceActiveReview()) return;
    clearMessages();
    setBusy(true);
    try {
      const body = {
        dataType: manualDataType,
        periodStart: manualPeriodStart || undefined,
        periodEnd: manualPeriodEnd || undefined,
        fields: manualFields.map(({ currencyCode, ...field }) => ({
          ...field,
          ...(currencyCode ? { currencyCode } : {}),
        })),
      };
      const result = await requestJson(
        "/api/v1/dados",
        z.object({
          batch: batchSchema,
          headers: z.array(z.string()),
          rows: z.array(validatedRowSchema),
        }),
        { method: "POST", body: JSON.stringify(body) },
      );
      const row = manualFields.map((field) => field.value);
      const manualMappings: Mapping[] = manualFields.map((field, sourceIndex) => ({
        sourceIndex,
        fieldName: field.fieldName,
        kind: field.kind,
        required: field.required,
        ...(field.currencyCode ? { currencyCode: field.currencyCode } : {}),
        enabled: true,
      }));
      setActiveReview(
        {
          ...result.batch,
          dataType: manualDataType,
          sourceType: "Registos manuais",
          headers: result.headers,
          stagedRows: [row],
        },
        [row],
        result.rows,
        manualMappings,
      );
      setNotice("Entrada manual guardada para validação e confirmação.");
      await loadWorkspace();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível guardar a entrada manual.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canReplaceActiveReview()) return;
    clearMessages();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File)) {
      setError("Seleccione um ficheiro CSV ou Excel .xlsx.");
      return;
    }
    const body = new FormData();
    body.set("file", file);
    body.set("dataType", fileDataType);
    body.set("sourceType", fileSourceType);
    if (filePeriodStart) body.set("periodStart", filePeriodStart);
    if (filePeriodEnd) body.set("periodEnd", filePeriodEnd);
    setBusy(true);
    try {
      const result = await requestJson(
        "/api/v1/dados/importacoes",
        z.object({ batch: batchSchema }),
        { method: "POST", body },
      );
      const batch = result.batch;
      const rows = batch.stagedRows ?? [];
      setActiveReview(batch, rows);
      setNotice(
        `Ficheiro preparado: ${rows.length} registos para mapear e validar.`,
      );
      await loadWorkspace();
      form.reset();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível preparar o ficheiro.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resumeBatch(batchId: string) {
    if (!canReplaceActiveReview()) return;
    clearMessages();
    setBusy(true);
    try {
      const result = await requestJson(
        `/api/v1/dados/importacoes/${encodeURIComponent(batchId)}`,
        z.object({ batch: batchSchema }),
      );
      const batch = result.batch;
      const rows = batch.stagedRows ?? [];
      setActiveReview(
        batch,
        rows,
        batch.validationReport?.rows ?? [],
      );
      setNotice(`Importação ${batch.id} carregada para consulta ou revisão.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível recuperar a importação.",
      );
    } finally {
      setBusy(false);
    }
  }

  function updateCell(rowIndex: number, columnIndex: number, value: string) {
    setStagedRows((current) =>
      current.map((row, index) =>
        index === rowIndex
          ? row.map((cell, cellIndex) =>
              cellIndex === columnIndex ? value : cell,
            )
          : row,
      ),
    );
    setValidationRows([]);
    setReviewDirty(true);
  }

  function updateMapping(index: number, changes: Partial<Mapping>) {
    setMappings((current) =>
      current.map((mapping, mappingIndex) =>
        mappingIndex === index ? { ...mapping, ...changes } : mapping,
      ),
    );
    setValidationRows([]);
    setReviewDirty(true);
  }

  async function saveReview() {
    if (!activeBatch) return;
    clearMessages();
    const selectedMappings = mappings
      .filter((mapping) => mapping.enabled)
      .map((mapping) => ({
        sourceIndex: mapping.sourceIndex,
        fieldName: mapping.fieldName,
        kind: mapping.kind,
        required: mapping.required,
        ...(mapping.currencyCode
          ? { currencyCode: mapping.currencyCode }
          : {}),
      }));
    if (selectedMappings.length === 0) {
      setError("Mapeie pelo menos uma coluna antes de validar.");
      return;
    }
    setBusy(true);
    try {
      const result = await requestJson(
        `/api/v1/dados/importacoes/${encodeURIComponent(activeBatch.id)}/revisao`,
        z.object({
          batch: batchSchema,
          rows: z.array(validatedRowSchema).optional(),
        }),
        {
          method: "PATCH",
          body: JSON.stringify({
            version: activeBatch.version,
            reason: reviewReason,
            fieldMappings: selectedMappings,
            stagedRows,
          }),
        },
      );
      setActiveBatch(result.batch);
      setValidationRows(
        result.rows ?? result.batch.validationReport?.rows ?? [],
      );
      setReviewDirty(false);
      setNotice("Mapeamento e linhas guardados; validação concluída.");
      setAcknowledgeWarnings(false);
      await loadWorkspace();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível guardar a revisão.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!activeBatch) return;
    clearMessages();
    setBusy(true);
    try {
      await requestJson(
        `/api/v1/dados/importacoes/${encodeURIComponent(activeBatch.id)}/confirmacao`,
        z.object({
          batch: z.unknown(),
          records: z.array(z.unknown()),
        }),
        {
          method: "POST",
          body: JSON.stringify({
            version: activeBatch.version,
            acknowledgeWarnings,
          }),
        },
      );
      setActiveBatch(null);
      setValidationRows([]);
      setNotice("Importação confirmada e registos persistidos.");
      await loadWorkspace();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível confirmar a importação.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function openRecord(recordId: string) {
    clearMessages();
    setBusy(true);
    try {
      const result = await requestJson(
        `/api/v1/dados/registos/${encodeURIComponent(recordId)}`,
        recordDetailSchema,
      );
      setSelectedRecord(result.record);
      setCorrectedPayload(result.record.payload);
      setCorrectionReason("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar o histórico do registo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveCorrection() {
    if (!selectedRecord) return;
    clearMessages();
    setBusy(true);
    try {
      const result = await requestJson(
        `/api/v1/dados/registos/${encodeURIComponent(selectedRecord.id)}`,
        z.object({
          record: z.object({
            id: z.string(),
            version: z.number(),
            payload: z.record(z.string(), z.string().nullable()),
            validationStatus: z.enum(validationStatuses),
            validationIssues: z.unknown(),
            updatedAt: z.string(),
          }),
        }),
        {
          method: "PATCH",
          body: JSON.stringify({
            version: selectedRecord.version,
            reason: correctionReason,
            payload: correctedPayload,
          }),
        },
      );
      setNotice("Correcção guardada com histórico de versões.");
      await openRecord(result.record.id);
      await loadWorkspace();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível guardar a correcção.",
      );
    } finally {
      setBusy(false);
    }
  }

  function updateManualField(
    index: number,
    key: keyof ManualField,
    value: string | boolean,
  ) {
    setManualFields((current) =>
      current.map((field, fieldIndex) =>
        fieldIndex === index
          ? { ...field, [key]: value }
          : field,
      ),
    );
  }

  const canConfirm =
    activeBatch?.status === "READY" &&
    !reviewDirty &&
    activeBatch.invalidCount === 0 &&
    (activeBatch.warningCount === 0 || acknowledgeWarnings);

  return (
    <section className="space-y-8">
      <header>
        <p className="text-sm font-semibold text-green-800">MÓDULO 03</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Entrada e gestão de dados
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Registe dados manualmente ou prepare ficheiros CSV e Excel. Os campos
          são configuráveis: não existem modelos oficiais de registo definidos
          para os módulos operacionais.
        </p>
      </header>

      {error && (
        <p aria-live="polite" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p aria-live="polite" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
          {notice}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Registo manual
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Defina os nomes e tipos dos campos de acordo com os dados da empresa.
          Um valor zero é diferente de um campo vazio. Use datas AAAA-MM-DD e
          números decimais com ponto, sem separador de milhares.
        </p>
        <form className="mt-5 space-y-4" onSubmit={(event) => void submitManualEntry(event)}>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Tipo de dados
              <select
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
                onChange={(event) =>
                  setManualDataType(
                    event.target.value as (typeof companyDataTypes)[number],
                  )
                }
                value={manualDataType}
              >
                {companyDataTypes.map((dataType) => (
                  <option key={dataType}>{dataType}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Início do período (opcional)
              <input
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
                onChange={(event) => setManualPeriodStart(event.target.value)}
                type="date"
                value={manualPeriodStart}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Fim do período (opcional)
              <input
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
                onChange={(event) => setManualPeriodEnd(event.target.value)}
                type="date"
                value={manualPeriodEnd}
              />
            </label>
          </div>
          <div className="space-y-3">
            {manualFields.map((field, index) => (
              <fieldset
                className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-6"
                key={`manual-${index}`}
              >
                <legend className="px-1 text-xs font-semibold text-slate-500">
                  Campo {index + 1}
                </legend>
                <label className="text-sm text-slate-700">
                  Nome do campo
                  <input
                    className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-2"
                    maxLength={100}
                    onChange={(event) =>
                      updateManualField(index, "fieldName", event.target.value)
                    }
                    required
                    value={field.fieldName}
                  />
                </label>
                <label className="text-sm text-slate-700">
                  Tipo
                  <select
                    className="mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-2"
                    onChange={(event) =>
                      updateManualField(index, "kind", event.target.value)
                    }
                    value={field.kind}
                  >
                    {fieldKinds.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                </label>
                {field.kind === "MONEY" ? (
                  <label className="text-sm text-slate-700">
                    Moeda configurada
                    <select
                      className="mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-2"
                      onChange={(event) =>
                        updateManualField(index, "currencyCode", event.target.value)
                      }
                      required
                      value={field.currencyCode}
                    >
                      <option value="">Seleccione</option>
                      {(workspace?.currencies ?? []).map((currency) => (
                        <option key={currency}>{currency}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                    <input
                      checked={field.required}
                      onChange={(event) =>
                        updateManualField(index, "required", event.target.checked)
                      }
                      type="checkbox"
                    />
                    Obrigatório
                  </div>
                )}
                {field.kind === "MONEY" && (
                  <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                    <input
                      checked={field.required}
                      onChange={(event) =>
                        updateManualField(index, "required", event.target.checked)
                      }
                      type="checkbox"
                    />
                    Obrigatório
                  </label>
                )}
                <label className="text-sm text-slate-700 sm:col-span-2">
                  Valor
                  <input
                    className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-2"
                    maxLength={10_000}
                    onChange={(event) =>
                      updateManualField(index, "value", event.target.value)
                    }
                    type={field.kind === "DATE" ? "date" : "text"}
                    value={field.value}
                  />
                </label>
                {manualFields.length > 1 && (
                  <button
                    className="self-end rounded-md px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                    onClick={() =>
                      setManualFields((current) =>
                        current.filter((_, fieldIndex) => fieldIndex !== index),
                      )
                    }
                    type="button"
                  >
                    Remover
                  </button>
                )}
              </fieldset>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50"
              onClick={() => setManualFields((current) => [...current, emptyManualField()])}
              type="button"
            >
              Adicionar campo
            </button>
            <button
              className="min-h-10 rounded-lg bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
              disabled={busy}
              type="submit"
            >
              {busy ? "A guardar…" : "Guardar para validação"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Importar CSV ou Excel
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          O ficheiro é colocado em revisão primeiro. Nenhum registo é importado
          sem mapeamento, validação e confirmação explícita. Datas devem estar
          em formato ISO e números decimais usam ponto, sem separador de
          milhares.
        </p>
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={(event) => void uploadFile(event)}>
          <label className="text-sm font-medium text-slate-700">
            Tipo de dados
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
              onChange={(event) =>
                setFileDataType(
                  event.target.value as (typeof companyDataTypes)[number],
                )
              }
              value={fileDataType}
            >
              {companyDataTypes.map((dataType) => (
                <option key={dataType}>{dataType}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Origem declarada
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
              onChange={(event) =>
                setFileSourceType(
                  event.target.value as (typeof companyDataSourceTypes)[number],
                )
              }
              value={fileSourceType}
            >
              {companyDataSourceTypes.map((source) => (
                <option key={source}>{source}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Início do período (opcional)
            <input
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
              onChange={(event) => setFilePeriodStart(event.target.value)}
              type="date"
              value={filePeriodStart}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Fim do período (opcional)
            <input
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
              onChange={(event) => setFilePeriodEnd(event.target.value)}
              type="date"
              value={filePeriodEnd}
            />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Ficheiro (máximo 10 MB)
            <input
              accept=".csv,.xlsx"
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2"
              name="file"
              required
              type="file"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              className="min-h-10 rounded-lg bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
              disabled={busy}
              type="submit"
            >
              {busy ? "A preparar…" : "Pré-visualizar ficheiro"}
            </button>
          </div>
        </form>
      </section>

      {activeBatch && (
        <section className="space-y-5 rounded-xl border border-green-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-green-800">
                Revisão da importação
              </p>
              <h2 className="mt-1 text-xl font-semibold text-slate-900">
                {activeBatch.originalFileName ?? activeBatch.dataType ?? "Entrada manual"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Estado: {statusLabel(activeBatch.status)} · versão {activeBatch.version} ·{" "}
                {activeBatch.rowCount} registos
              </p>
            </div>
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              onClick={() => {
                if (canReplaceActiveReview()) setActiveBatch(null);
              }}
              type="button"
            >
              Fechar revisão
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <p className="rounded-lg bg-green-50 p-3 text-sm">
              Válidos: <strong>{activeBatch.validCount}</strong>
            </p>
            <p className="rounded-lg bg-amber-50 p-3 text-sm">
              Com avisos: <strong>{activeBatch.warningCount}</strong>
            </p>
            <p className="rounded-lg bg-red-50 p-3 text-sm">
              Inválidos: <strong>{activeBatch.invalidCount}</strong>
            </p>
          </div>

          {activeBatch.status !== "IMPORTED" && (
            <>
              <div>
                <h3 className="font-semibold text-slate-900">Mapeamento de colunas</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Os nomes configurados são os campos que serão guardados; não
                  representam um catálogo oficial de dados.
                </p>
                <div className="mt-3 space-y-2">
                  {mappings.map((mapping, index) => (
                    <div
                      className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-5"
                      key={`mapping-${mapping.sourceIndex}`}
                    >
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          checked={mapping.enabled}
                          onChange={(event) =>
                            updateMapping(index, { enabled: event.target.checked })
                          }
                          type="checkbox"
                        />
                        {activeBatch.headers?.[mapping.sourceIndex] ||
                          `Coluna ${mapping.sourceIndex + 1}`}
                      </label>
                      <label className="text-sm">
                        Nome do campo
                        <input
                          className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-2"
                          disabled={!mapping.enabled}
                          maxLength={100}
                          onChange={(event) =>
                            updateMapping(index, { fieldName: event.target.value })
                          }
                          value={mapping.fieldName}
                        />
                      </label>
                      <label className="text-sm">
                        Tipo de valor
                        <select
                          className="mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-2"
                          disabled={!mapping.enabled}
                          onChange={(event) => {
                            const kind = event.target.value as Mapping["kind"];
                            updateMapping(index, {
                              kind,
                              currencyCode:
                                kind === "MONEY" ? workspace?.currencies[0] : undefined,
                            });
                          }}
                          value={mapping.kind}
                        >
                          {fieldKinds.map((kind) => (
                            <option key={kind}>{kind}</option>
                          ))}
                        </select>
                      </label>
                      {mapping.kind === "MONEY" && (
                        <label className="text-sm">
                          Moeda
                          <select
                            className="mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-2"
                            disabled={!mapping.enabled}
                            onChange={(event) =>
                              updateMapping(index, {
                                currencyCode: event.target.value,
                              })
                            }
                            value={mapping.currencyCode ?? ""}
                          >
                            <option value="">Seleccione</option>
                            {(workspace?.currencies ?? []).map((currency) => (
                              <option key={currency}>{currency}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label className="flex items-center gap-2 self-end pb-2 text-sm">
                        <input
                          checked={mapping.required}
                          disabled={!mapping.enabled}
                          onChange={(event) =>
                            updateMapping(index, { required: event.target.checked })
                          }
                          type="checkbox"
                        />
                        Obrigatório
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      Pré-visualização e correcção
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Apresentação paginada de 20 linhas; alterações só são
                      persistidas ao guardar a revisão.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                      disabled={currentPage === 0}
                      onClick={() => setCurrentPage((page) => page - 1)}
                      type="button"
                    >
                      Anterior
                    </button>
                    <span className="text-sm">
                      {currentPage + 1} / {totalPages}
                    </span>
                    <button
                      className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                      disabled={currentPage + 1 >= totalPages}
                      onClick={() => setCurrentPage((page) => page + 1)}
                      type="button"
                    >
                      Seguinte
                    </button>
                  </div>
                </div>
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Linha</th>
                        {(activeBatch.headers ?? []).map((header, index) => (
                          <th className="px-3 py-2" key={`${header}-${index}`}>
                            {header || `Coluna ${index + 1}`}
                          </th>
                        ))}
                        <th className="px-3 py-2">Validação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleRows.map((row, rowOffset) => {
                        const rowIndex = currentPage * 20 + rowOffset;
                        const validation = validationRows[rowIndex];
                        return (
                          <tr key={`row-${rowIndex}`}>
                            <td className="px-3 py-2">
                              {activeBatch.sourceRowNumbers?.[rowIndex] ??
                                validation?.rowNumber ??
                                rowIndex + 1}
                            </td>
                            {(activeBatch.headers ?? []).map((_, columnIndex) => (
                              <td className="min-w-40 px-2 py-2" key={columnIndex}>
                                <input
                                  aria-label={`Linha ${rowIndex + 1}, coluna ${columnIndex + 1}`}
                                  className="min-h-9 w-full rounded border border-slate-300 px-2"
                                  maxLength={10_000}
                                  onChange={(event) =>
                                    updateCell(rowIndex, columnIndex, event.target.value)
                                  }
                                  value={row[columnIndex] ?? ""}
                                />
                              </td>
                            ))}
                            <td className="min-w-40 px-3 py-2">
                              {validation ? (
                                <details>
                                  <summary className="cursor-pointer font-medium">
                                    {statusLabel(validation.status)} ·{" "}
                                    {validation.issues.length} ocorrências
                                  </summary>
                                  <ul className="mt-2 space-y-1 text-xs">
                                    {validation.issues.map((issue, issueIndex) => (
                                      <li key={`${issue.code}-${issueIndex}`}>
                                        {issue.message}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              ) : (
                                "Por validar"
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <label className="block max-w-2xl text-sm font-medium text-slate-700">
                Motivo da revisão
                <input
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
                  maxLength={500}
                  minLength={3}
                  onChange={(event) => setReviewReason(event.target.value)}
                  required
                  value={reviewReason}
                />
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  className="min-h-10 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void saveReview()}
                  type="button"
                >
                  {busy ? "A validar…" : "Guardar revisão e validar"}
                </button>
                {activeBatch.warningCount > 0 && (
                  <label className="flex items-center gap-2 text-sm text-amber-900">
                    <input
                      checked={acknowledgeWarnings}
                      onChange={(event) =>
                        setAcknowledgeWarnings(event.target.checked)
                      }
                      type="checkbox"
                    />
                    Revisei e aceito os avisos, incluindo possíveis duplicados
                  </label>
                )}
                <button
                  className="min-h-10 rounded-lg bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
                  disabled={!canConfirm || busy}
                  onClick={() => void confirmImport()}
                  type="button"
                >
                  {busy ? "A confirmar…" : "Confirmar importação"}
                </button>
              </div>
              {activeBatch.invalidCount > 0 && (
                <p className="text-sm text-red-800">
                  Existem registos inválidos. Corrija-os e guarde novamente a
                  revisão antes de confirmar.
                </p>
              )}
            </>
          )}
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-slate-900">
            Disponibilidade e importações
          </h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-600">A carregar…</p>
          ) : !workspace ? (
            <p className="mt-4 text-sm text-slate-600">
              Não foi possível consultar os dados.
            </p>
          ) : (
            <>
              <h3 className="mt-4 text-sm font-semibold text-slate-800">
                Estado declarado no onboarding
              </h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {workspace.availability.map((item) => (
                  <li
                    className="flex justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm"
                    key={item.dataType}
                  >
                    <span>{item.dataType}</span>
                    <span className="font-medium">{statusLabel(item.status)}</span>
                  </li>
                ))}
                {workspace.availability.length === 0 && (
                  <li className="text-sm text-slate-600">
                    Ainda não existem estados de disponibilidade declarados.
                  </li>
                )}
              </ul>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                A entrada de dados não altera automaticamente N/A, Sem dados ou
                Com dados; esses estados só mudam segundo critérios aprovados.
              </p>

              <h3 className="mt-6 text-sm font-semibold text-slate-800">
                Importações recentes
              </h3>
              <div className="mt-2 space-y-2">
                {workspace.batches.map((batch) => (
                  <article
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                    key={batch.id}
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {batch.originalFileName ?? "Registo manual"} · {batch.dataType}
                      </p>
                      <p className="text-xs text-slate-600">
                        {statusLabel(batch.status)} · {batch.rowCount} linhas ·{" "}
                        {new Date(batch.createdAt).toLocaleString("pt-AO")}
                      </p>
                    </div>
                    <button
                      className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                      disabled={busy}
                      onClick={() => void resumeBatch(batch.id)}
                      type="button"
                    >
                      Consultar / retomar
                    </button>
                  </article>
                ))}
                {workspace.batches.length === 0 && (
                  <p className="text-sm text-slate-600">
                    Ainda não existem importações.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold text-slate-900">
            Registos confirmados
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Consulte a proveniência e o histórico; as correcções preservam a
            origem e exigem um motivo.
          </p>
          <div className="mt-4 space-y-2">
            {(workspace?.records ?? []).map((record) => (
              <RecordCard
                key={record.id}
                onOpen={() => void openRecord(record.id)}
                record={record}
              />
            ))}
            {workspace && workspace.records.length === 0 && (
              <p className="text-sm text-slate-600">
                Ainda não existem registos confirmados.
              </p>
            )}
          </div>
        </div>
      </section>

      {selectedRecord && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Registo {selectedRecord.id}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Origem: {selectedRecord.sourceType} ·{" "}
                {selectedRecord.batch.originalFileName ?? "Entrada manual"} ·{" "}
                {statusLabel(selectedRecord.validationStatus)}
              </p>
            </div>
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              onClick={() => setSelectedRecord(null)}
              type="button"
            >
              Fechar
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.entries(correctedPayload).map(([fieldName, value]) => (
              <label className="text-sm font-medium text-slate-700" key={fieldName}>
                {fieldName}
                <input
                  className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-2"
                  onChange={(event) =>
                    setCorrectedPayload((current) => ({
                      ...current,
                      [fieldName]: event.target.value || null,
                    }))
                  }
                  value={value ?? ""}
                />
              </label>
            ))}
          </div>
          <label className="mt-4 block max-w-2xl text-sm font-medium text-slate-700">
            Motivo da correcção
            <input
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3"
              maxLength={500}
              minLength={3}
              onChange={(event) => setCorrectionReason(event.target.value)}
              value={correctionReason}
            />
          </label>
          <button
            className="mt-4 min-h-10 rounded-lg bg-green-800 px-4 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy || correctionReason.trim().length < 3}
            onClick={() => void saveCorrection()}
            type="button"
          >
            Guardar correcção
          </button>

          <details className="mt-5 rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer font-semibold">
              Proveniência e validação
            </summary>
            <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-3 text-xs">
              {JSON.stringify(
                {
                  origem: selectedRecord.sourceData,
                  periodo: [selectedRecord.periodStart, selectedRecord.periodEnd],
                  problemas: selectedRecord.validationIssues,
                  hashFicheiro: selectedRecord.batch.fileSha256,
                },
                null,
                2,
              )}
            </pre>
          </details>

          <h3 className="mt-6 font-semibold text-slate-900">
            Histórico de correcções
          </h3>
          <ol className="mt-2 space-y-2">
            {selectedRecord.history.map((item) => (
              <li className="rounded-lg bg-slate-50 p-3 text-sm" key={item.id}>
                <p className="font-medium">
                  Versão {item.version} · {new Date(item.createdAt).toLocaleString("pt-AO")}
                </p>
                <p>{item.reason}</p>
                <p className="text-xs text-slate-600">
                  {item.actor?.name ?? "Utilizador indisponível"} ·{" "}
                  {statusLabel(item.beforeValidationStatus)} →{" "}
                  {statusLabel(item.afterValidationStatus)}
                </p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-green-800">
                    Ver valores anteriores e posteriores
                  </summary>
                  <pre className="mt-2 overflow-auto whitespace-pre-wrap break-words text-xs">
                    {JSON.stringify(
                      { antes: item.beforePayload, depois: item.afterPayload },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              </li>
            ))}
            {selectedRecord.history.length === 0 && (
              <li className="text-sm text-slate-600">
                Ainda não existem correcções deste registo.
              </li>
            )}
          </ol>
        </section>
      )}
    </section>
  );
}

function RecordCard({
  record,
  onOpen,
}: {
  record: RecordSummary;
  onOpen: () => void;
}) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
      <div className="min-w-0">
        <p className="font-medium text-slate-900">
          {record.dataType} · {statusLabel(record.validationStatus)}
        </p>
        <p className="mt-1 break-all text-xs text-slate-600">
          {Object.entries(record.payload)
            .slice(0, 3)
            .map(([key, value]) => `${key}: ${String(value ?? "—")}`)
            .join(" · ")}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {record.sourceType} · linha {record.sourceRow} ·{" "}
          {new Date(record.createdAt).toLocaleString("pt-AO")}
        </p>
      </div>
      <button
        className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        onClick={onOpen}
        type="button"
      >
        Histórico / corrigir
      </button>
    </article>
  );
}
