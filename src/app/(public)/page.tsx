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
          <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-900">
            Plataforma em desenvolvimento
          </span>
        </div>
      </section>
    </main>
  );
}
