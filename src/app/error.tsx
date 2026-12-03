"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="max-w-md text-center">
        <h1 className="text-2xl font-bold text-slate-900">
          Ocorreu um erro
        </h1>
        <p className="mt-3 text-slate-600">
          Não foi possível concluir esta operação. Tenta novamente.
        </p>
        <button
          onClick={() => reset()}
          className="mt-6 rounded-lg bg-green-800 px-5 py-3 font-medium text-white hover:bg-green-900"
        >
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
