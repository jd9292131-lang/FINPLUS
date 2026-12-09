"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { ApiRequestError, requestJson } from "@/components/access-security/api";
import { dataSourceTypes, financialEntryTypes } from "@/core/finance/schemas";

const entrySchema = z.object({
  id: z.string(),
  entryType: z.enum(financialEntryTypes),
  status: z.enum(["ACTIVE", "VOIDED"]),
  description: z.string(),
  amount: z.string(),
  currencyCode: z.string(),
  occurredOn: z.string(),
  sourceType: z.enum(dataSourceTypes),
  classification: z.string().nullable(),
  counterpartyLabel: z.string().nullable(),
  externalReference: z.string().nullable(),
  version: z.number(),
});

const responseSchema = z.object({
  entries: z.array(entrySchema),
  hasMore: z.boolean(),
  currencies: z.array(z.string()),
  fiscalYear: z.object({ start: z.string().nullable(), end: z.string().nullable() }),
  appliedPeriod: z
    .object({ start: z.string().nullable(), end: z.string().nullable() })
    .nullable(),
});

const detailSchema = z.object({
  entry: entrySchema.extend({
    revisions: z.array(
      z.object({
        id: z.string(),
        version: z.number(),
        reason: z.string(),
        createdAt: z.string(),
        beforeSnapshot: z.unknown(),
        afterSnapshot: z.unknown(),
        actor: z.object({ name: z.string() }).nullable(),
      }),
    ),
  }),
});

type Entry = z.infer<typeof entrySchema>;
type EntryType = (typeof financialEntryTypes)[number];
type FormFields = {
  entryType: EntryType;
  description: string;
  amount: string;
  currencyCode: string;
  occurredOn: string;
  sourceType: (typeof dataSourceTypes)[number];
  classification: string;
  counterpartyLabel: string;
  externalReference: string;
};

const blankForm: FormFields = {
  entryType: "REVENUE",
  description: "",
  amount: "",
  currencyCode: "AOA",
  occurredOn: "",
  sourceType: "Registos manuais",
  classification: "",
  counterpartyLabel: "",
  externalReference: "",
};

const entryLabels: Record<EntryType, string> = {
  REVENUE: "Receita",
  COST: "Custo",
  EXPENSE: "Despesa",
};

function errorMessage(error: unknown) {
  return error instanceof ApiRequestError || error instanceof Error
    ? error.message
    : "Não foi possível concluir a operação.";
}

