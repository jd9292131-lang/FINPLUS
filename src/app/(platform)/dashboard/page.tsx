import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTenantContext } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const requestHeaders = await headers();
  const tenant = await getTenantContext(
    new Request("http://localhost:3000/dashboard", {
      headers: requestHeaders,
    }),
  );
  const company = await prisma.company.findUniqueOrThrow({
    where: { id: tenant.companyId },
    select: { status: true },
  });

  if (
    tenant.membership.role === "OWNER" &&
    ["DRAFT", "ONBOARDING", "CONFIGURADA"].includes(company.status)
  ) {
    redirect("/onboarding");
  }

  return (
    <section>
      <p className="text-sm font-semibold text-green-800">MÓDULO 01</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
        Acesso e segurança
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Contexto empresarial autenticado. As operações protegidas validam a
        membership e as permissões no servidor.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-medium text-slate-500">Empresa</h2>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {tenant.company.name}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Identificador {tenant.companyId}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-medium text-slate-500">
            Acesso empresarial
          </h2>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {tenant.membership.role} · {tenant.membership.status}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Modo {tenant.permissionMode}
          </p>
        </article>
      </div>
      {tenant.membership.role === "OWNER" && (
        <p className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-950">
          No modo SIMPLE, o OWNER pode utilizar os módulos disponíveis sem
          criar outros utilizadores. A gestão avançada só atribui permissões
          que existam no catálogo desta empresa.
        </p>
      )}
    </section>
  );
}
