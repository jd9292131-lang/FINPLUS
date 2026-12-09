"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";
import { dataSourceTypes, treasuryAccountTypes, treasuryDirections } from "@/core/finance/schemas";

const accountSchema = z.object({
  id: z.string(),
  accountType: z.enum(treasuryAccountTypes),
  name: z.string(),
  institutionName: z.string().nullable(),
  currencyCode: z.string(),
  isActive: z.boolean(),
  version: z.number(),
});

const movementSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  direction: z.enum(treasuryDirections),
  status: z.enum(["POSTED", "VOIDED"]),
  description: z.string(),
  amount: z.string(),
  currencyCode: z.string(),
  occurredOn: z.string(),
  sourceType: z.enum(dataSourceTypes),
  externalReference: z.string().nullable(),
  version: z.number(),
  account: z.object({ id: z.string(), name: z.string(), accountType: z.enum(treasuryAccountTypes) }),
});
const movementWriteSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  direction: z.enum(treasuryDirections),
  status: z.enum(["POSTED", "VOIDED"]),
  description: z.string(),
  amount: z.string(),
  currencyCode: z.string(),
  occurredOn: z.string(),
  sourceType: z.enum(dataSourceTypes),
  externalReference: z.string().nullable(),
  version: z.number(),
});

const accountResponseSchema = z.object({
  accounts: z.array(accountSchema),
  currencies: z.array(z.string()),
  fiscalYear: z.object({ start: z.string().nullable(), end: z.string().nullable() }),
});

const movementResponseSchema = z.object({
  movements: z.array(movementSchema),
  hasMore: z.boolean(),
  appliedPeriod: z.object({ start: z.string().nullable(), end: z.string().nullable() }).nullable(),
  flowTotals: z.array(z.object({
    currencyCode: z.string(),
    inflows: z.string(),
    outflows: z.string(),
    netMovement: z.string(),
  })),
});

const detailsSchema = z.object({
  account: z.unknown().optional(),
  movement: z.unknown().optional(),
});

type Account = z.infer<typeof accountSchema>;
type Movement = z.infer<typeof movementSchema>;
type AccountForm = {
  accountType: (typeof treasuryAccountTypes)[number];
  name: string;
  institutionName: string;
  currencyCode: string;
};
type MovementForm = {
  accountId: string;
  direction: (typeof treasuryDirections)[number];
  description: string;
  amount: string;
  currencyCode: string;
  occurredOn: string;
  sourceType: (typeof dataSourceTypes)[number];
  externalReference: string;
};

const blankAccount: AccountForm = {
  accountType: "CASH",
  name: "",
  institutionName: "",
  currencyCode: "AOA",
};
const blankMovement: MovementForm = {
  accountId: "",
  direction: "INFLOW",
  description: "",
  amount: "",
  currencyCode: "AOA",
  occurredOn: "",
  sourceType: "Registos manuais",
  externalReference: "",
};

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

