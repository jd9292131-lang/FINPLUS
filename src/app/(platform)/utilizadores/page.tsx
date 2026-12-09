"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";

const membershipsSchema = z.object({
  memberships: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"]),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
      user: z.object({
        id: z.string(),
        name: z.string(),
        email: z.string(),
        emailVerified: z.boolean(),
      }),
    }),
  ),
});

type Membership = z.infer<typeof membershipsSchema>["memberships"][number];

export default function UsersPage() {
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;

    requestJson("/api/v1/utilizadores", membershipsSchema)
      .then(({ memberships: result }) => {
        if (active) setMemberships(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os utilizadores.",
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

  function updateMembershipDraft(
    id: string,
    changes: Partial<Pick<Membership, "role" | "status">>,
  ) {
    setMemberships((current) =>
      current.map((membership) =>
        membership.id === id ? { ...membership, ...changes } : membership,
      ),
    );
    setMessage("");
  }

  async function saveMembership(membership: Membership) {
    setSavingId(membership.id);
    setError("");
    setMessage("");

    try {
      await requestJson(
        `/api/v1/utilizadores/${encodeURIComponent(membership.id)}`,
        z.object({ membership: z.unknown() }),
        {
          method: "PATCH",
          body: JSON.stringify({
            role: membership.role,
            status: membership.status,
          }),
        },
      );
      setMessage(`Associação de ${membership.user.name} actualizada.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível actualizar a associação.",
      );
    } finally {
      setSavingId("");
    }
  }

  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Utilizadores e associações
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Consulte e actualize apenas memberships da empresa autenticada. A
        associação OWNER não pode ser alterada.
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

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-5 text-sm text-slate-600">A carregar utilizadores…</p>
        ) : memberships.length === 0 ? (
          <p className="p-5 text-sm text-slate-600">
            Ainda não existem associações empresariais.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {memberships.map((membership) => {
              const isOwner = membership.role === "OWNER";
              return (
                <li
                  className="grid gap-4 p-5 lg:grid-cols-[1fr_180px_180px_auto]"
                  key={membership.id}
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {membership.user.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {membership.user.email}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {membership.user.emailVerified
                        ? "Email verificado"
                        : "Email por verificar"}
                    </p>
                  </div>
                  <label className="text-sm text-slate-700">
                    Papel
                    <select
                      className="mt-1 block min-h-10 w-full rounded-lg border border-slate-300 px-2"
                      disabled={isOwner}
                      onChange={(event) =>
                        updateMembershipDraft(membership.id, {
                          role: event.target.value as Membership["role"],
                        })
                      }
                      value={membership.role}
                    >
                      <option value="OWNER">OWNER</option>
                      <option value="ADMIN">ADMIN</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="EMPLOYEE">EMPLOYEE</option>
                    </select>
                  </label>
                  <label className="text-sm text-slate-700">
                    Estado
                    <select
                      className="mt-1 block min-h-10 w-full rounded-lg border border-slate-300 px-2"
                      disabled={isOwner}
                      onChange={(event) =>
                        updateMembershipDraft(membership.id, {
                          status: event.target.value as Membership["status"],
                        })
                      }
                      value={membership.status}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </label>
                  <div className="flex items-end">
                    <button
                      className="min-h-10 w-full rounded-lg bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={isOwner || savingId === membership.id}
                      onClick={() => saveMembership(membership)}
                      type="button"
                    >
                      {isOwner
                        ? "OWNER protegido"
                        : savingId === membership.id
                          ? "A guardar…"
                          : "Guardar"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Criação de novos utilizadores e convites estão indisponíveis até existir
        um protocolo de activação aprovado para operação offline. Não são
        criadas contas fictícias.
      </p>
    </section>
  );
}
