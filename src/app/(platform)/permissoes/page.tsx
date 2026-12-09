"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { requestJson } from "@/components/access-security/api";

const permissionSchema = z.object({
  id: z.string(),
  moduleCode: z.string(),
  action: z.enum([
    "view",
    "create",
    "update",
    "delete",
    "approve",
    "export",
    "manage",
  ]),
});

const permissionsResponseSchema = z.object({
  permissionMode: z.enum(["SIMPLE", "ADVANCED"]).nullable(),
  permissions: z.array(permissionSchema),
  roleGrants: z.array(
    z.object({
      role: z.enum(["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"]),
      permissionId: z.string(),
      enabled: z.boolean(),
    }),
  ),
  membershipOverrides: z.array(
    z.object({
      membershipId: z.string(),
      permissionId: z.string(),
      allowed: z.boolean(),
      membership: z.object({
        id: z.string(),
        role: z.enum(["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"]),
        status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
        user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
      }),
      permission: z.object({
        id: z.string(),
        moduleCode: z.string(),
        action: z.string(),
      }),
    }),
  ),
});

const membersResponseSchema = z.object({
  memberships: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["OWNER", "ADMIN", "MANAGER", "EMPLOYEE"]),
      status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
      user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
    }),
  ),
});

type Permission = z.infer<typeof permissionSchema>;
type PermissionData = z.infer<typeof permissionsResponseSchema>;
type Membership = z.infer<typeof membersResponseSchema>["memberships"][number];
const manageableRoles = ["ADMIN", "MANAGER", "EMPLOYEE"] as const;

export default function PermissionsPage() {
  const [data, setData] = useState<PermissionData | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function fetchData() {
    return Promise.all([
      requestJson("/api/v1/acesso/permissoes", permissionsResponseSchema),
      requestJson("/api/v1/utilizadores", membersResponseSchema),
    ]);
  }

  async function loadData() {
    const [permissionsResult, membersResult] = await fetchData();
    setData(permissionsResult);
    setMemberships(membersResult.memberships);
  }

  useEffect(() => {
    let active = true;

    fetchData()
      .then(([permissionsResult, membersResult]) => {
        if (active) {
          setData(permissionsResult);
          setMemberships(membersResult.memberships);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar as permissões.",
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

  async function updateRoleGrant(
    role: (typeof manageableRoles)[number],
    permission: Permission,
    enabled: boolean,
  ) {
    const key = `${role}:${permission.id}`;
    setSaving(key);
    setError("");
    setMessage("");

    try {
      await requestJson(
        "/api/v1/acesso/permissoes/papeis",
        z.object({ roleGrant: z.unknown() }),
        {
          method: "PUT",
          body: JSON.stringify({ role, permissionId: permission.id, enabled }),
        },
      );
      await loadData();
      setMessage("Permissão do papel actualizada.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível actualizar a permissão.",
      );
    } finally {
      setSaving("");
    }
  }

  async function updateOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
      const form = event.currentTarget;
      const formData = new FormData(form);
    const membershipId = String(formData.get("membershipId") ?? "");
    const permissionId = String(formData.get("permissionId") ?? "");
    const allowed = formData.get("allowed") === "true";
    setSaving("override");
    setError("");
    setMessage("");

    try {
      await requestJson(
        "/api/v1/acesso/permissoes/overrides",
        z.object({ override: z.unknown() }),
        {
          method: "PUT",
          body: JSON.stringify({ membershipId, permissionId, allowed }),
        },
      );
      await loadData();
      form.reset();
      setMessage("Excepção individual actualizada.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível actualizar o override.",
      );
    } finally {
      setSaving("");
    }
  }

  const eligibleMemberships = memberships.filter(
    (membership) => membership.role !== "OWNER",
  );

  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Permissões avançadas
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Configure grants por papel e overrides para memberships existentes. O
        OWNER conserva acesso total, sem depender desta matriz.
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

      {loading ? (
        <p className="mt-6 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          A carregar catálogo e permissões…
        </p>
      ) : data?.permissionMode !== "ADVANCED" ? (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
          A gestão de grants está disponível apenas no modo ADVANCED. Altere o
          modo na página de acessos se a empresa precisar desta configuração.
        </p>
      ) : data.permissions.length === 0 ? (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
          O catálogo de permissões está vazio. Os códigos dos módulos e as
          operações efectivamente aplicáveis ainda não foram aprovados e
          semeados; esta interface não inventa permissões.
        </p>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Permissão existente</th>
                  {manageableRoles.map((role) => (
                    <th className="px-4 py-3 font-semibold" key={role}>
                      {role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.permissions.map((permission) => (
                  <tr key={permission.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {permission.moduleCode} · {permission.action}
                    </td>
                    {manageableRoles.map((role) => {
                      const enabled =
                        data.roleGrants.find(
                          (grant) =>
                            grant.permissionId === permission.id &&
                            grant.role === role,
                        )?.enabled ?? false;
                      const key = `${role}:${permission.id}`;
                      return (
                        <td className="px-4 py-3" key={role}>
                          <label className="inline-flex items-center gap-2">
                            <input
                              aria-label={`${role} ${permission.moduleCode} ${permission.action}`}
                              checked={enabled}
                              disabled={saving === key}
                              onChange={(event) =>
                                updateRoleGrant(
                                  role,
                                  permission,
                                  event.target.checked,
                                )
                              }
                              type="checkbox"
                            />
                            <span className="sr-only">
                              {enabled ? "Permitido" : "Negado"}
                            </span>
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Excepção individual
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Uma excepção individual prevalece sobre o grant do papel.
            </p>
            <form
              className="mt-4 grid gap-4 sm:grid-cols-2"
              onSubmit={updateOverride}
            >
              <label className="text-sm font-medium text-slate-700">
                Membership
                <select
                  className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
                  name="membershipId"
                  required
                >
                  {eligibleMemberships.map((membership) => (
                    <option key={membership.id} value={membership.id}>
                      {membership.user.name} · {membership.role}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Permissão
                <select
                  className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
                  name="permissionId"
                  required
                >
                  {data.permissions.map((permission) => (
                    <option key={permission.id} value={permission.id}>
                      {permission.moduleCode} · {permission.action}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Resultado
                <select
                  className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3"
                  defaultValue="true"
                  name="allowed"
                >
                  <option value="true">Permitir</option>
                  <option value="false">Negar</option>
                </select>
              </label>
              <button
                className="min-h-11 self-end rounded-lg bg-green-800 px-4 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
                disabled={
                  saving === "override" ||
                  eligibleMemberships.length === 0 ||
                  data.permissions.length === 0
                }
                type="submit"
              >
                {saving === "override" ? "A guardar…" : "Guardar excepção"}
              </button>
            </form>
          </section>

          {data.membershipOverrides.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold text-slate-900">
                Excepções configuradas
              </h2>
              <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {data.membershipOverrides.map((override) => (
                  <li
                    className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
                    key={`${override.membershipId}:${override.permissionId}`}
                  >
                    <span className="font-medium text-slate-900">
                      {override.membership.user.name} ·{" "}
                      {override.permission.moduleCode} ·{" "}
                      {override.permission.action}
                    </span>
                    <span
                      className={
                        override.allowed
                          ? "text-green-800"
                          : "text-red-800"
                      }
                    >
                      {override.allowed ? "Permitido" : "Negado"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