export function TreasuryWorkspace() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [currencies, setCurrencies] = useState(["AOA"]);
  const [fiscalYear, setFiscalYear] = useState<{ start: string | null; end: string | null }>({ start: null, end: null });
  const [appliedPeriod, setAppliedPeriod] = useState<{ start: string | null; end: string | null } | null>(null);
  const [period, setPeriod] = useState({ start: "", end: "" });
  const [statusFilter, setStatusFilter] = useState<"POSTED" | "VOIDED">("POSTED");
  const [flowTotals, setFlowTotals] = useState<z.infer<typeof movementResponseSchema>["flowTotals"]>([]);
  const [accountForm, setAccountForm] = useState<AccountForm>(blankAccount);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountReason, setAccountReason] = useState("");
  const [movementForm, setMovementForm] = useState<MovementForm>(blankMovement);
  const [editingMovement, setEditingMovement] = useState<Movement | null>(null);
  const [movementReason, setMovementReason] = useState("");
  const [voiding, setVoiding] = useState<Movement | null>(null);
  const [history, setHistory] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async (start = "", end = "", status = "POSTED") => {
    const params = new URLSearchParams({ status });
    if (start && end) {
      params.set("start", start);
      params.set("end", end);
    }
    const query = `?${params.toString()}`;
    const [accountData, movementData] = await Promise.all([
      requestJson("/api/v1/tesouraria", accountResponseSchema),
      requestJson(`/api/v1/tesouraria/movimentos${query}`, movementResponseSchema),
    ]);
    setAccounts(accountData.accounts);
    setCurrencies(accountData.currencies);
    setFiscalYear(accountData.fiscalYear);
    setMovements(movementData.movements);
    setHasMore(movementData.hasMore);
    setFlowTotals(movementData.flowTotals);
    setAppliedPeriod(movementData.appliedPeriod);
    setPeriod(movementData.appliedPeriod && !start
      ? { start: movementData.appliedPeriod.start ?? "", end: movementData.appliedPeriod.end ?? "" }
      : { start, end });
    setAccountForm((current) => ({
      ...current,
      currencyCode: accountData.currencies.includes(current.currencyCode)
        ? current.currencyCode
        : accountData.currencies[0] ?? "AOA",
    }));
    setMovementForm((current) => ({
      ...current,
      currencyCode: accountData.currencies.includes(current.currencyCode)
        ? current.currencyCode
        : accountData.currencies[0] ?? "AOA",
      accountId: current.accountId || accountData.accounts.find((account) => account.isActive)?.id || "",
    }));
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => (active ? load() : undefined))
      .catch((cause: unknown) => {
        if (active) setError(messageOf(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  function chooseAccount(account: Account) {
    setEditingAccount(account);
    setAccountReason("");
    setAccountForm({
      accountType: account.accountType,
      name: account.name,
      institutionName: account.institutionName ?? "",
      currencyCode: account.currencyCode,
    });
  }

  function chooseMovement(movement: Movement) {
    setEditingMovement(movement);
    setMovementReason("");
    setVoiding(null);
    setMovementForm({
      accountId: movement.accountId,
      direction: movement.direction,
      description: movement.description,
      amount: movement.amount,
      currencyCode: movement.currencyCode,
      occurredOn: movement.occurredOn,
      sourceType: movement.sourceType,
      externalReference: movement.externalReference ?? "",
    });
  }

  async function submitAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = editingAccount
        ? {
            name: accountForm.name,
            institutionName: accountForm.institutionName || null,
            isActive: editingAccount.isActive,
            version: editingAccount.version,
            reason: accountReason,
          }
        : {
            ...accountForm,
            institutionName: accountForm.institutionName || null,
          };
      await requestJson(
        editingAccount ? `/api/v1/tesouraria/contas/${editingAccount.id}` : "/api/v1/tesouraria",
        z.object({ account: accountSchema }),
        {
          method: editingAccount ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      setEditingAccount(null);
      setAccountReason("");
      setAccountForm({ ...blankAccount, currencyCode: currencies[0] ?? "AOA" });
      await load(period.start, period.end, statusFilter);
      setMessage(editingAccount ? "Conta actualizada; histórico preservado." : "Conta criada sem saldo inicial.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function toggleAccount(account: Account) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(`/api/v1/tesouraria/contas/${account.id}`, z.object({ account: accountSchema }), {
        method: "PATCH",
        body: JSON.stringify({
          name: account.name,
          institutionName: account.institutionName,
          isActive: !account.isActive,
          version: account.version,
          reason: account.isActive ? "Conta desactivada pelo OWNER." : "Conta reactivada pelo OWNER.",
        }),
      });
      await load(period.start, period.end, statusFilter);
      setMessage(account.isActive ? "Conta desactivada." : "Conta reactivada.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function submitMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(
        editingMovement ? `/api/v1/tesouraria/movimentos/${editingMovement.id}` : "/api/v1/tesouraria/movimentos",
        z.object({ movement: movementWriteSchema }).or(z.object({ message: z.string() })),
        {
          method: editingMovement ? "PATCH" : "POST",
          body: JSON.stringify(editingMovement
            ? {
                direction: movementForm.direction,
                description: movementForm.description,
                amount: movementForm.amount,
                currencyCode: movementForm.currencyCode,
                occurredOn: movementForm.occurredOn,
                sourceType: movementForm.sourceType,
                externalReference: movementForm.externalReference || null,
                version: editingMovement.version,
                reason: movementReason,
              }
            : {
                ...movementForm,
                externalReference: movementForm.externalReference || null,
              }),
        },
      );
      setEditingMovement(null);
      setMovementReason("");
      await load(period.start, period.end, statusFilter);
      setMessage(editingMovement ? "Movimento corrigido; histórico preservado." : "Movimento registado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function voidMovement() {
    if (!voiding) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(`/api/v1/tesouraria/movimentos/${voiding.id}`, z.object({ movement: movementWriteSchema }), {
        method: "DELETE",
        body: JSON.stringify({ version: voiding.version, reason: movementReason }),
      });
      setVoiding(null);
      setMovementReason("");
      await load(period.start, period.end, statusFilter);
      setMessage("Movimento anulado; o histórico foi preservado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function showHistory(url: string) {
    setError("");
    try {
      const result = await requestJson(url, detailsSchema);
      setHistory(result);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  async function filterPeriod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await load(period.start, period.end, statusFilter);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Tesouraria</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Registe contas de caixa/banco e movimentos efectivos. Não existe saldo inicial
          nem reconciliação bancária nesta implementação.
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Exercício configurado: {fiscalYear.start ?? "não definido"} a {fiscalYear.end ?? "não definido"}.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{message}</p>}

      <section className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={submitAccount} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">{editingAccount ? "Editar conta" : "Nova conta de tesouraria"}</h2>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Tipo
            <select disabled={Boolean(editingAccount)} className="min-h-11 rounded-lg border border-slate-300 px-3" value={accountForm.accountType} onChange={(event) => setAccountForm({ ...accountForm, accountType: event.target.value as AccountForm["accountType"] })}>
              <option value="CASH">Caixa</option><option value="BANK">Banco</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Nome da conta
            <input required maxLength={100} className="min-h-11 rounded-lg border border-slate-300 px-3" value={accountForm.name} onChange={(event) => setAccountForm({ ...accountForm, name: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Instituição (opcional)
            <input maxLength={120} className="min-h-11 rounded-lg border border-slate-300 px-3" value={accountForm.institutionName} onChange={(event) => setAccountForm({ ...accountForm, institutionName: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Moeda
            <select disabled={Boolean(editingAccount)} className="min-h-11 rounded-lg border border-slate-300 px-3" value={accountForm.currencyCode} onChange={(event) => setAccountForm({ ...accountForm, currencyCode: event.target.value })}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select>
          </label>
          {editingAccount && <label className="grid gap-1 text-sm font-medium text-slate-700">Motivo da alteração
            <input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={accountReason} onChange={(event) => setAccountReason(event.target.value)} />
          </label>}
          <div className="flex gap-2">
            <button disabled={saving} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white disabled:opacity-60">{saving ? "A guardar…" : editingAccount ? "Guardar alterações" : "Criar conta"}</button>
            {editingAccount && <button type="button" onClick={() => { setEditingAccount(null); setAccountForm(blankAccount); }} className="min-h-11 rounded-lg border px-4">Cancelar</button>}
          </div>
        </form>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Contas registadas</h2>
          {loading ? <p className="mt-3 text-sm text-slate-600">A carregar…</p> : accounts.length === 0 ? <p className="mt-3 text-sm text-slate-600">Ainda não existem contas.</p> : (
            <ul className="mt-3 divide-y divide-slate-200">
              {accounts.map((account) => <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="font-semibold text-slate-900">{account.name}</p><p className="text-sm text-slate-600">{account.accountType === "CASH" ? "Caixa" : "Banco"} · {account.institutionName ?? "Sem instituição"} · {account.currencyCode} · {account.isActive ? "Activa" : "Inactiva"}</p></div>
                <div className="flex flex-wrap gap-3 text-sm">
                  <button type="button" onClick={() => chooseAccount(account)} className="font-semibold text-green-800 underline">Editar</button>
                  <button type="button" disabled={saving} onClick={() => void toggleAccount(account)} className="font-semibold text-slate-700 underline">{account.isActive ? "Desactivar" : "Reactivar"}</button>
                  <button type="button" onClick={() => void showHistory(`/api/v1/tesouraria/contas/${account.id}`)} className="font-semibold text-slate-700 underline">Histórico</button>
                </div>
              </li>)}
            </ul>
          )}
        </section>
      </section>

      <form onSubmit={submitMovement} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-slate-900 sm:col-span-2">{editingMovement ? "Corrigir movimento" : "Registar movimento efectivo"}</h2>
        <label className="grid gap-1 text-sm font-medium text-slate-700">Conta
          <select required disabled={Boolean(editingMovement)} className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.accountId} onChange={(event) => {
            const account = accounts.find((item) => item.id === event.target.value);
            setMovementForm({ ...movementForm, accountId: event.target.value, currencyCode: account?.currencyCode ?? movementForm.currencyCode });
          }}>
            <option value="">Seleccione uma conta activa</option>
            {accounts.filter((account) => account.isActive).map((account) => <option key={account.id} value={account.id}>{account.name} · {account.currencyCode}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">Tipo de movimento
          <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.direction} onChange={(event) => setMovementForm({ ...movementForm, direction: event.target.value as MovementForm["direction"] })}><option value="INFLOW">Entrada</option><option value="OUTFLOW">Saída</option></select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">Data
          <input required type="date" className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.occurredOn} onChange={(event) => setMovementForm({ ...movementForm, occurredOn: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700">Valor (magnitude, não negativo)
          <input required inputMode="decimal" placeholder="0.00" className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.amount} onChange={(event) => setMovementForm({ ...movementForm, amount: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Descrição
          <input required maxLength={200} className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.description} onChange={(event) => setMovementForm({ ...movementForm, description: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Origem dos dados
          <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.sourceType} onChange={(event) => setMovementForm({ ...movementForm, sourceType: event.target.value as MovementForm["sourceType"] })}>{dataSourceTypes.map((source) => <option key={source}>{source}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Referência externa (opcional)
          <input maxLength={120} className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementForm.externalReference} onChange={(event) => setMovementForm({ ...movementForm, externalReference: event.target.value })} />
        </label>
        {editingMovement && <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Motivo da correcção
          <input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={movementReason} onChange={(event) => setMovementReason(event.target.value)} />
        </label>}
        <div className="flex gap-2 sm:col-span-2">
          <button disabled={saving || accounts.every((account) => !account.isActive)} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white disabled:opacity-60">{saving ? "A guardar…" : editingMovement ? "Guardar correcção" : "Registar movimento"}</button>
          {editingMovement && <button type="button" onClick={() => { setEditingMovement(null); setMovementForm(blankMovement); }} className="min-h-11 rounded-lg border px-4">Cancelar</button>}
        </div>
      </form>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Movimentos e fluxos registados</h2>
        {hasMore && <p className="mt-2 text-sm text-amber-800">A lista apresenta os 500 movimentos mais recentes. Reduza o intervalo de datas para consultar os restantes.</p>}
        <form onSubmit={filterPeriod} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm text-slate-700">De<input type="date" className="min-h-10 rounded-lg border border-slate-300 px-2" value={period.start} onChange={(event) => setPeriod({ ...period, start: event.target.value })} /></label>
          <label className="grid gap-1 text-sm text-slate-700">Até<input type="date" className="min-h-10 rounded-lg border border-slate-300 px-2" value={period.end} onChange={(event) => setPeriod({ ...period, end: event.target.value })} /></label>
          <label className="grid gap-1 text-sm text-slate-700">Estado<select className="min-h-10 rounded-lg border border-slate-300 px-2" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "POSTED" | "VOIDED")}><option value="POSTED">Registados</option><option value="VOIDED">Anulados</option></select></label>
          <button disabled={loading} className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold">Filtrar período</button>
        </form>
        {statusFilter === "POSTED" && <div className="mt-3 flex flex-wrap gap-4 text-sm">
          {flowTotals.map((total) => <p key={total.currencyCode} className="rounded-lg bg-slate-50 p-3">
            <strong>{total.currencyCode}</strong> · Entradas: {total.inflows} · Saídas: {total.outflows} · Movimento líquido: {total.netMovement}
            <span className="block text-xs text-slate-500">Fluxos do período; não representa saldo disponível.</span>
          </p>)}
        </div>}
        <p className="mt-2 text-xs text-slate-500">Período aplicado: {appliedPeriod?.start ?? "todos"} a {appliedPeriod?.end ?? "todos"}.</p>
        <div className="mt-4 overflow-x-auto">
          {loading ? <p className="py-4 text-sm text-slate-600">A carregar movimentos…</p> : movements.length === 0 ? <p className="py-4 text-sm text-slate-600">Não existem movimentos para o período seleccionado.</p> : (
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Data</th><th className="px-3 py-2">Conta</th><th className="px-3 py-2">Movimento</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2">Valor</th><th className="px-3 py-2">Estado/acções</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {movements.map((movement) => <tr key={movement.id}>
                  <td className="px-3 py-3">{movement.occurredOn}</td>
                  <td className="px-3 py-3">{movement.account.name}</td>
                  <td className="px-3 py-3">{movement.direction === "INFLOW" ? "Entrada" : "Saída"}</td>
                  <td className="px-3 py-3">{movement.description}<span className="block text-xs text-slate-500">{movement.sourceType} · {movement.externalReference ?? "Sem referência"}</span></td>
                  <td className="px-3 py-3 font-mono">{movement.amount} {movement.currencyCode}</td>
                  <td className="px-3 py-3">
                    <span>{movement.status === "POSTED" ? "Registado" : "Anulado"}</span>
                    <div className="flex flex-wrap gap-2">
                      {movement.status === "POSTED" && <button type="button" onClick={() => chooseMovement(movement)} className="font-semibold text-green-800 underline">Corrigir</button>}
                      {movement.status === "POSTED" && <button type="button" onClick={() => { setVoiding(movement); setEditingMovement(null); setMovementReason(""); }} className="font-semibold text-red-700 underline">Anular</button>}
                      <button type="button" onClick={() => void showHistory(`/api/v1/tesouraria/movimentos/${movement.id}`)} className="font-semibold text-slate-700 underline">Histórico</button>
                    </div>
                    {voiding?.id === movement.id && <div className="mt-2 flex gap-2">
                      <input aria-label="Motivo da anulação" minLength={3} maxLength={500} placeholder="Motivo da anulação" className="min-h-9 min-w-40 rounded border px-2" value={movementReason} onChange={(event) => setMovementReason(event.target.value)} />
                      <button type="button" disabled={saving || movementReason.trim().length < 3} onClick={() => void voidMovement()} className="text-sm font-semibold text-red-700 underline">Confirmar</button>
                    </div>}
                  </td>
                </tr>)}
              </tbody>
            </table>
          )}
        </div>
        {history !== null && <section className="mt-4 rounded-lg bg-slate-50 p-4">
          <div className="flex justify-between"><h3 className="font-semibold">Detalhes do histórico</h3><button type="button" onClick={() => setHistory(null)} className="text-sm underline">Fechar</button></div>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(history, null, 2)}</pre>
        </section>}
      </section>
    </section>
  );
}
