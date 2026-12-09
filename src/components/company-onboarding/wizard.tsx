"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { z } from "zod";
import {
  companyDataSourceTypes,
  companyDataTypes,
  companyModuleNames,
  dataAvailabilityStatuses,
  onboardingSteps,
  type OnboardingStep,
} from "@/core/company-onboarding";
import { requestJson } from "@/components/access-security/api";

const onboardingResponseSchema = z.object({
  company: z.object({
    id: z.string(),
    tradeName: z.string(),
    legalName: z.string().nullable(),
    taxNumber: z.string().nullable(),
    entityType: z.string().nullable(),
    activityStartDate: z.string().nullable(),
    logoDataUrl: z.string().nullable(),
    website: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    employeeCount: z.number().nullable(),
    annualTurnover: z.string().nullable(),
    totalAssets: z.string().nullable(),
    sizeClassification: z.string().nullable(),
    status: z.enum([
      "DRAFT",
      "ONBOARDING",
      "CONFIGURADA",
      "AGUARDA_DADOS",
      "ACTIVA",
    ]),
  }),
  activities: z.array(
    z.object({
      id: z.string(),
      sector: z.string(),
      activityName: z.string(),
      classificationCode: z.string().nullable(),
      isPrimary: z.boolean(),
    }),
  ),
  location: z
    .object({
      province: z.string().nullable(),
      municipality: z.string().nullable(),
      commune: z.string().nullable(),
      address: z.string().nullable(),
    })
    .nullable(),
  settings: z.object({
    primaryCurrency: z.string(),
    secondaryCurrencies: z.array(z.string()),
    fiscalYearStart: z.string().nullable(),
    fiscalYearEnd: z.string().nullable(),
    timezone: z.string().nullable(),
  }),
  modules: z.array(
    z.object({ moduleName: z.string(), enabled: z.boolean() }),
  ),
  sources: z.array(
    z.object({
      sourceType: z.string(),
      description: z.string().nullable(),
    }),
  ),
  availability: z.array(
    z.object({
      dataType: z.string(),
      status: z.enum(dataAvailabilityStatuses),
    }),
  ),
  goals: z.array(
    z.object({
      id: z.string(),
      indicatorLabel: z.string(),
      targetValue: z.string(),
      period: z.string(),
      startDate: z.string(),
      endDate: z.string(),
      status: z.string().nullable(),
    }),
  ),
  memberships: z.array(
    z.object({
      id: z.string(),
      role: z.string(),
      status: z.string(),
      user: z.object({ name: z.string(), email: z.string() }),
    }),
  ),
  onboarding: z.object({
    currentStep: z.enum(onboardingSteps),
    completedSteps: z.array(z.enum(onboardingSteps)),
    completionPercentage: z.number().int().min(0).max(100),
    completedAt: z.string().nullable(),
  }),
});

type OnboardingData = z.infer<typeof onboardingResponseSchema>;
type ActivityDraft = {
  sector: string;
  activityName: string;
  classificationCode: string;
  isPrimary: boolean;
};
type GoalDraft = {
  indicatorLabel: string;
  targetValue: string;
  period: string;
  startDate: string;
  endDate: string;
  status: string;
};

const stepLabels: Record<OnboardingStep, string> = {
  IDENTIFICATION: "Identificação",
  ACTIVITY: "Actividade",
  DIMENSION: "Dimensão",
  LOCATION: "Localização",
  FINANCIAL: "Configuração financeira",
  MODULES: "Módulos",
  DATA_SOURCES: "Fontes de dados",
  DATA_AVAILABILITY: "Disponibilidade",
  GOALS: "Metas",
  USERS: "Utilizadores",
  REVIEW: "Revisão",
};

const statusLabels: Record<OnboardingData["company"]["status"], string> = {
  DRAFT: "Rascunho",
  ONBOARDING: "Configuração em curso",
  CONFIGURADA: "Configurada",
  AGUARDA_DADOS: "Aguarda dados",
  ACTIVA: "Activa",
};

const statusLabelsData = {
  NA: "N/A — não se aplica",
  SEM_DADOS: "SEM DADOS — aplica-se, ainda sem dados",
  COM_DADOS: "COM DADOS — existem dados disponíveis",
} as const;

const fieldClass =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/20";
const labelClass = "block text-sm font-medium text-slate-800";