export function FinancialWorkspace() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [currencies, setCurrencies] = useState<string[]>(["AOA"]);
  const [fiscalYear, setFiscalYear] = useState<{ start: string | null; end: string | null }>({
    start: null,
    end: null,
  });
  const [period, setPeriod] = useState({ start: "", end: "" });
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "VOIDED">("ACTIVE");
  const [form, setForm] = useState<FormFields>(blankForm);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [reason, setReason] = useState("");
  const [voiding, setVoiding] = useState<Entry | null>(null);
  const [histories, setHistories] = useState<Record<string, z.infer<typeof detailSchema>["entry"]["revisions"]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async (start = "", end = "", status = "ACTIVE") => {
    const params = new URLSearchParams({ status });
    if (start && end) {
      params.set("start", start);
      params.set("end", end);
    }
    const result = await requestJson(`/api/v1/financeiro?${params.toString()}`, responseSchema);
    setEntries(result.entries);
    setHasMore(result.hasMore);
    setCurrencies(result.currencies);
    setFiscalYear(result.fiscalYear);
    if (!start && !end && result.appliedPeriod) {
      setPeriod({
        start: result.appliedPeriod.start ?? "",
        end: result.appliedPeriod.end ?? "",
      });
    } else {
      setPeriod({ start, end });
    }
    setForm((current) =>
      result.currencies.includes(current.currencyCode)
        ? current
        : { ...current, currencyCode: result.currencies[0] ?? "AOA" },
    );
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => (active ? load() : undefined))
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  function editEntry(entry: Entry) {
    setEditing(entry);
    setVoiding(null);
    setReason("");
    setForm({
      entryType: entry.entryType,
      description: entry.description,
      amount: entry.amount,
      currencyCode: entry.currencyCode,
      occurredOn: entry.occurredOn,
      sourceType: entry.sourceType,
      classification: entry.classification ?? "",
      counterpartyLabel: entry.counterpartyLabel ?? "",
      externalReference: entry.externalReference ?? "",
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        classification: form.classification || null,
        counterpartyLabel: form.counterpartyLabel || null,
        externalReference: form.externalReference || null,
        ...(editing ? { version: editing.version, reason } : {}),
      };
      await requestJson(
        editing ? `/api/v1/financeiro/${editing.id}` : "/api/v1/financeiro",
        z.object({ entry: entrySchema }).or(z.object({ message: z.string() })),
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setForm({ ...blankForm, currencyCode: currencies[0] ?? "AOA" });
      setEditing(null);
      setReason("");
      await load(period.start, period.end, statusFilter);
      setMessage(editing ? "Registo corrigido e histórico actualizado." : "Registo financeiro guardado.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function voidEntry() {
    if (!voiding) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(
        `/api/v1/financeiro/${voiding.id}`,
        z.object({ entry: entrySchema }),
        {
          method: "DELETE",
          body: JSON.stringify({ version: voiding.version, reason }),
        },
      );
      setVoiding(null);
      setReason("");
      await load(period.start, period.end, statusFilter);
      setMessage("Registo anulado; o histórico foi preservado.");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function loadHistory(entryId: string) {
    setError("");
    try {
      const result = await requestJson(`/api/v1/financeiro/${entryId}`, detailSchema);
      setHistories((current) => ({ ...current, [entryId]: result.entry.revisions }));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  async function applyPeriod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await load(period.start, period.end, statusFilter);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Financeiro</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Registe receitas, custos e despesas como dados financeiros. Não são calculados
          indicadores nem saldos nesta etapa.
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Exercício configurado: {fiscalYear.start ?? "não definido"} a {fiscalYear.end ?? "não definido"}.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{message}</p>}

      <form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-slate-900 sm:col-span-2">
          {editing ? "Corrigir registo" : "Novo registo"}
        </h2>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Tipo
          <select
            className="min-h-11 rounded-lg border border-slate-300 px-3"
            value={form.entryType}
            onChange={(event) => setForm({ ...form, entryType: event.target.value as EntryType })}
          >
            {financialEntryTypes.map((type) => <option key={type} value={type}>{entryLabels[type]}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Data
          <input required type="date" className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.occurredOn} onChange={(event) => setForm({ ...form, occurredOn: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
          Descrição
          <input required maxLength={200} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Valor (pode ser negativo ou zero)
          <input required inputMode="decimal" placeholder="0.00" className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Moeda configurada
          <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.currencyCode} onChange={(event) => setForm({ ...form, currencyCode: event.target.value })}>
            {currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Origem dos dados
          <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value as FormFields["sourceType"] })}>
            {dataSourceTypes.map((source) => <option key={source}>{source}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Classificação (livre)
          <input maxLength={100} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.classification} onChange={(event) => setForm({ ...form, classification: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">
          Cliente/fornecedor (opcional)
          <input maxLength={120} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.counterpartyLabel} onChange={(event) => setForm({ ...form, counterpartyLabel: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
          Referência externa (opcional)
          <input maxLength={120} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.externalReference} onChange={(event) => setForm({ ...form, externalReference: event.target.value })} />
        </label>
        {editing && (
          <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">
            Motivo da correcção
            <input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button disabled={saving} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white hover:bg-green-900 disabled:opacity-60">
            {saving ? "A guardar…" : editing ? "Guardar correcção" : "Guardar registo"}
          </button>
          {editing && <button type="button" disabled={saving} onClick={() => { setEditing(null); setReason(""); setForm({ ...blankForm, currencyCode: currencies[0] ?? "AOA" }); }} className="min-h-11 rounded-lg border border-slate-300 px-4 font-semibold text-slate-700">Cancelar</button>}
        </div>
      </form>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Registos financeiros</h2>
        {hasMore && <p className="mt-2 text-sm text-amber-800">A lista apresenta os 500 registos mais recentes. Reduza o intervalo de datas para consultar os restantes.</p>}
        <form onSubmit={applyPeriod} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm text-slate-700">De<input type="date" className="min-h-10 rounded-lg border border-slate-300 px-2" value={period.start} onChange={(event) => setPeriod({ ...period, start: event.target.value })} /></label>
          <label className="grid gap-1 text-sm text-slate-700">Até<input type="date" className="min-h-10 rounded-lg border border-slate-300 px-2" value={period.end} onChange={(event) => setPeriod({ ...period, end: event.target.value })} /></label>
          <label className="grid gap-1 text-sm text-slate-700">Estado<select className="min-h-10 rounded-lg border border-slate-300 px-2" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "ACTIVE" | "VOIDED")}><option value="ACTIVE">Activos</option><option value="VOIDED">Anulados</option></select></label>
          <button disabled={loading} className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Filtrar período</button>
        </form>
        <div className="mt-4 overflow-x-auto">
          {loading ? <p className="py-4 text-sm text-slate-600">A carregar registos…</p> : entries.length === 0 ? <p className="py-4 text-sm text-slate-600">Não existem registos para o período seleccionado.</p> : (
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Data</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2">Valor</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Acções</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-3">{entry.occurredOn}</td>
                    <td className="px-3 py-3">{entryLabels[entry.entryType]}</td>
                    <td className="px-3 py-3">{entry.description}<span className="block text-xs text-slate-500">{entry.sourceType} · {entry.classification ?? "Sem classificação"} · {entry.externalReference ?? "Sem referência"}</span></td>
                    <td className="px-3 py-3 font-mono">{entry.amount} {entry.currencyCode}</td>
                    <td className="px-3 py-3">{entry.status === "ACTIVE" ? "Activo" : "Anulado"}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        {entry.status === "ACTIVE" && <button type="button" onClick={() => editEntry(entry)} className="font-semibold text-green-800 underline">Corrigir</button>}
                        {entry.status === "ACTIVE" && <button type="button" onClick={() => { setVoiding(entry); setEditing(null); setReason(""); }} className="font-semibold text-red-700 underline">Anular</button>}
                        <button type="button" onClick={() => void loadHistory(entry.id)} className="font-semibold text-slate-700 underline">Histórico</button>
                      </div>
                      {voiding?.id === entry.id && (
                        <div className="mt-2 flex gap-2">
                          <input aria-label="Motivo da anulação" minLength={3} maxLength={500} placeholder="Motivo da anulação" className="min-h-9 min-w-40 rounded border px-2" value={reason} onChange={(event) => setReason(event.target.value)} />
                          <button type="button" disabled={saving || reason.trim().length < 3} onClick={() => void voidEntry()} className="text-sm font-semibold text-red-700 underline">Confirmar</button>
                        </div>
                      )}
                      {histories[entry.id] && (
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {histories[entry.id].map((revision) => <li key={revision.id}>v{revision.version} · {new Date(revision.createdAt).toLocaleString("pt-AO")} · {revision.actor?.name ?? "Autor indisponível"} · {revision.reason}</li>)}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </section>
  );
}
