import { headers } from "next/headers";
import { authErrorResponse } from "@/core/auth/guards";
import { TenantContextError, getTenantContext } from "@/core/tenancy";
import { SignOutButton } from "@/components/access-security/sign-out-button";
import { prisma } from "@/lib/prisma";

const platformLinks = [
  { href: "/dashboard", label: "Resumo" },
  { href: "/sessoes", label: "Sessões" },
];

const ownerLinks = [
  { href: "/onboarding", label: "Configurar empresa" },
  { href: "/dados", label: "Entrada de dados" },
  { href: "/financeiro", label: "Financeiro" },
  { href: "/tesouraria", label: "Tesouraria" },
  { href: "/vendas", label: "Vendas" },
  { href: "/clientes", label: "Clientes" },
  { href: "/produtos", label: "Produtos / Stock" },
  { href: "/recursos-humanos", label: "Recursos Humanos" },
  { href: "/empresa", label: "Minha empresa" },
  { href: "/utilizadores", label: "Utilizadores" },
  { href: "/configuracoes", label: "Acessos" },
  { href: "/permissoes", label: "Permissões" },
  { href: "/auditoria", label: "Auditoria" },
  { href: "/modulos/08", label: "Produtos / Stock" },
  { href: "/modulos/09", label: "Motor de KPIs" },
  { href: "/modulos/10", label: "Diagnóstico" },
  { href: "/modulos/11", label: "Recomendações" },
  { href: "/modulos/12", label: "Plano de Acção" },
  { href: "/modulos/13", label: "Dashboard integrado" },
  { href: "/modulos/15", label: "Inteligência Artificial" },
  { href: "/modulos/16", label: "Planeamento Estratégico" },
  { href: "/modulos/17", label: "Financiamento e Crédito" },
  { href: "/modulos/18", label: "Notificações e Alertas" },
];

export default async function PlatformLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const requestHeaders = await headers();
  let tenant;

  try {
    tenant = await getTenantContext(
      new Request("http://localhost:3000/private", {
        headers: requestHeaders,
      }),
    );
  } catch (error) {
    if (error instanceof TenantContextError) {
      const response = authErrorResponse(error);
      const body = response ? await response.json() : null;
      const message =
        error.code === "UNAUTHENTICATED"
          ? "Inicie sessão para aceder à área empresarial."
          : body?.error ?? "Não foi possível validar o acesso empresarial.";

      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
          <section className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-slate-900">
              Área empresarial indisponível
            </h1>
            <p className="mt-3 text-sm text-slate-600">{message}</p>
            <a
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-green-800 px-5 py-3 text-sm font-semibold text-white hover:bg-green-900"
              href="/entrar"
            >
              Ir para entrar
            </a>
          </section>
        </main>
      );
    }

    throw error;
  }

  let enabledModules = new Set<string>();
  if (tenant.membership.role === "OWNER") {
    const modules = await prisma.companyModule.findMany({
      where: { companyId: tenant.companyId, enabled: true },
      select: { moduleName: true },
    });
    enabledModules = new Set(modules.map((module) => module.moduleName));
  }
  const links =
    tenant.membership.role === "OWNER"
      ? [
          ...platformLinks,
          ...ownerLinks.filter(
            (link) =>
              (link.href !== "/financeiro" || enabledModules.has("Financeiro")) &&
              (link.href !== "/tesouraria" || enabledModules.has("Tesouraria")) &&
              (link.href !== "/vendas" || enabledModules.has("Vendas")) &&
              (link.href !== "/clientes" || enabledModules.has("Clientes")) &&
              (link.href !== "/produtos" || enabledModules.has("Stock")) &&
              (link.href !== "/recursos-humanos" || enabledModules.has("RH")) &&
              (link.href !== "/modulos/08" || enabledModules.has("Stock")) &&
              (link.href !== "/modulos/09" || enabledModules.has("RH")),
          ),
        ]
      : platformLinks;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <a
              className="text-sm font-bold tracking-[0.25em] text-green-800"
              href="/dashboard"
            >
              FINPLUS
            </a>
            <p className="mt-1 text-sm text-slate-600">
              {tenant.company.name} · {tenant.membership.role}
            </p>
          </div>
          <SignOutButton />
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_1fr]">
        <nav
          aria-label="Navegação empresarial"
          className="flex gap-2 overflow-x-auto lg:flex-col"
        >
          {links.map((link) => (
            <a
              className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-white hover:text-green-900"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
