"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      const result = await authClient.signIn.email({ email, password });

      if (result.error) {
        setMessage("Email ou palavra-passe inválidos.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setMessage("Não foi possível iniciar sessão. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link
          className="text-sm font-semibold tracking-[0.25em] text-green-800"
          href="/"
        >
          FINPLUS
        </Link>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
          Entrar na sua conta
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Aceda com as credenciais da sua conta empresarial.
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-800"
              htmlFor="email"
            >
              Email
            </label>
            <input
              autoComplete="email"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
              id="email"
              name="email"
              required
              type="email"
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-800"
              htmlFor="password"
            >
              Palavra-passe
            </label>
            <input
              autoComplete="current-password"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
              id="password"
              name="password"
              required
              type="password"
            />
          </div>
          <button
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "A validar…" : "Entrar"}
          </button>
        </form>

        {message && (
          <p aria-live="polite" className="mt-4 text-sm text-slate-700">
            {message}
          </p>
        )}

        <p className="mt-6 text-sm text-slate-600">
          Ainda não configurou o FINPLUS?{" "}
          <Link className="font-semibold text-green-800 underline" href="/inicializar">
            Configurar empresa
          </Link>
        </p>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          A recuperação de palavra-passe depende da definição de um fluxo seguro
          compatível com a operação offline.
        </p>
      </section>
    </main>
  );
}
