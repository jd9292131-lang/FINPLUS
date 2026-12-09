"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { ApiRequestError, requestJson } from "@/components/access-security/api";

const saleItemSchema = z.object({
  id: z.string().optional(),
  productId: z.string().nullable().optional(),
  product: z.object({ id: z.string(), name: z.string(), sku: z.string().nullable() }).nullable().optional(),
  description: z.string(),
  quantity: z.string(),
  unitPrice: z.string(),
  discount: z.string(),
  lineTotal: z.string(),
  sortOrder: z.number(),
});
const saleSchema = z.object({
  id: z.string(),
  occurredOn: z.string(),
  currencyCode: z.string(),
  status: z.enum(["ACTIVE", "VOIDED"]),
  description: z.string().nullable(),
  externalReference: z.string().nullable(),
  sourceType: z.string(),
  subtotal: z.string(),
  discountTotal: z.string(),
  totalAmount: z.string(),
  version: z.number(),
  customerId: z.string().nullable(),
  customer: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
  items: z.array(saleItemSchema),
});
const salesListSchema = z.object({
  sales: z.array(saleSchema),
  hasMore: z.boolean(),
  currencies: z.array(z.string()),
});
const customerListSchema = z.object({
  customers: z.array(z.object({
    id: z.string(),
    name: z.string(),
    status: z.enum(["ACTIVE", "INACTIVE"]),
  })),
});
const saleDetailSchema = z.object({
  sale: saleSchema.extend({
    revisions: z.array(z.object({
      id: z.string(),
      version: z.number(),
      reason: z.string(),
      createdAt: z.string(),
      beforeSnapshot: z.unknown(),
      afterSnapshot: z.unknown(),
      actor: z.object({ name: z.string() }).nullable(),
    })),
  }),
});
type Sale = z.infer<typeof saleSchema>;
type SaleLine = { productId: string; description: string; quantity: string; unitPrice: string; discount: string };

