"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { ApiRequestError, requestJson } from "@/components/access-security/api";

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string().nullable(),
  description: z.string().nullable(),
  unitCost: z.string(),
  unitPrice: z.string(),
  stockQuantity: z.string(),
  status: z.enum(["ACTIVE", "INACTIVE"]),
  version: z.number(),
});
const productListSchema = z.object({ products: z.array(productSchema), hasMore: z.boolean() });
const movementSchema = z.object({
  id: z.string(),
  occurredOn: z.string(),
  type: z.enum(["ENTRY", "EXIT", "SALE", "SALE_REVERSAL"]),
  quantity: z.string(),
  unitCost: z.string(),
  quantityBefore: z.string(),
  quantityAfter: z.string(),
  reason: z.string(),
  actor: z.object({ name: z.string() }).nullable().optional(),
});
const productDetailSchema = z.object({
  product: productSchema.extend({
    revisions: z.array(z.object({
      id: z.string(), version: z.number(), reason: z.string(), createdAt: z.string(),
      beforeSnapshot: z.unknown(), afterSnapshot: z.unknown(),
      actor: z.object({ name: z.string() }).nullable(),
    })).optional(),
  }),
  movements: z.array(movementSchema),
});

type Product = z.infer<typeof productSchema>;

function messageOf(error: unknown) {
  return error instanceof ApiRequestError ? error.message : error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

export function ProductsWorkspace() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [detail, setDetail] = useState<z.infer<typeof productDetailSchema> | null>(null);
  const [form, setForm] = useState({ name: "", sku: "", description: "", unitCost: "", unitPrice: "" });
  const [reason, setReason] = useState("");
  const [movement, setMovement] = useState({ occurredOn: "", type: "ENTRY", quantity: "", reason: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load(search = query, selectedStatus = status) {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (selectedStatus) params.set("status", selectedStatus);
    const suffix = params.size ? `?${params.toString()}` : "";
    const result = await requestJson(`/api/v1/produtos${suffix}`, productListSchema);
    setProducts(result.products);
  }

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => load()).catch((cause) => { if (active) setError(messageOf(cause)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function editProduct(product: Product) {
    setEditing(product);
    setReason("");
    setForm({
      name: product.name,
      sku: product.sku ?? "",
      description: product.description ?? "",
      unitCost: product.unitCost,
      unitPrice: product.unitPrice,
    });
  }

  async function submitProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        sku: form.sku || null,
        description: form.description || null,
        ...(editing ? { version: editing.version, reason } : {}),
      };
      await requestJson(
        editing ? `/api/v1/produtos/${editing.id}` : "/api/v1/produtos",
        z.object({ product: productSchema }).or(z.object({ message: z.string() })),
        { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      setEditing(null);
      setReason("");
      setForm({ name: "", sku: "", description: "", unitCost: "", unitPrice: "" });
      await load();
      setMessage(editing ? "Produto corrigido." : "Produto registado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(product: Product) {
    setError("");
    try {
      setDetail(await requestJson(`/api/v1/produtos/${product.id}`, productDetailSchema));
      setMovement({ occurredOn: "", type: "ENTRY", quantity: "", reason: "" });
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  async function submitMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSaving(true);
    setError("");
    try {
      await requestJson(
        `/api/v1/produtos/${detail.product.id}/movimentos`,
        z.object({ movement: movementSchema, stockQuantity: z.string() }),
        { method: "POST", body: JSON.stringify(movement) },
      );
      await openDetail(detail.product);
      await load();
      setMessage("Movimento de stock registado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  async function inactivate(product: Product) {
    const reasonText = window.prompt("Motivo da inactivação");
    if (!reasonText || reasonText.trim().length < 3) return;
    setSaving(true);
    try {
      await requestJson(`/api/v1/produtos/${product.id}`, z.object({ product: productSchema }), {
        method: "DELETE",
        body: JSON.stringify({ version: product.version, reason: reasonText }),
      });
      await load();
      setMessage("Produto inactivado.");
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-green-800">MÓDULO 08 · PRODUTOS / STOCK</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Produtos e stock</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Cadastro de produtos, custos, preços e movimentos manuais ou associados a vendas.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      <form onSubmit={submitProduct} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">{editing ? "Editar produto" : "Novo produto"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Nome<input required maxLength={200} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Código/SKU (opcional)<input maxLength={100} className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Custo unitário<input required inputMode="decimal" className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.unitCost} onChange={(event) => setForm({ ...form, unitCost: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Preço unitário<input required inputMode="decimal" className="min-h-11 rounded-lg border border-slate-300 px-3" value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">Descrição<textarea maxLength={500} className="min-h-20 rounded-lg border border-slate-300 px-3 py-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        </div>
        {editing && <label className="grid gap-1 text-sm font-medium">Motivo da correcção<input required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-slate-300 px-3" value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
        <div className="flex gap-2">
          <button disabled={saving} className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white">{saving ? "A guardar…" : editing ? "Guardar correcção" : "Registar produto"}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setReason(""); setForm({ name: "", sku: "", description: "", unitCost: "", unitPrice: "" }); }} className="min-h-11 rounded-lg border px-4">Cancelar</button>}
        </div>
      </form>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap gap-3">
          <input aria-label="Pesquisar produtos" placeholder="Pesquisar produtos" className="min-h-10 min-w-56 rounded-lg border border-slate-300 px-3" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select aria-label="Estado" className="min-h-10 rounded-lg border border-slate-300 px-3" value={status} onChange={(event) => { setStatus(event.target.value); void load(query, event.target.value); }}><option value="">Todos os estados</option><option value="ACTIVE">Activos</option><option value="INACTIVE">Inactivos</option></select>
          <button type="button" onClick={() => void load(query, status)} className="min-h-10 rounded-lg border px-4 font-semibold">Pesquisar</button>
        </div>
        {loading ? <p className="mt-4 text-sm text-slate-600">A carregar produtos…</p> : products.length === 0 ? <p className="mt-4 text-sm text-slate-600">Não existem produtos registados.</p> : (
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Produto</th><th className="px-3 py-2">Custo</th><th className="px-3 py-2">Preço</th><th className="px-3 py-2">Stock</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Acções</th></tr></thead>
            <tbody className="divide-y divide-slate-200">{products.map((product) => <tr key={product.id}><td className="px-3 py-3">{product.sku ? `${product.sku} · ` : ""}{product.name}</td><td className="px-3 py-3 font-mono">{product.unitCost}</td><td className="px-3 py-3 font-mono">{product.unitPrice}</td><td className="px-3 py-3 font-mono">{product.stockQuantity}</td><td className="px-3 py-3">{product.status === "ACTIVE" ? "Activo" : "Inactivo"}</td><td className="px-3 py-3"><div className="flex gap-3"><button type="button" onClick={() => void openDetail(product)} className="font-semibold text-green-800 underline">Detalhe</button>{product.status === "ACTIVE" && <><button type="button" onClick={() => editProduct(product)} className="font-semibold text-slate-700 underline">Editar</button><button type="button" onClick={() => void inactivate(product)} className="font-semibold text-red-700 underline">Inactivar</button></>}</div></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      {detail && <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex justify-between"><h2 className="text-lg font-semibold">Detalhe do produto</h2><button type="button" onClick={() => setDetail(null)} className="text-sm underline">Fechar</button></div>
        <p className="mt-2 text-sm text-slate-600">{detail.product.sku ? `${detail.product.sku} · ` : ""}{detail.product.name}</p>
        <p className="mt-1 text-sm text-slate-600">Stock actual: <strong>{detail.product.stockQuantity}</strong></p>
        {detail.product.status === "ACTIVE" && <form onSubmit={submitMovement} className="mt-4 grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-4">
          <label className="grid gap-1 text-sm">Data<input required type="date" className="min-h-10 rounded-lg border border-slate-300 px-3" value={movement.occurredOn} onChange={(event) => setMovement({ ...movement, occurredOn: event.target.value })} /></label>
          <label className="grid gap-1 text-sm">Tipo<select className="min-h-10 rounded-lg border border-slate-300 px-3" value={movement.type} onChange={(event) => setMovement({ ...movement, type: event.target.value as "ENTRY" | "EXIT" })}><option value="ENTRY">Entrada</option><option value="EXIT">Saída</option></select></label>
          <label className="grid gap-1 text-sm">Quantidade<input required inputMode="decimal" className="min-h-10 rounded-lg border border-slate-300 px-3" value={movement.quantity} onChange={(event) => setMovement({ ...movement, quantity: event.target.value })} /></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Motivo<input required minLength={3} maxLength={500} className="min-h-10 rounded-lg border border-slate-300 px-3" value={movement.reason} onChange={(event) => setMovement({ ...movement, reason: event.target.value })} /></label>
          <button disabled={saving} className="min-h-10 self-end rounded-lg bg-green-800 px-4 font-semibold text-white">{saving ? "A guardar…" : "Registar movimento"}</button>
        </form>}
        <h3 className="mt-5 font-semibold">Histórico de stock</h3>
        {detail.movements.length === 0 ? <p className="mt-2 text-sm text-slate-600">Sem movimentos registados.</p> : <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Data</th><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Quantidade</th><th className="px-3 py-2">Saldo</th><th className="px-3 py-2">Motivo</th></tr></thead><tbody className="divide-y divide-slate-200">{detail.movements.map((item) => <tr key={item.id}><td className="px-3 py-3">{item.occurredOn}</td><td className="px-3 py-3">{{ ENTRY: "Entrada", EXIT: "Saída", SALE: "Venda", SALE_REVERSAL: "Reversão de venda" }[item.type]}</td><td className="px-3 py-3 font-mono">{item.quantity}</td><td className="px-3 py-3 font-mono">{item.quantityBefore} → {item.quantityAfter}</td><td className="px-3 py-3">{item.reason}</td></tr>)}</tbody></table></div>}
      </section>}
    </section>
  );
}
