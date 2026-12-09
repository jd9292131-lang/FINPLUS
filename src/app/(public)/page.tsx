export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-16">
      <section className="w-full max-w-3xl text-center">
        <p className="mb-5 text-sm font-semibold tracking-[0.3em] text-green-800">
          FINPLUS
        </p>

        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
          Decisões financeiras mais claras.
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-600">
          Uma plataforma de diagnóstico económico-financeiro concebida
          para apoiar a gestão e o desenvolvimento das micro e pequenas
          empresas.
        </p>

        <div className="mt-10">
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-green-800 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
              href="/entrar"
            >
              Entrar
            </a>
            <a
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
              href="/inicializar"
            >
              Configurar empresa
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