function messageOf(error: unknown) {
  return error instanceof ApiRequestError ? error.message : error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

export function SalesWorkspace() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string }>>([]);
  const [currencies, setCurrencies] = useState(["AOA"]);
  const [products, setProducts] = useState<Array<{ id: string; name: string; sku: string | null; unitPrice: string }>>([]);
  const [form, setForm] = useState({
    occurredOn: "",
    currencyCode: "AOA",
    customerId: "",
    description: "",
    externalReference: "",
    sourceType: "Registos manuais",
  });
  const [lines, setLines] = useState<SaleLine[]>([
    { productId: "", description: "", quantity: "1", unitPrice: "", discount: "0" },
  ]);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState<z.infer<typeof saleDetailSchema>["sale"] | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(search = query) {
    const params = search ? `?q=${encodeURIComponent(search)}` : "";
    const [saleResult, customerResult, productResult] = await Promise.all([
      requestJson(`/api/v1/vendas${params}`, salesListSchema),
      requestJson("/api/v1/clientes?status=ACTIVE", customerListSchema),
      requestJson("/api/v1/produtos?status=ACTIVE", z.object({ products: z.array(z.object({ id: z.string(), name: z.string(), sku: z.string().nullable(), unitPrice: z.string(), stockQuantity: z.string(), status: z.enum(["ACTIVE", "INACTIVE"]) })) })),
    ]);
    setSales(saleResult.sales);
    setCurrencies(saleResult.currencies);
    setCustomers(customerResult.customers.filter((customer) => customer.status === "ACTIVE"));
    setProducts(productResult.products);
  }

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(async () => {
        if (!active) return;
        await load();
      })
      .catch((cause) => { if (active) setError(messageOf(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function updateLine(index: number, key: keyof SaleLine, value: string) {
    setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [key]: value } : line));
  }

  function editSale(sale: Sale) {
    setEditing(sale);
    setReason("");
    setForm({
      occurredOn: sale.occurredOn,
      currencyCode: sale.currencyCode,
      customerId: sale.customerId ?? "",
      description: sale.description ?? "",
      externalReference: sale.externalReference ?? "",
      sourceType: sale.sourceType,
    });
    setLines(sale.items.map((item) => ({
      productId: item.productId ?? "",
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
    })));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        customerId: form.customerId || null,
        description: form.description || null,
        externalReference: form.externalReference || null,
        items: lines,
        ...(editing ? { version: editing.version, reason } : {}),
      };
      await requestJson(
        editing ? `/api/v1/vendas/${editing.id}` : "/api/v1/vendas",
        z.object({ sale: saleSchema }).or(z.object({ message: z.string() })),
        { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      setEditing(null);
      setReason("");
      setForm({ occurredOn: "", currencyCode: currencies[0] ?? "AOA", customerId: "", description: "", externalReference: "", sourceType: "Registos manuais" });
      setLines([{ productId: "", description: "", quantity: "1", unitPrice: "", discount: "0" }]);
      await load();
      setMessage(editing ? "Venda corrigida e histórico actualizado." : "Venda registada.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(sale: Sale) {
    setError("");
    try {
      const result = await requestJson(`/api/v1/vendas/${sale.id}`, saleDetailSchema);
      setDetail(result.sale);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  async function voidSale(sale: Sale) {
    const reasonText = window.prompt("Motivo da anulação");
    if (!reasonText || reasonText.trim().length < 3) return;
    setSaving(true);
    setError("");
    try {
      await requestJson(`/api/v1/vendas/${sale.id}`, z.object({ sale: saleSchema }), {
        method: "DELETE",
        body: JSON.stringify({ version: sale.version, reason: reasonText }),
      });
      await load();
      setMessage("Venda anulada; não foram criados movimentos financeiros ou de tesouraria.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-green-800">MÓDULO 06 · VENDAS</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Vendas</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Registo comercial persistente. Totais calculados no servidor; não cria automaticamente receitas ou recebimentos.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">{editing ? "Corrigir venda" : "Nova venda"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-slate-700">Data
            <input required type="date" className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.occurredOn} onChange={(event) => setForm({ ...form, occurredOn: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Moeda
            <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.currencyCode} onChange={(event) => setForm({ ...form, currencyCode: event.target.value })}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Cliente opcional
            <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.customerId} onChange={(event) => setForm({ ...form, customerId: event.target.value })}><option value="">Venda sem cliente associado</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700">Origem
            <select className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.sourceType} onChange={(event) => setForm({ ...form, sourceType: event.target.value })}>
              {["Excel","Software de gestão","Software contabilístico","Registos manuais","Sistema próprio","Sem sistema estruturado","Outro"].map((source) => <option key={source}>{source}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Descrição
            <input maxLength={300} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-medium text-slate-700 sm:col-span-2">Referência externa
            <input maxLength={120} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.externalReference} onChange={(event) => setForm({ ...form, externalReference: event.target.value })} />
          </label>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-semibold">Linhas da venda</h3><button type="button" onClick={() => setLines((current) => [...current, { productId: "", description: "", quantity: "1", unitPrice: "", discount: "0" }])} className="text-sm font-semibold text-green-800 underline">Adicionar linha</button></div>
          {lines.map((line, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
              <select
                aria-label={`Produto da linha ${index + 1}`}
                className="min-h-10 rounded-lg border border-slate-300 px-3"
                value={line.productId}
                onChange={(event) => {
                  const productId = event.target.value;
                  const product = products.find((candidate) => candidate.id === productId);
                  setLines((current) => current.map((candidate, lineIndex) => lineIndex === index
                    ? { ...candidate, productId, description: product?.name ?? candidate.description, unitPrice: product?.unitPrice ?? candidate.unitPrice }
                    : candidate));
                }}
              >
                <option value="">Linha sem produto associado</option>
                {products.map((product) => <option key={product.id} value={product.id}>{product.sku ? `${product.sku} — ` : ""}{product.name}</option>)}
              </select>
              <input required maxLength={200} aria-label={`Descrição da linha ${index + 1}`} placeholder="Produto ou serviço" className="min-h-10 rounded-lg border border-slate-300 px-3" value={line.description} onChange={(event) => updateLine(index, "description", event.target.value)} />
              <input required inputMode="decimal" aria-label={`Quantidade da linha ${index + 1}`} placeholder="Quantidade" className="min-h-10 rounded-lg border border-slate-300 px-3" value={line.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} />
              <input required inputMode="decimal" aria-label={`Preço da linha ${index + 1}`} placeholder="Preço unitário" className="min-h-10 rounded-lg border border-slate-300 px-3" value={line.unitPrice} onChange={(event) => updateLine(index, "unitPrice", event.target.value)} />
              <input required inputMode="decimal" aria-label={`Desconto da linha ${index + 1}`} placeholder="Desconto" className="min-h-10 rounded-lg border border-slate-300 px-3" value={line.discount} onChange={(event) => updateLine(index, "discount", event.target.value)} />
              {lines.length > 1 && <button type="button" onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="text-sm font-semibold text-red-700">Remover</button>}
            </div>
          ))}
        </div>
        {editing && <label className="grid gap-1 text-sm font-medium text-slate-700">Motivo da correcção
          <input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>}
        <div className="flex gap-2">
          <button disabled={saving} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white">{saving ? "A guardar…" : editing ? "Guardar correcção" : "Registar venda"}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setReason(""); setLines([{ productId: "", description: "", quantity: "1", unitPrice: "", discount: "0" }]); }} className="min-h-11 rounded-lg border px-4">Cancelar</button>}
        </div>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap gap-3"><input aria-label="Pesquisar vendas" placeholder="Pesquisar vendas" className="min-h-10 min-w-56 rounded-lg border border-slate-300 px-3" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="button" onClick={() => void load(query)} className="min-h-10 rounded-lg border px-4 font-semibold">Pesquisar</button></div>
        {loading ? <p className="mt-4 text-sm text-slate-600">A carregar vendas…</p> : sales.length === 0 ? <p className="mt-4 text-sm text-slate-600">Não existem vendas registadas.</p> : (
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Data</th><th className="px-3 py-2">Cliente</th><th className="px-3 py-2">Linhas</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Acções</th></tr></thead>
            <tbody className="divide-y divide-slate-200">{sales.map((sale) => <tr key={sale.id}><td className="px-3 py-3">{sale.occurredOn}</td><td className="px-3 py-3">{sale.customer?.name ?? "Sem cliente"}</td><td className="px-3 py-3">{sale.items.length}</td><td className="px-3 py-3 font-mono">{sale.totalAmount} {sale.currencyCode}</td><td className="px-3 py-3">{sale.status === "ACTIVE" ? "Activa" : "Anulada"}</td><td className="px-3 py-3"><div className="flex gap-3"><button type="button" onClick={() => void openDetail(sale)} className="font-semibold text-green-800 underline">Detalhe</button>{sale.status === "ACTIVE" && <><button type="button" onClick={() => editSale(sale)} className="font-semibold text-slate-700 underline">Editar</button><button type="button" onClick={() => void voidSale(sale)} className="font-semibold text-red-700 underline">Anular</button></>}</div></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      {detail && <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between"><h2 className="text-lg font-semibold">Detalhe da venda</h2><button type="button" onClick={() => setDetail(null)} className="text-sm underline">Fechar</button></div><p className="mt-2 text-sm text-slate-600">{detail.occurredOn} · {detail.customer?.name ?? "Sem cliente"} · {detail.sourceType}</p><div className="mt-3 space-y-2">{detail.items.map((item, index) => <p key={item.id ?? index} className="flex justify-between text-sm"><span>{item.description} · {item.quantity} × {item.unitPrice} − {item.discount}</span><strong>{item.lineTotal} {detail.currencyCode}</strong></p>)}</div><p className="mt-3 text-right font-semibold">Subtotal {detail.subtotal} · Descontos {detail.discountTotal} · Total {detail.totalAmount} {detail.currencyCode}</p><h3 className="mt-4 font-semibold">Histórico</h3>{detail.revisions.length === 0 ? <p className="mt-2 text-sm text-slate-600">Sem alterações registadas.</p> : <ul className="mt-2 space-y-1 text-xs text-slate-600">{detail.revisions.map((revision) => <li key={revision.id}>v{revision.version} · {new Date(revision.createdAt).toLocaleString("pt-AO")} · {revision.actor?.name ?? "Autor indisponível"} · {revision.reason}</li>)}</ul>}</section>}
    </section>
  );
}
