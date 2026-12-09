import Link from "next/link";

const modules = {
  "01": { title: "Acesso e Segurança", description: "Utilizadores, memberships, permissões e auditoria.", state: "Disponível" },
  "02": { title: "Onboarding e Configuração", description: "Configuração da empresa e dados iniciais.", state: "Disponível" },
  "03": { title: "Entrada e Validação de Dados", description: "Entrada manual, importação, validação e proveniência.", state: "Disponível" },
  "04": { title: "Financeiro", description: "Receitas, custos e despesas sem cálculo de KPIs.", state: "Disponível" },
  "05": { title: "Tesouraria", description: "Contas e movimentos efectivos de caixa e banco.", state: "Disponível" },
  "06": { title: "Vendas", description: "Registo, consulta, correcção e histórico de vendas.", state: "Disponível", href: "/vendas" },
  "07": { title: "Clientes", description: "Cadastro, pesquisa e histórico comercial de clientes.", state: "Disponível", href: "/clientes" },
  "08": { title: "Produtos / Stock", description: "Produtos, custos, preços e movimentos de stock.", state: "Disponível", href: "/produtos" },
  "09": { title: "Recursos Humanos", description: "Colaboradores, departamentos, funções e histórico remuneratório.", state: "Disponível", href: "/recursos-humanos" },
  "10": { title: "Diagnóstico", description: "Regras, evidências, severidade e prioridade.", state: "Em preparação" },
  "11": { title: "Recomendações", description: "Acções fundamentadas sem substituir o motor analítico.", state: "Em preparação" },
  "12": { title: "Plano de Acção", description: "Responsáveis, prazos, metas e estado.", state: "Em preparação" },
  "13": { title: "Dashboard", description: "Visão integrada da saúde empresarial.", state: "Em preparação" },
  "14": { title: "Administração / Auditoria", description: "Controlo operacional e histórico.", state: "Disponível", href: "/auditoria" },
  "15": { title: "Inteligência Artificial", description: "Assistência futura sem decisões automáticas sobre dados ou cálculos.", state: "Em preparação" },
  "16": { title: "Planeamento Estratégico", description: "Objectivos, orçamentos, previsões e metas.", state: "Em preparação" },
  "17": { title: "Financiamento e Crédito", description: "Instituições, empréstimos, prazos e prestações.", state: "Em preparação" },
  "18": { title: "Notificações e Alertas", description: "Compromissos, liquidez e desempenho.", state: "Em preparação" },
} as const;

export function generateStaticParams() {
  return Object.keys(modules).map((moduleId) => ({ moduleId }));
}

export default async function ModulePage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const module = modules[moduleId as keyof typeof modules];
  if (!module) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold">Módulo não encontrado</h1>
      </section>
    );
  }
  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-green-800">MÓDULO {moduleId}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{module.title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{module.description}</p>
        <span className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {module.state}
        </span>
      </header>
      {"href" in module && (
        <Link href={module.href} className="inline-flex min-h-11 items-center rounded-lg bg-green-800 px-4 font-semibold text-white">
          Abrir módulo
        </Link>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {["Visão geral", "Listagem", "Detalhes", "Filtros", "Histórico", "Configuração"].map((area) => (
          <article key={area} className="min-h-32 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-900">{area}</h2>
            <p className="mt-2 text-sm text-slate-500">
              {module.state === "Disponível"
                ? "Área integrada na implementação existente quando aplicável."
                : "Estrutura preparada; funcionalidades ainda em especificação ou implementação."}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
