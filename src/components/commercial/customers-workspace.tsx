"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { ApiRequestError, requestJson } from "@/components/access-security/api";

const customerSchema = z.object({
  id: z.string(),
  name: z.string(),
  identificationType: z.string().nullable(),
  identificationNumber: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  classification: z.string().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]),
  version: z.number(),
  _count: z.object({ sales: z.number() }).optional(),
});
const listSchema = z.object({
  customers: z.array(customerSchema),
  hasMore: z.boolean(),
});
const detailSchema = z.object({
  customer: customerSchema.extend({
    revisions: z.array(z.object({
      id: z.string(),
      version: z.number(),
      reason: z.string(),
      createdAt: z.string(),
      beforeSnapshot: z.unknown(),
      afterSnapshot: z.unknown(),
      actor: z.object({ name: z.string() }).nullable(),
    })),
    sales: z.array(z.object({
      id: z.string(),
      occurredOn: z.string(),
      status: z.enum(["ACTIVE", "VOIDED"]),
      totalAmount: z.string(),
      currencyCode: z.string(),
      description: z.string().nullable(),
    })),
  }),
});
type Customer = z.infer<typeof customerSchema>;

function messageOf(error: unknown) {
  return error instanceof ApiRequestError ? error.message : error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

export function CustomersWorkspace() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | "ACTIVE" | "INACTIVE">("");
  const [selected, setSelected] = useState<z.infer<typeof detailSchema>["customer"] | null>(null);
  const [form, setForm] = useState({
    name: "",
    identificationType: "",
    identificationNumber: "",
    email: "",
    phone: "",
    address: "",
    classification: "",
  });
  const [editing, setEditing] = useState<Customer | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(search = query, filter = status) {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (filter) params.set("status", filter);
    const result = await requestJson(`/api/v1/clientes${params.size ? `?${params}` : ""}`, listSchema);
    setCustomers(result.customers);
  }

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => active ? load() : undefined)
      .catch((cause) => { if (active) setError(messageOf(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        ...(editing ? { version: editing.version, reason } : {}),
      };
      await requestJson(
        editing ? `/api/v1/clientes/${editing.id}` : "/api/v1/clientes",
        z.object({ customer: customerSchema }).or(z.object({ message: z.string() })),
        { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      setEditing(null);
      setReason("");
      setForm({ name: "", identificationType: "", identificationNumber: "", email: "", phone: "", address: "", classification: "" });
      await load();
      setMessage(editing ? "Cliente corrigido e histórico actualizado." : "Cliente criado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(customer: Customer) {
    setError("");
    try {
      const result = await requestJson(`/api/v1/clientes/${customer.id}`, detailSchema);
      setSelected(result.customer);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  function edit(customer: Customer) {
    setEditing(customer);
    setReason("");
    setForm({
      name: customer.name,
      identificationType: customer.identificationType ?? "",
      identificationNumber: customer.identificationNumber ?? "",
      email: customer.email ?? "",
      phone: customer.phone ?? "",
      address: customer.address ?? "",
      classification: customer.classification ?? "",
    });
  }

  async function deactivate(customer: Customer) {
    const reasonText = window.prompt("Motivo da desactivação");
    if (!reasonText || reasonText.trim().length < 3) return;
    setSaving(true);
    setError("");
    try {
      await requestJson(`/api/v1/clientes/${customer.id}`, z.object({ customer: customerSchema }), {
        method: "DELETE",
        body: JSON.stringify({ version: customer.version, reason: reasonText }),
      });
      await load();
      setMessage("Cliente desactivado; vendas e histórico foram preservados.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-green-800">MÓDULO 07 · CLIENTES</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Clientes</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Cadastro persistente, pesquisa e histórico comercial da empresa autenticada.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      <form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold sm:col-span-2">{editing ? "Editar cliente" : "Novo cliente"}</h2>
        {([
          ["name", "Nome", true],
          ["identificationType", "Tipo de identificação", false],
          ["identificationNumber", "Número de identificação", false],
          ["email", "Email", false],
          ["phone", "Telefone", false],
          ["address", "Morada", false],
          ["classification", "Classificação livre", false],
        ] as const).map(([key, label, required]) => (
          <label key={key} className="grid gap-1 text-sm font-medium text-slate-700">{label}
            <input
              required={required}
              maxLength={key === "address" ? 300 : key === "email" ? 254 : 200}
              type={key === "email" ? "email" : "text"}
              className="min-h-11 rounded-lg border border-slate-300 px-3"
              value={form[key]}
              onChange={(event) => setForm({ ...form, [key]: event.target.value })}
            />
          </label>
        ))}
        {editing && <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Motivo da correcção
          <input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>}
        <div className="flex gap-2 sm:col-span-2">
          <button disabled={saving} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white">{saving ? "A guardar…" : editing ? "Guardar" : "Criar cliente"}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setReason(""); setForm({ name: "", identificationType: "", identificationNumber: "", email: "", phone: "", address: "", classification: "" }); }} className="min-h-11 rounded-lg border px-4">Cancelar</button>}
        </div>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap gap-3">
          <input aria-label="Pesquisar clientes" placeholder="Pesquisar clientes" className="min-h-10 min-w-56 rounded-lg border border-slate-300 px-3" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select className="min-h-10 rounded-lg border border-slate-300 px-3" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
            <option value="">Todos os estados</option><option value="ACTIVE">Activos</option><option value="INACTIVE">Inactivos</option>
          </select>
          <button type="button" onClick={() => void load(query, status)} className="min-h-10 rounded-lg border border-slate-300 px-4 font-semibold">Pesquisar</button>
        </div>
        {loading ? <p className="mt-4 text-sm text-slate-600">A carregar clientes…</p> : customers.length === 0 ? <p className="mt-4 text-sm text-slate-600">Não existem clientes correspondentes.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Nome</th><th className="px-3 py-2">Identificação</th><th className="px-3 py-2">Contacto</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Acções</th></tr></thead>
              <tbody className="divide-y divide-slate-200">{customers.map((customer) => (
                <tr key={customer.id}>
                  <td className="px-3 py-3 font-medium">{customer.name}<span className="block text-xs text-slate-500">{customer.classification ?? "Sem classificação"}</span></td>
                  <td className="px-3 py-3">{customer.identificationNumber ?? "Não indicada"}<span className="block text-xs text-slate-500">{customer.identificationType ?? "Sem tipo"}</span></td>
                  <td className="px-3 py-3">{customer.email ?? "Sem email"}<span className="block text-xs text-slate-500">{customer.phone ?? "Sem telefone"}</span></td>
                  <td className="px-3 py-3">{customer.status === "ACTIVE" ? "Activo" : "Inactivo"}</td>
                  <td className="px-3 py-3"><div className="flex gap-3"><button type="button" onClick={() => void openDetail(customer)} className="font-semibold text-green-800 underline">Detalhe</button><button type="button" onClick={() => edit(customer)} className="font-semibold text-slate-700 underline">Editar</button>{customer.status === "ACTIVE" && <button type="button" onClick={() => void deactivate(customer)} className="font-semibold text-red-700 underline">Desactivar</button>}</div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      {selected && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex justify-between gap-3"><div><h2 className="text-lg font-semibold">{selected.name}</h2><p className="text-sm text-slate-600">{selected.address ?? "Sem morada"} · {selected.status === "ACTIVE" ? "Activo" : "Inactivo"}</p></div><button type="button" onClick={() => setSelected(null)} className="text-sm underline">Fechar</button></div>
          <h3 className="mt-4 font-semibold">Histórico comercial</h3>
          {selected.sales.length === 0 ? <p className="mt-2 text-sm text-slate-600">Sem vendas associadas.</p> : <ul className="mt-2 divide-y text-sm">{selected.sales.map((sale) => <li key={sale.id} className="flex justify-between py-2"><span>{sale.occurredOn} · {sale.description ?? "Venda"}</span><strong>{sale.totalAmount} {sale.currencyCode}</strong></li>)}</ul>}
          <h3 className="mt-4 font-semibold">Histórico de alterações</h3>
          {selected.revisions.length === 0 ? <p className="mt-2 text-sm text-slate-600">Sem alterações registadas.</p> : <ul className="mt-2 space-y-1 text-xs text-slate-600">{selected.revisions.map((revision) => <li key={revision.id}>v{revision.version} · {new Date(revision.createdAt).toLocaleString("pt-AO")} · {revision.actor?.name ?? "Autor indisponível"} · {revision.reason}</li>)}</ul>}
        </section>
      )}
    </section>
  );
}
