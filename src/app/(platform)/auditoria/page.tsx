"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";

const auditEventsSchema = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      eventType: z.string(),
      result: z.string(),
      createdAt: z.string(),
      metadata: z.unknown().nullable().optional(),
      user: z
        .object({ id: z.string(), name: z.string(), email: z.string() })
        .nullable(),
    }),
  ),
});

type AuditEvent = z.infer<typeof auditEventsSchema>["events"][number];

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    requestJson("/api/v1/auditoria", auditEventsSchema)
      .then(({ events: result }) => {
        if (active) setEvents(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar a auditoria.",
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

  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Eventos de segurança
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Registos da empresa autenticada, ordenados do mais recente. São
        apresentados no máximo 100 eventos.
      </p>

      {error && (
        <p aria-live="polite" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-5 text-sm text-slate-600">A carregar eventos…</p>
        ) : events.length === 0 ? (
          <p className="p-5 text-sm text-slate-600">
            Ainda não existem eventos de segurança registados.
          </p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Data/hora</th>
                <th className="px-4 py-3 font-semibold">Evento</th>
                <th className="px-4 py-3 font-semibold">Resultado</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {events.map((event) => (
                <tr key={event.id}>
                  <td className="px-4 py-3">
                    {new Date(event.createdAt).toLocaleString("pt-AO")}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {event.eventType}
                  </td>
                  <td className="px-4 py-3">{event.result}</td>
                  <td className="px-4 py-3">
                    {event.user?.name ?? "Utilizador indisponível"}
                  </td>
                  <td className="px-4 py-3">
                    {event.metadata == null ? (
                      "Sem detalhes"
                    ) : (
                      <details>
                        <summary className="cursor-pointer font-medium text-green-800">
                          Consultar
                        </summary>
                        <pre className="mt-2 max-w-xl overflow-x-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-3 text-xs">
                          {JSON.stringify(event.metadata, null, 2)}
                        </pre>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
