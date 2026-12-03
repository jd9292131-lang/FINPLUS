import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="text-center">
        <p className="text-sm font-semibold tracking-widest text-green-800">
          ERRO 404
        </p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">
          Página não encontrada
        </h1>
        <p className="mt-3 text-slate-600">
          A página que procuras não existe ou foi movida.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-lg bg-green-800 px-5 py-3 font-medium text-white hover:bg-green-900"
        >
          Voltar ao início
        </Link>
      </section>
    </main>
  );
}