function dateValue(value: string | null) {
  return value ? value.slice(0, 10) : "";
}

function text(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalNumber(value: string) {
  return value === "" ? null : Number(value);
}

function emptyGoal(): GoalDraft {
  return {
    indicatorLabel: "",
    targetValue: "",
    period: "",
    startDate: "",
    endDate: "",
    status: "",
  };
}

export function CompanyOnboardingWizard({
  mode,
}: {
  mode: "onboarding" | "company";
}) {
  const [data, setData] = useState<OnboardingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  const [activities, setActivities] = useState<ActivityDraft[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [availability, setAvailability] = useState<Record<string, string>>({});
  const [goals, setGoals] = useState<GoalDraft[]>([]);
  const [logoDataUrl, setLogoDataUrl] = useState("");
  const operationInProgress = useRef(false);

  async function loadData(showLoading = true) {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const result = await requestJson(
        "/api/v1/empresa/onboarding",
        onboardingResponseSchema,
      );
      setData(result);
      setActivities(
        result.activities.map((activity) => ({
          sector: activity.sector,
          activityName: activity.activityName,
          classificationCode: activity.classificationCode ?? "",
          isPrimary: activity.isPrimary,
        })),
      );
      setSelectedSources(result.sources.map((source) => source.sourceType));
      setAvailability(
        Object.fromEntries(
          result.availability.map((item) => [item.dataType, item.status]),
        ),
      );
      setGoals(
        result.goals.map((goal) => ({
          indicatorLabel: goal.indicatorLabel,
          targetValue: goal.targetValue,
          period: goal.period,
          startDate: dateValue(goal.startDate),
          endDate: dateValue(goal.endDate),
          status: goal.status ?? "",
        })),
      );
      setLogoDataUrl(result.company.logoDataUrl ?? "");
      setVersion((previous) => previous + 1);
      setIsDirty(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar o onboarding.",
      );
      throw cause;
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    requestJson("/api/v1/empresa/onboarding", onboardingResponseSchema)
      .then((result) => {
        if (!active) return;
        setData(result);
        setActivities(
          result.activities.map((activity) => ({
            sector: activity.sector,
            activityName: activity.activityName,
            classificationCode: activity.classificationCode ?? "",
            isPrimary: activity.isPrimary,
          })),
        );
        setSelectedSources(result.sources.map((source) => source.sourceType));
        setAvailability(
          Object.fromEntries(
            result.availability.map((item) => [item.dataType, item.status]),
          ),
        );
        setGoals(
          result.goals.map((goal) => ({
            indicatorLabel: goal.indicatorLabel,
            targetValue: goal.targetValue,
            period: goal.period,
            startDate: dateValue(goal.startDate),
            endDate: dateValue(goal.endDate),
            status: goal.status ?? "",
          })),
        );
        setLogoDataUrl(result.company.logoDataUrl ?? "");
        setIsDirty(false);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar o onboarding.",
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

  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty]);

  async function selectStep(step: OnboardingStep) {
    if (data?.onboarding.currentStep === step) return;
    if (operationInProgress.current) return;
    if (
      isDirty &&
      !window.confirm(
        "Existem alterações por guardar. Pretende descartá-las e mudar de etapa?",
      )
    ) {
      return;
    }

    operationInProgress.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(
        "/api/v1/empresa/onboarding",
        z.object({
          currentStep: z.enum(onboardingSteps),
          completedSteps: z.array(z.enum(onboardingSteps)),
          completionPercentage: z.number(),
        }),
        { method: "PATCH", body: JSON.stringify({ currentStep: step }) },
      );
      await loadData(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível abrir esta etapa.",
      );
    } finally {
      operationInProgress.current = false;
      setSaving(false);
    }
  }

  async function saveStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || operationInProgress.current) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const step = data.onboarding.currentStep;
    let payload: unknown;

    switch (step) {
      case "IDENTIFICATION":
        payload = {
          tradeName: text(formData.get("tradeName")),
          legalName: text(formData.get("legalName")),
          taxNumber: text(formData.get("taxNumber")),
          entityType: text(formData.get("entityType")),
          activityStartDate: text(formData.get("activityStartDate")),
          logoDataUrl: logoDataUrl || null,
          website: text(formData.get("website")),
          email: text(formData.get("email")),
          phone: text(formData.get("phone")),
        };
        break;
      case "ACTIVITY":
        payload = { activities };
        break;
      case "DIMENSION":
        payload = {
          employeeCount: optionalNumber(text(formData.get("employeeCount"))),
          annualTurnover: text(formData.get("annualTurnover")) || null,
          totalAssets: text(formData.get("totalAssets")) || null,
          sizeClassification: text(formData.get("sizeClassification")),
        };
        break;
      case "LOCATION":
        payload = {
          province: text(formData.get("province")),
          municipality: text(formData.get("municipality")),
          commune: text(formData.get("commune")),
          address: text(formData.get("address")),
        };
        break;
      case "FINANCIAL":
        payload = {
          primaryCurrency: text(formData.get("primaryCurrency")).toUpperCase(),
          secondaryCurrencies: text(formData.get("secondaryCurrencies"))
            .split(",")
            .map((currency) => currency.trim().toUpperCase())
            .filter(Boolean),
          fiscalYearStart: text(formData.get("fiscalYearStart")) || null,
          fiscalYearEnd: text(formData.get("fiscalYearEnd")) || null,
          timezone: text(formData.get("timezone")),
        };
        break;
      case "MODULES":
        payload = {
          modules: companyModuleNames.map((moduleName) => ({
            moduleName,
            enabled: formData.getAll("modules").includes(moduleName),
          })),
        };
        break;
      case "DATA_SOURCES":
        payload = {
          sources: selectedSources.map((sourceType) => ({
            sourceType,
            description:
              sourceType === "Outro"
                ? text(formData.get("otherDescription"))
                : data.sources.find((source) => source.sourceType === sourceType)
                    ?.description ?? "",
          })),
        };
        break;
      case "DATA_AVAILABILITY":
        payload = {
          availability: companyDataTypes.map((dataType) => ({
            dataType,
            status: text(formData.get(`availability:${dataType}`)),
          })),
        };
        break;
      case "GOALS":
        payload = {
          goals: goals
            .filter((goal) => goal.indicatorLabel || goal.targetValue)
            .map((goal) => ({
              ...goal,
              status: goal.status || null,
            })),
        };
        break;
      case "USERS":
        payload = {};
        break;
      case "REVIEW":
        return;
    }

    operationInProgress.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await requestJson(
        `/api/v1/empresa/onboarding/${step}`,
        z.object({
          currentStep: z.enum(onboardingSteps),
          completedSteps: z.array(z.enum(onboardingSteps)),
          completionPercentage: z.number(),
        }),
        { method: "PUT", body: JSON.stringify(payload) },
      );
      setIsDirty(false);
      await loadData(false);
      setMessage(`${stepLabels[step]} guardada.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível guardar esta etapa.",
      );
    } finally {
      operationInProgress.current = false;
      setSaving(false);
    }
  }

  async function confirmOnboarding() {
    if (operationInProgress.current) return;
    operationInProgress.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await requestJson(
        "/api/v1/empresa/onboarding/confirmar",
        z.object({
          success: z.boolean(),
          status: z.string(),
          completionPercentage: z.number(),
        }),
        { method: "POST", body: JSON.stringify({}) },
      );
      await loadData(false);
      setMessage(
        result.status === "AGUARDA_DADOS"
          ? "Configuração confirmada. A empresa está pronta para receber dados."
          : "Configuração confirmada.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível confirmar a configuração.",
      );
    } finally {
      operationInProgress.current = false;
      setSaving(false);
    }
  }

  async function chooseLogo(file: File | undefined) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 1_000_000
    ) {
      setError("O logótipo deve ser PNG, JPEG ou WebP até 1 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setLogoDataUrl(typeof reader.result === "string" ? reader.result : "");
      setError("");
    };
    reader.onerror = () => setError("Não foi possível ler o ficheiro de logótipo.");
    reader.readAsDataURL(file);
  }

  if (loading) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        A carregar dados guardados…
      </p>
    );
  }

  if (!data) {
    return (
      <section>
        <h1 className="text-3xl font-bold text-slate-900">
          Não foi possível abrir o onboarding
        </h1>
        {error && (
          <p aria-live="polite" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <button
          className="mt-4 rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white"
          onClick={() => void loadData().catch(() => undefined)}
          type="button"
        >
          Tentar novamente
        </button>
      </section>
    );
  }

  const step = data.onboarding.currentStep;
  const completed = new Set(data.onboarding.completedSteps);
  const isReview = step === "REVIEW";

  function field(
    label: string,
    name: string,
    defaultValue: string,
    options: {
      type?: string;
      required?: boolean;
      hint?: string;
      step?: string;
    } = {},
  ) {
    return (
      <label className={labelClass} key={name}>
        {label}
        <input
          className={fieldClass}
          defaultValue={defaultValue}
          name={name}
          required={options.required}
          step={options.step}
          type={options.type ?? "text"}
        />
        {options.hint && (
          <span className="mt-1 block text-xs font-normal text-slate-500">
            {options.hint}
          </span>
        )}
      </label>
    );
  }

  function sectionForm(content: ReactNode) {
    return (
      <form
        className="space-y-5"
        key={`${step}-${version}`}
        onChange={() => setIsDirty(true)}
        onSubmit={saveStep}
      >
        {content}
        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5">
          <button
            className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-50"
            disabled={saving || step === "IDENTIFICATION"}
            onClick={(event) => {
              event.preventDefault();
              const previous = onboardingSteps[
                Math.max(onboardingSteps.indexOf(step) - 1, 0)
              ];
              void selectStep(previous);
            }}
            type="button"
          >
            Voltar
          </button>
          <button
            className="min-h-11 rounded-lg bg-green-800 px-5 text-sm font-semibold text-white disabled:opacity-50"
            disabled={saving}
            type="submit"
          >
            {saving ? "A guardar…" : "Guardar e continuar"}
          </button>
        </div>
      </form>
    );
  }

  function reviewRow(label: string, value: string) {
    return (
      <div className="grid gap-1 border-b border-slate-100 py-3 sm:grid-cols-[190px_1fr]" key={label}>
        <dt className="text-sm font-medium text-slate-500">{label}</dt>
        <dd className="text-sm text-slate-900">{value || "Não informado"}</dd>
      </div>
    );
  }

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-green-800">
            MÓDULO 02 · COMP-02
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {mode === "company" ? "Minha empresa" : "Configuração da empresa"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Configure a empresa existente. O progresso e os dados são guardados
            localmente e podem ser retomados.
          </p>
        </div>
        <span className="rounded-full bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-900">
          {statusLabels[data.company.status]}
        </span>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-slate-800">Progresso guardado</span>
          <span className="font-semibold text-green-900">
            {data.onboarding.completionPercentage}%
          </span>
        </div>
        <progress
          aria-label="Progresso do onboarding"
          className="mt-3 h-2 w-full accent-green-800"
          max={100}
          value={data.onboarding.completionPercentage}
        />
        <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {onboardingSteps.map((item, index) => (
            <li key={item}>
              <button
                aria-current={step === item ? "step" : undefined}
                className={`min-h-10 w-full rounded-lg px-2 py-2 text-left text-xs font-medium ${
                  step === item
                    ? "bg-green-800 text-white"
                    : completed.has(item)
                      ? "bg-green-50 text-green-900"
                      : "bg-slate-50 text-slate-600"
                }`}
                disabled={saving}
                onClick={() => void selectStep(item)}
                type="button"
              >
                {index + 1}. {stepLabels[item]}
              </button>
            </li>
          ))}
        </ol>
      </div>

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

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
        <h2 className="mb-5 text-xl font-semibold text-slate-900">
          {stepLabels[step]}
        </h2>

        {step === "IDENTIFICATION" &&
          sectionForm(
            <div className="grid gap-4 sm:grid-cols-2">
              {field("Nome comercial", "tradeName", data.company.tradeName, {
                required: true,
              })}
              {field("Razão social", "legalName", data.company.legalName ?? "", {
                hint: "A obrigatoriedade depende da natureza jurídica, ainda não parametrizada.",
              })}
              {field("NIF", "taxNumber", data.company.taxNumber ?? "", {
                hint: "Sem validação fiscal oficial inventada.",
              })}
              {field("Tipo de entidade", "entityType", data.company.entityType ?? "", {
                required: true,
                hint: "Texto livre enquanto não existir catálogo validado.",
              })}
              {field(
                "Data de início da actividade",
                "activityStartDate",
                dateValue(data.company.activityStartDate),
                { type: "date", required: true },
              )}
              {field("Website", "website", data.company.website ?? "", {
                type: "url",
              })}
              {field("Email empresarial", "email", data.company.email ?? "", {
                type: "email",
              })}
              {field("Telefone", "phone", data.company.phone ?? "", {
                type: "tel",
              })}
              <label className={labelClass}>
                Logótipo opcional (PNG, JPEG ou WebP; até 1 MB)
                <input
                  accept="image/png,image/jpeg,image/webp"
                  className={fieldClass}
                  onChange={(event) => void chooseLogo(event.target.files?.[0])}
                  type="file"
                />
                {logoDataUrl && (
                  <Image
                    alt="Pré-visualização do logótipo empresarial"
                    className="mt-3 h-16 max-w-48 object-contain"
                    height={64}
                    src={logoDataUrl}
                    unoptimized
                    width={192}
                  />
                )}
              </label>
              {logoDataUrl && (
                <button
                  className="text-sm font-semibold text-red-800 sm:col-span-2"
                  onClick={() => {
                    setLogoDataUrl("");
                    setIsDirty(true);
                  }}
                  type="button"
                >
                  Remover logótipo
                </button>
              )}
            </div>,
          )}

        {step === "ACTIVITY" &&
          sectionForm(
            <div className="space-y-4">
              <p className="text-sm leading-6 text-slate-600">
                Não existe catálogo oficial validado. Registe descrições e,
                quando conhecido, o código oficial aplicável.
              </p>
              {activities.map((activity, index) => (
                <div
                  className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2"
                  key={`${index}-${activity.isPrimary}`}
                >
                  <label className={labelClass}>
                    Tipo
                    <select
                      className={fieldClass}
                      onChange={(event) => {
                        const primary = event.target.value === "primary";
                        setActivities((current) => {
                          if (primary) {
                            return current.map((item, itemIndex) => ({
                              ...item,
                              isPrimary: itemIndex === index,
                            }));
                          }
                          if (current.length === 1) return current;

                          const existingPrimaryIndex = current.findIndex(
                            (candidate, candidateIndex) =>
                              candidate.isPrimary && candidateIndex !== index,
                          );
                          const replacementPrimaryIndex =
                            existingPrimaryIndex >= 0
                              ? existingPrimaryIndex
                              : current.findIndex(
                                  (_, candidateIndex) =>
                                    candidateIndex !== index,
                                );
                          return current.map((item, itemIndex) => ({
                            ...item,
                            isPrimary: itemIndex === replacementPrimaryIndex,
                          }));
                        });
                      }}
                      value={activity.isPrimary ? "primary" : "secondary"}
                    >
                      <option value="primary">Principal</option>
                      <option value="secondary">Secundária</option>
                    </select>
                  </label>
                  <label className={labelClass}>
                    Sector
                    <input
                      className={fieldClass}
                      onChange={(event) =>
                        setActivities((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, sector: event.target.value }
                              : item,
                          ),
                        )
                      }
                      value={activity.sector}
                    />
                  </label>
                  <label className={labelClass}>
                    Actividade
                    <input
                      className={fieldClass}
                      onChange={(event) =>
                        setActivities((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, activityName: event.target.value }
                              : item,
                          ),
                        )
                      }
                      value={activity.activityName}
                    />
                  </label>
                  <label className={labelClass}>
                    Código oficial, se conhecido
                    <input
                      className={fieldClass}
                      onChange={(event) =>
                        setActivities((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  classificationCode: event.target.value,
                                }
                              : item,
                          ),
                        )
                      }
                      value={activity.classificationCode}
                    />
                  </label>
                  <button
                    className="justify-self-start text-sm font-semibold text-red-800 disabled:opacity-40"
                    disabled={activities.length === 1}
                    onClick={() =>
                      {
                        setIsDirty(true);
                        setActivities((current) => {
                          const removed = current[index];
                          const remaining = current.filter(
                            (_, itemIndex) => itemIndex !== index,
                          );
                          if (removed?.isPrimary && remaining.length > 0) {
                            remaining[0] = {
                              ...remaining[0],
                              isPrimary: true,
                            };
                          }
                          return remaining;
                        });
                      }
                    }
                    type="button"
                  >
                    Remover actividade
                  </button>
                </div>
              ))}
              <button
                className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
                onClick={() => {
                  setIsDirty(true);
                  setActivities((current) => [
                    ...current,
                    {
                      sector: "",
                      activityName: "",
                      classificationCode: "",
                      isPrimary: current.length === 0,
                    },
                  ]);
                }}
                type="button"
              >
                Adicionar actividade secundária
              </button>
            </div>,
          )}

        {step === "DIMENSION" &&
          sectionForm(
            <div>
              <p className="mb-4 text-sm leading-6 text-slate-600">
                Deixe sem valor quando a informação ainda não estiver
                disponível. Um campo vazio não é convertido em zero.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {field(
                  "Número de trabalhadores",
                  "employeeCount",
                  data.company.employeeCount?.toString() ?? "",
                  { type: "number" },
                )}
                {field(
                  "Volume de negócios",
                  "annualTurnover",
                  data.company.annualTurnover ?? "",
                  { type: "number", step: "any" },
                )}
                {field(
                  "Activos",
                  "totalAssets",
                  data.company.totalAssets ?? "",
                  { type: "number", step: "any" },
                )}
                {field(
                  "Classificação oficial, se aplicável",
                  "sizeClassification",
                  data.company.sizeClassification ?? "",
                )}
              </div>
            </div>,
          )}

        {step === "LOCATION" &&
          sectionForm(
            <div className="grid gap-4 sm:grid-cols-2">
              {field("Província", "province", data.location?.province ?? "")}
              {field("Município", "municipality", data.location?.municipality ?? "")}
              {field("Comuna", "commune", data.location?.commune ?? "")}
              {field("Endereço", "address", data.location?.address ?? "")}
              <p className="text-sm text-slate-500 sm:col-span-2">
                Campos livres: não há catálogo administrativo oficial validado.
              </p>
            </div>,
          )}

        {step === "FINANCIAL" &&
          sectionForm(
            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                "Moeda principal",
                "primaryCurrency",
                data.settings.primaryCurrency || "AOA",
                { required: true, hint: "AOA é a predefinição; o código não é convertido." },
              )}
              {field(
                "Moedas secundárias (separadas por vírgula)",
                "secondaryCurrencies",
                data.settings.secondaryCurrencies.join(", "),
              )}
              {field(
                "Início do exercício",
                "fiscalYearStart",
                dateValue(data.settings.fiscalYearStart),
                { type: "date", required: true },
              )}
              {field(
                "Fim do exercício",
                "fiscalYearEnd",
                dateValue(data.settings.fiscalYearEnd),
                { type: "date", required: true },
              )}
              {field(
                "Timezone",
                "timezone",
                data.settings.timezone ?? "",
                { hint: "Use um identificador timezone suportado pelo servidor." },
              )}
              <p className="text-sm text-slate-500 sm:col-span-2">
                Exercício financeiro e período de análise do Dashboard são
                conceitos diferentes. Não são feitas conversões cambiais.
              </p>
            </div>,
          )}

        {step === "MODULES" &&
          sectionForm(
            <div>
              <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                Esta selecção guarda a configuração da empresa; não activa
                funcionalidades de módulos que ainda não estejam implementados.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {companyModuleNames.map((moduleName) => (
                  <label
                    className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm"
                    key={moduleName}
                  >
                    <input
                      defaultChecked={
                        data.modules.find(
                          (module) => module.moduleName === moduleName,
                        )?.enabled ?? false
                      }
                      name="modules"
                      type="checkbox"
                      value={moduleName}
                    />
                    {moduleName}
                  </label>
                ))}
              </div>
            </div>,
          )}

        {step === "DATA_SOURCES" &&
          sectionForm(
            <div>
              <p className="mb-4 text-sm text-slate-600">
                Seleccione as fontes actualmente utilizadas. “Outro” exige uma
                descrição.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {companyDataSourceTypes.map((sourceType) => (
                  <label
                    className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm"
                    key={sourceType}
                  >
                    <input
                      checked={selectedSources.includes(sourceType)}
                      onChange={(event) =>
                        setSelectedSources((current) =>
                          event.target.checked
                            ? [...current, sourceType]
                            : current.filter((item) => item !== sourceType),
                        )
                      }
                      type="checkbox"
                    />
                    {sourceType}
                  </label>
                ))}
              </div>
              {selectedSources.includes("Outro") &&
                field(
                  "Descreva a fonte",
                  "otherDescription",
                  data.sources.find((source) => source.sourceType === "Outro")
                    ?.description ?? "",
                  { required: true },
                )}
            </div>,
          )}

        {step === "DATA_AVAILABILITY" &&
          sectionForm(
            <div className="space-y-3">
              <p className="mb-4 text-sm text-slate-600">
                “N/A”, “SEM DADOS” e “COM DADOS” são estados distintos.
              </p>
              {companyDataTypes.map((dataType) => (
                <label
                  className="grid gap-2 border-b border-slate-100 pb-3 text-sm sm:grid-cols-[1fr_2fr] sm:items-center"
                  key={dataType}
                >
                  <span className="font-medium text-slate-800">{dataType}</span>
                  <select
                    className={fieldClass}
                    defaultValue={availability[dataType] ?? ""}
                    name={`availability:${dataType}`}
                    required
                  >
                    <option disabled value="">
                      Seleccione um estado
                    </option>
                    {dataAvailabilityStatuses.map((status) => (
                      <option key={status} value={status}>
                        {statusLabelsData[status]}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>,
          )}

        {step === "GOALS" &&
          sectionForm(
            <div className="space-y-4">
              <p className="text-sm leading-6 text-slate-600">
                As metas são objectivos empresariais, não benchmarks. Não
                existem códigos KPI validados no catálogo; use uma descrição
                sem inventar códigos ou fórmulas.
              </p>
              {goals.map((goal, index) => (
                <div
                  className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2"
                  key={index}
                >
                  {(
                    [
                      ["Indicador/descrição", "indicatorLabel"],
                      ["Valor-alvo", "targetValue"],
                      ["Período", "period"],
                      ["Início", "startDate"],
                      ["Fim", "endDate"],
                      ["Estado (texto livre)", "status"],
                    ] as const
                  ).map(([label, key]) => (
                    <label className={labelClass} key={key}>
                      {label}
                      <input
                        className={fieldClass}
                        onChange={(event) =>
                          setGoals((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, [key]: event.target.value }
                                : item,
                            ),
                          )
                        }
                        type={
                          key === "startDate" || key === "endDate"
                            ? "date"
                            : key === "targetValue"
                              ? "number"
                              : "text"
                        }
                        step={key === "targetValue" ? "any" : undefined}
                        value={goal[key]}
                      />
                    </label>
                  ))}
                  <button
                    className="justify-self-start text-sm font-semibold text-red-800"
                    onClick={() => {
                      setIsDirty(true);
                      setGoals((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      );
                    }}
                    type="button"
                  >
                    Remover meta
                  </button>
                </div>
              ))}
              <button
                className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
                onClick={() => {
                  setIsDirty(true);
                  setGoals((current) => [...current, emptyGoal()]);
                }}
                type="button"
              >
                Adicionar meta
              </button>
            </div>,
          )}

        {step === "USERS" &&
          sectionForm(
            <div>
              <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">
                O OWNER já está associado. A associação de colaboradores é
                opcional e aguarda o fluxo de convites do Módulo 01; não são
                criados utilizadores fictícios.
              </p>
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                {data.memberships.map((membership) => (
                  <li
                    className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:justify-between"
                    key={membership.id}
                  >
                    <span className="font-medium text-slate-900">
                      {membership.user.name} · {membership.user.email}
                    </span>
                    <span className="text-slate-600">
                      {membership.role} · {membership.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>,
          )}

        {isReview && (
          <div className="space-y-5">
            <dl className="divide-y divide-slate-100">
              {reviewRow("Nome comercial", data.company.tradeName)}
              {reviewRow("Razão social", data.company.legalName ?? "")}
              {reviewRow("NIF", data.company.taxNumber ?? "")}
              {reviewRow("Tipo de entidade", data.company.entityType ?? "")}
              {reviewRow("Website", data.company.website ?? "")}
              {reviewRow("Email empresarial", data.company.email ?? "")}
              {reviewRow("Telefone", data.company.phone ?? "")}
              {reviewRow(
                "Logótipo",
                data.company.logoDataUrl ? "Configurado" : "",
              )}
              {reviewRow(
                "Início da actividade",
                dateValue(data.company.activityStartDate),
              )}
              {reviewRow(
                "Actividades",
                data.activities
                  .map(
                    (activity) =>
                      `${activity.isPrimary ? "Principal: " : "Secundária: "}${activity.activityName} (${activity.sector})${activity.classificationCode ? ` · ${activity.classificationCode}` : ""}`,
                  )
                  .join("; "),
              )}
              {reviewRow(
                "Dimensão",
                [
                  data.company.employeeCount === null
                    ? ""
                    : `${data.company.employeeCount} trabalhadores`,
                  data.company.annualTurnover
                    ? `volume de negócios ${data.company.annualTurnover}`
                    : "",
                  data.company.totalAssets
                    ? `activos ${data.company.totalAssets}`
                    : "",
                  data.company.sizeClassification ?? "",
                ]
                  .filter(Boolean)
                  .join("; "),
              )}
              {reviewRow(
                "Localização",
                [
                  data.location?.province,
                  data.location?.municipality,
                  data.location?.commune,
                  data.location?.address,
                ]
                  .filter(Boolean)
                  .join(", "),
              )}
              {reviewRow(
                "Exercício financeiro",
                `${dateValue(data.settings.fiscalYearStart)} — ${dateValue(data.settings.fiscalYearEnd)}`,
              )}
              {reviewRow(
                "Moeda principal",
                `${data.settings.primaryCurrency}${
                  data.settings.secondaryCurrencies.length
                    ? `; secundárias: ${data.settings.secondaryCurrencies.join(", ")}`
                    : ""
                }`,
              )}
              {reviewRow("Timezone", data.settings.timezone ?? "")}
              {reviewRow(
                "Módulos configurados",
                data.modules.some((module) => module.enabled)
                  ? data.modules
                      .filter((module) => module.enabled)
                      .map((module) => module.moduleName)
                      .join(", ")
                  : "Nenhum módulo seleccionado",
              )}
              {reviewRow(
                "Fontes de dados",
                data.sources
                  .map((source) =>
                    source.description
                      ? `${source.sourceType}: ${source.description}`
                      : source.sourceType,
                  )
                  .join(", "),
              )}
              {reviewRow(
                "Disponibilidade dos dados",
                data.availability
                  .map(
                    (item) =>
                      `${item.dataType}: ${statusLabelsData[item.status]}`,
                  )
                  .join("; "),
              )}
              {reviewRow(
                "Metas",
                data.goals.length > 0
                  ? data.goals
                      .map((goal) => `${goal.indicatorLabel}: ${goal.targetValue}`)
                      .join("; ")
                  : "Sem metas definidas",
              )}
              {reviewRow(
                "Utilizadores associados",
                data.memberships
                  .map(
                    (membership) =>
                      `${membership.user.name} (${membership.role} · ${membership.status})`,
                  )
                  .join(", "),
              )}
            </dl>
            <p className="rounded-lg bg-blue-50 p-3 text-sm leading-6 text-blue-950">
              A confirmação muda o estado para AGUARDA_DADOS. A empresa não
              passa automaticamente a ACTIVA; a suficiência de dados pertence
              ao Módulo 03.
            </p>
            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5">
              <button
                className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
                disabled={saving}
                onClick={() => void selectStep("GOALS")}
                type="button"
              >
                Voltar à configuração
              </button>
              <button
                className="min-h-11 rounded-lg bg-green-800 px-5 text-sm font-semibold text-white disabled:opacity-50"
                disabled={
                  saving ||
                  data.onboarding.completionPercentage !== 100 ||
                  Boolean(
                    data.onboarding.completedAt &&
                      (data.company.status === "AGUARDA_DADOS" ||
                        data.company.status === "ACTIVA"),
                  )
                }
                onClick={() => void confirmOnboarding()}
                type="button"
              >
                {saving
                  ? "A confirmar…"
                  : data.onboarding.completedAt &&
                      (data.company.status === "AGUARDA_DADOS" ||
                        data.company.status === "ACTIVA")
                    ? "Configuração confirmada"
                    : "Confirmar configuração"}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-3 text-sm">
        <Link
          className="font-semibold text-green-800 underline"
          href="/dashboard"
        >
          Voltar ao resumo
        </Link>
      </div>
    </section>
  );
}
