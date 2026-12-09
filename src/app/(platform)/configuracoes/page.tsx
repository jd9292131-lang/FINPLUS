"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";

const settingsSchema = z.object({
  settings: z.object({
    companyId: z.string(),
    permissionMode: z.enum(["SIMPLE", "ADVANCED"]),
    updatedAt: z.string(),
  }),
});

export default function AccessSettingsPage() {
  const [mode, setMode] = useState<"SIMPLE" | "ADVANCED">("SIMPLE");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    requestJson("/api/v1/acesso/settings", settingsSchema)
      .then(({ settings }) => {
        if (active) setMode(settings.permissionMode);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar as definições.",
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

  async function saveMode() {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await requestJson("/api/v1/acesso/settings", settingsSchema, {
        method: "PATCH",
        body: JSON.stringify({ permissionMode: mode }),
      });
      setMessage(`Modo ${mode} guardado.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível guardar o modo.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Configuração de acessos
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        O modo SIMPLE é adequado a uma empresa operada apenas pelo OWNER. No
        modo ADVANCED, os restantes papéis dependem de grants e overrides.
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

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <label className="block text-sm font-medium text-slate-800" htmlFor="mode">
          Modo de permissões
        </label>
        <select
          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-3 sm:max-w-sm"
          disabled={loading}
          id="mode"
          onChange={(event) =>
            setMode(event.target.value as "SIMPLE" | "ADVANCED")
          }
          value={mode}
        >
          <option value="SIMPLE">SIMPLE</option>
          <option value="ADVANCED">ADVANCED</option>
        </select>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          O OWNER mantém acesso total nos dois modos. A activação de ADVANCED
          não concede permissões automaticamente aos outros papéis.
        </p>
        <button
          className="mt-5 min-h-11 rounded-lg bg-green-800 px-5 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
          disabled={loading || saving}
          onClick={saveMode}
          type="button"
        >
          {saving ? "A guardar…" : "Guardar modo"}
        </button>
      </div>
    </section>
  );
}
