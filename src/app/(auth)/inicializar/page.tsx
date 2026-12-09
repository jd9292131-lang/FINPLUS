"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

export default function InitialSetupPage() {
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const ownerPassword = String(formData.get("ownerPassword") ?? "");
    const passwordConfirmation = String(
      formData.get("passwordConfirmation") ?? "",
    );

    if (ownerPassword !== passwordConfirmation) {
      setMessage("As palavras-passe não coincidem.");
      setIsSubmitting(false);
      return;
    }

    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          companyName: formData.get("companyName"),
          ownerName: formData.get("ownerName"),
          ownerEmail: formData.get("ownerEmail"),
          ownerPassword,
        }),
      });
      const body = (await response.json()) as { error?: string };

      if (!response.ok) {
        setMessage(
          response.status === 409
            ? "O FINPLUS já foi inicializado."
            : body.error ?? "Não foi possível inicializar o FINPLUS.",
        );
        return;
      }

      setIsSuccess(true);
      setMessage("Empresa configurada. Já pode entrar com a conta OWNER.");
    } catch {
      setMessage("Não foi possível contactar o FINPLUS. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link
          className="text-sm font-semibold tracking-[0.25em] text-green-800"
          href="/"
        >
          FINPLUS
        </Link>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
          Configuração inicial
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Crie a empresa e a conta OWNER. O modo de permissões inicial é SIMPLE.
        </p>

        {isSuccess ? (
          <Link
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-green-800 px-5 py-3 text-sm font-semibold text-white hover:bg-green-900"
            href="/entrar"
          >
            Ir para entrar
          </Link>
        ) : (
          <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-sm font-medium text-slate-800"
                htmlFor="companyName"
              >
                Nome da empresa
              </label>
              <input
                autoComplete="organization"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
                id="companyName"
                maxLength={160}
                minLength={2}
                name="companyName"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-sm font-medium text-slate-800"
                htmlFor="ownerName"
              >
                Nome do OWNER
              </label>
              <input
                autoComplete="name"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
                id="ownerName"
                maxLength={120}
                minLength={2}
                name="ownerName"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-sm font-medium text-slate-800"
                htmlFor="ownerEmail"
              >
                Email do OWNER
              </label>
              <input
                autoComplete="email"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
                id="ownerEmail"
                maxLength={254}
                name="ownerEmail"
                required
                type="email"
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-sm font-medium text-slate-800"
                htmlFor="ownerPassword"
              >
                Palavra-passe
              </label>
              <input
                autoComplete="new-password"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
                id="ownerPassword"
                maxLength={128}
                minLength={8}
                name="ownerPassword"
                required
                type="password"
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-sm font-medium text-slate-800"
                htmlFor="passwordConfirmation"
              >
                Confirmar palavra-passe
              </label>
              <input
                autoComplete="new-password"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20"
                id="passwordConfirmation"
                maxLength={128}
                minLength={8}
                name="passwordConfirmation"
                required
                type="password"
              />
            </div>
            <button
              className="sm:col-span-2 inline-flex min-h-11 items-center justify-center rounded-lg bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "A configurar…" : "Criar empresa e OWNER"}
            </button>
          </form>
        )}

        {message && (
          <p aria-live="polite" className="mt-4 text-sm text-slate-700">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}
