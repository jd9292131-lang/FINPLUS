"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";
import { authClient } from "@/lib/auth-client";

const sessionsSchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      createdAt: z.string(),
      expiresAt: z.string(),
      ipAddress: z.string().nullable().optional(),
      userAgent: z.string().nullable().optional(),
      current: z.boolean(),
    }),
  ),
});

type UserSession = z.infer<typeof sessionsSchema>["sessions"][number];

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function fetchSessions() {
    const result = await requestJson("/api/v1/auth/sessions", sessionsSchema);
    return result.sessions;
  }

  useEffect(() => {
    let active = true;

    fetchSessions()
      .then((result) => {
        if (active) setSessions(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar as sessões.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function revoke(session: UserSession) {
    setBusyId(session.id);
    setError("");
    setMessage("");

    try {
      if (session.current) {
        const result = await authClient.signOut();
        if (result.error) {
          throw new Error("Não foi possível terminar esta sessão.");
        }
        router.push("/entrar");
        return;
      }

      await requestJson(
        "/api/v1/auth/sessions",
        z.object({ success: z.boolean() }),
        {
          method: "DELETE",
          body: JSON.stringify({ sessionId: session.id }),
        },
      );
      setMessage("Sessão revogada.");
      setSessions(await fetchSessions());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível revogar a sessão.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Sessões
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Consulte as suas sessões activas e revogue as que já não reconhece.
        Credenciais e tokens de sessão não são apresentados.
      </p>

      {error && (
        <p aria-live="polite" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p aria-live="polite" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">
          {message}
        </p>
      )}

      <div className="mt-6 space-y-3">
        {loading ? (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            A carregar sessões…
          </p>
        ) : sessions.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            Não existem sessões activas.
          </p>
        ) : (
          sessions.map((session) => (
            <article
              className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              key={session.id}
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {session.current ? "Sessão actual" : "Outra sessão"}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Criada: {new Date(session.createdAt).toLocaleString("pt-AO")}
                </p>
                <p className="text-sm text-slate-600">
                  Expira: {new Date(session.expiresAt).toLocaleString("pt-AO")}
                </p>
                {session.userAgent && (
                  <p className="mt-1 max-w-xl truncate text-xs text-slate-500">
                    {session.userAgent}
                  </p>
                )}
              </div>
              <button
                className="min-h-10 rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"
                disabled={busyId === session.id}
                onClick={() => revoke(session)}
                type="button"
              >
                {busyId === session.id
                  ? "A revogar…"
                  : session.current
                    ? "Terminar sessão"
                    : "Revogar"}
              </button>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
