import { z } from "zod";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  activitySchema,
  calculateCompletionPercentage,
  dataAvailabilitySchema,
  dataSourcesSchema,
  dimensionSchema,
  financialSchema,
  goalsSchema,
  identificationSchema,
  locationSchema,
  modulesSchema,
  nextOnboardingStep,
  onboardingSteps,
  requiredOnboardingSteps,
  toDateOnly,
  usersStepSchema,
  type OnboardingStep,
} from "@/core/company-onboarding";
import { withOnboardingTransactionLock } from "@/core/company-onboarding/transaction";
import type { TenantContext } from "@/core/tenancy";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type EditableStep = Exclude<OnboardingStep, "REVIEW">;
type SaveOperation = (tx: Prisma.TransactionClient) => Promise<boolean>;

const editableSteps = onboardingSteps.filter(
  (step): step is EditableStep => step !== "REVIEW",
);
const requiredSteps = new Set<string>(requiredOnboardingSteps);

function isTimeZone(value: string | null | undefined) {
  if (!value) return true;
  try {
    new Intl.DateTimeFormat("pt", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function changed<T>(current: T, next: T | undefined) {
  return next !== undefined && current !== next;
}

function decimalChanged(
  current: Prisma.Decimal | null,
  next: string | null | undefined,
) {
  if (next === undefined) return false;
  if (next === null) return current !== null;
  return current === null || !current.equals(next);
}

function dateChanged(current: Date | null, next: string | null | undefined) {
  if (next === undefined) return false;
  return (current?.toISOString().slice(0, 10) ?? null) !== next;
}

function normalizedDecimal(value: string) {
  const [whole, fraction = ""] = value.split(".");
  const digits = whole.replace(/^-/, "").replace(/^0+(?=\d)/, "");
  const sign = whole.startsWith("-") && digits !== "0" ? "-" : "";
  return `${sign}${digits}.${fraction.replace(/0+$/, "") || "0"}`;
}

function sameRows(current: readonly unknown[], next: readonly unknown[]) {
  const normalize = (rows: readonly unknown[]) =>
    rows.map((row) => JSON.stringify(row) ?? "").sort();
  return JSON.stringify(normalize(current)) === JSON.stringify(normalize(next));
}

async function persistStep(
  request: Request,
  tenant: TenantContext,
  step: EditableStep,
  snapshot: unknown,
  save: SaveOperation,
  completed = true,
) {
  const onboarding = await prisma.$transaction((tx) =>
    withOnboardingTransactionLock(tx, async () => {
      const current = await tx.companyOnboarding.upsert({
        where: { companyId: tenant.companyId },
        create: { companyId: tenant.companyId },
        update: {},
      });
      const dataChanged = await save(tx);
      const companyStatus = await tx.company.findUniqueOrThrow({
        where: { id: tenant.companyId },
        select: { status: true },
      });
      const completedSet = new Set(current.completedSteps);
      if (completed) {
        completedSet.add(step);
      } else {
        completedSet.delete(step);
      }
      const completedSteps = onboardingSteps.filter((candidate) =>
        completedSet.has(candidate),
      );
      const completionPercentage =
        calculateCompletionPercentage(completedSteps);
      const nextStep = nextOnboardingStep(step);
      const progressChanged =
        current.completedSteps.includes(step) !== completed;
      const affectsConfirmedConfiguration =
        dataChanged ||
        (progressChanged && requiredSteps.has(step));
      const nextStatus =
        affectsConfirmedConfiguration && companyStatus.status !== "ACTIVA"
          ? completionPercentage === 100
            ? "CONFIGURADA"
            : "ONBOARDING"
          : companyStatus.status;

      const onboardingChanged =
        current.currentStep !== nextStep ||
        progressChanged ||
        current.completionPercentage !== completionPercentage ||
        (affectsConfirmedConfiguration && current.completedAt !== null);
      const updated = onboardingChanged
        ? await tx.companyOnboarding.update({
            where: { companyId: tenant.companyId },
            data: {
              currentStep: nextStep,
              completedSteps,
              completionPercentage,
              ...(affectsConfirmedConfiguration ? { completedAt: null } : {}),
            },
          })
        : current;

      if (nextStatus !== companyStatus.status) {
        await tx.company.update({
          where: { id: tenant.companyId },
          data: { status: nextStatus },
        });
      }

      if (dataChanged || progressChanged) {
        await recordSecurityEvent(
          {
            eventType: "COMPANY_CONFIGURATION_CHANGED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              operation: "ONBOARDING_STEP_SAVED",
              step,
              dataChanged,
              progressChanged,
              previousStatus: companyStatus.status,
              status: nextStatus,
              completionPercentage,
              snapshot: JSON.stringify(snapshot),
            },
          },
          tx,
        );
      }

      return updated;
    }),
  );

  return {
    currentStep: onboarding.currentStep,
    completedSteps: onboarding.completedSteps,
    completionPercentage: calculateCompletionPercentage(
      onboarding.completedSteps,
    ),
  };
}

function invalidBody(error: z.ZodError) {
  return Response.json(
    {
      error: "Os dados desta etapa são inválidos.",
      details: error.flatten().fieldErrors,
    },
    { status: 400 },
  );
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ step: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { step } = await context.params;
    const editableStep = editableSteps.find((candidate) => candidate === step);

    if (!editableStep) {
      return Response.json(
        { error: "A etapa do onboarding não pode ser guardada." },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    let result:
      | Awaited<ReturnType<typeof persistStep>>
      | undefined;

    switch (editableStep) {
      case "IDENTIFICATION": {
        const validation = identificationSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const data = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          {
            ...data,
            logoDataUrl: Boolean(data.logoDataUrl),
          },
          async (tx) => {
            const current = await tx.company.findUniqueOrThrow({
              where: { id: tenant.companyId },
              select: {
                name: true,
                legalName: true,
                taxNumber: true,
                entityType: true,
                activityStartDate: true,
                logoDataUrl: true,
                website: true,
                email: true,
                phone: true,
              },
            });
            const hasChanged =
              changed(current.name, data.tradeName) ||
              changed(current.legalName, data.legalName) ||
              changed(current.taxNumber, data.taxNumber) ||
              changed(current.entityType, data.entityType) ||
              dateChanged(
                current.activityStartDate,
                data.activityStartDate,
              ) ||
              changed(current.logoDataUrl, data.logoDataUrl) ||
              changed(current.website, data.website) ||
              changed(current.email, data.email) ||
              changed(current.phone, data.phone);
            if (!hasChanged) return false;

            await tx.company.update({
              where: { id: tenant.companyId },
              data: {
                name: data.tradeName,
                legalName: data.legalName,
                taxNumber: data.taxNumber,
                entityType: data.entityType,
                activityStartDate: toDateOnly(data.activityStartDate),
                logoDataUrl: data.logoDataUrl,
                website: data.website,
                email: data.email,
                phone: data.phone,
              },
            });
            return true;
          },
        );
        break;
      }

      case "ACTIVITY": {
        const validation = activitySchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const { activities } = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { activities },
          async (tx) => {
            const current = await tx.companyActivity.findMany({
              where: { companyId: tenant.companyId },
              select: {
                sector: true,
                activityName: true,
                classificationCode: true,
                isPrimary: true,
              },
            });
            const next = activities.map((activity) => ({
              sector: activity.sector,
              activityName: activity.activityName,
              classificationCode: activity.classificationCode ?? null,
              isPrimary: activity.isPrimary,
            }));
            if (sameRows(current, next)) return false;

            await tx.companyActivity.deleteMany({
              where: { companyId: tenant.companyId },
            });
            await tx.companyActivity.createMany({
              data: next.map((activity) => ({
                companyId: tenant.companyId,
                ...activity,
              })),
            });
            return true;
          },
        );
        break;
      }

      case "DIMENSION": {
        const validation = dimensionSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const data = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          data,
          async (tx) => {
            const current = await tx.company.findUniqueOrThrow({
              where: { id: tenant.companyId },
              select: {
                employeeCount: true,
                annualTurnover: true,
                totalAssets: true,
                sizeClassification: true,
              },
            });
            const hasChanged =
              changed(current.employeeCount, data.employeeCount) ||
              decimalChanged(current.annualTurnover, data.annualTurnover) ||
              decimalChanged(current.totalAssets, data.totalAssets) ||
              changed(current.sizeClassification, data.sizeClassification);
            if (!hasChanged) return false;

            await tx.company.update({
              where: { id: tenant.companyId },
              data: {
                employeeCount: data.employeeCount,
                annualTurnover: data.annualTurnover,
                totalAssets: data.totalAssets,
                sizeClassification: data.sizeClassification,
              },
            });
            return true;
          },
        );
        break;
      }

      case "LOCATION": {
        const validation = locationSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const data = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          data,
          async (tx) => {
            const [current, company] = await Promise.all([
              tx.companyLocation.findUnique({
                where: { companyId: tenant.companyId },
                select: {
                  province: true,
                  municipality: true,
                  commune: true,
                  address: true,
                },
              }),
              tx.company.findUniqueOrThrow({
                where: { id: tenant.companyId },
                select: { address: true },
              }),
            ]);
            const hasChanged =
              !current ||
              changed(current.province, data.province) ||
              changed(current.municipality, data.municipality) ||
              changed(current.commune, data.commune) ||
              changed(current.address, data.address) ||
              changed(company.address, data.address);
            if (!hasChanged) return false;

            await tx.companyLocation.upsert({
              where: { companyId: tenant.companyId },
              create: {
                companyId: tenant.companyId,
                province: data.province,
                municipality: data.municipality,
                commune: data.commune,
                address: data.address,
              },
              update: {
                province: data.province,
                municipality: data.municipality,
                commune: data.commune,
                address: data.address,
              },
            });
            await tx.company.update({
              where: { id: tenant.companyId },
              data: { address: data.address },
            });
            return true;
          },
        );
        break;
      }

      case "FINANCIAL": {
        const validation = financialSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const data = validation.data;
        if (!isTimeZone(data.timezone)) {
          return Response.json(
            { error: "O timezone indicado não é válido." },
            { status: 400 },
          );
        }

        result = await persistStep(
          request,
          tenant,
          editableStep,
          data,
          async (tx) => {
            const current = await tx.companySettings.findUniqueOrThrow({
              where: { companyId: tenant.companyId },
              select: {
                primaryCurrency: true,
                secondaryCurrencies: true,
                fiscalYearStart: true,
                fiscalYearEnd: true,
                timezone: true,
              },
            });
            const hasChanged =
              current.primaryCurrency !== data.primaryCurrency ||
              !sameRows(current.secondaryCurrencies, data.secondaryCurrencies) ||
              dateChanged(
                current.fiscalYearStart,
                data.fiscalYearStart,
              ) ||
              dateChanged(current.fiscalYearEnd, data.fiscalYearEnd) ||
              changed(current.timezone, data.timezone);
            if (!hasChanged) return false;

            await tx.companySettings.update({
              where: { companyId: tenant.companyId },
              data: {
                primaryCurrency: data.primaryCurrency,
                secondaryCurrencies: data.secondaryCurrencies,
                fiscalYearStart: data.fiscalYearStart
                  ? toDateOnly(data.fiscalYearStart)
                  : null,
                fiscalYearEnd: data.fiscalYearEnd
                  ? toDateOnly(data.fiscalYearEnd)
                  : null,
                timezone: data.timezone,
              },
            });
            return true;
          },
          Boolean(data.fiscalYearStart && data.fiscalYearEnd),
        );
        break;
      }

      case "MODULES": {
        const validation = modulesSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const { modules } = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { modules },
          async (tx) => {
            const current = await tx.companyModule.findMany({
              where: { companyId: tenant.companyId },
              select: { moduleName: true, enabled: true },
            });
            if (sameRows(current, modules)) return false;

            await tx.companyModule.deleteMany({
              where: { companyId: tenant.companyId },
            });
            await tx.companyModule.createMany({
              data: modules.map((module) => ({
                companyId: tenant.companyId,
                moduleName: module.moduleName,
                enabled: module.enabled,
              })),
            });
            return true;
          },
        );
        break;
      }

      case "DATA_SOURCES": {
        const validation = dataSourcesSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const { sources } = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { sources },
          async (tx) => {
            const current = await tx.companyDataSource.findMany({
              where: { companyId: tenant.companyId },
              select: { sourceType: true, description: true },
            });
            const next = sources.map((source) => ({
              sourceType: source.sourceType,
              description: source.description ?? null,
            }));
            if (sameRows(current, next)) return false;

            await tx.companyDataSource.deleteMany({
              where: { companyId: tenant.companyId },
            });
            if (sources.length > 0) {
              await tx.companyDataSource.createMany({
                data: next.map((source) => ({
                  companyId: tenant.companyId,
                  ...source,
                })),
              });
            }
            return true;
          },
        );
        break;
      }

      case "DATA_AVAILABILITY": {
        const validation = dataAvailabilitySchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const { availability } = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { availability },
          async (tx) => {
            const current = await tx.companyDataAvailability.findMany({
              where: { companyId: tenant.companyId },
              select: { dataType: true, status: true },
            });
            if (sameRows(current, availability)) return false;

            await tx.companyDataAvailability.deleteMany({
              where: { companyId: tenant.companyId },
            });
            await tx.companyDataAvailability.createMany({
              data: availability.map((item) => ({
                companyId: tenant.companyId,
                dataType: item.dataType,
                status: item.status,
              })),
            });
            return true;
          },
        );
        break;
      }

      case "GOALS": {
        const validation = goalsSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        const { goals } = validation.data;
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { goals },
          async (tx) => {
            const current = await tx.companyGoal.findMany({
              where: { companyId: tenant.companyId },
              select: {
                indicatorLabel: true,
                targetValue: true,
                period: true,
                startDate: true,
                endDate: true,
                status: true,
              },
            });
            const currentRows = current.map((goal) => ({
              indicatorLabel: goal.indicatorLabel,
              targetValue: normalizedDecimal(goal.targetValue.toString()),
              period: goal.period,
              startDate: goal.startDate.toISOString().slice(0, 10),
              endDate: goal.endDate.toISOString().slice(0, 10),
              status: goal.status,
            }));
            const next = goals.map((goal) => ({
              indicatorLabel: goal.indicatorLabel,
              targetValue: normalizedDecimal(goal.targetValue),
              period: goal.period,
              startDate: goal.startDate,
              endDate: goal.endDate,
              status: goal.status ?? null,
            }));
            if (sameRows(currentRows, next)) return false;

            await tx.companyGoal.deleteMany({
              where: { companyId: tenant.companyId },
            });
            if (goals.length > 0) {
              await tx.companyGoal.createMany({
                data: goals.map((goal) => ({
                  companyId: tenant.companyId,
                  indicatorLabel: goal.indicatorLabel,
                  targetValue: goal.targetValue,
                  period: goal.period,
                  startDate: toDateOnly(goal.startDate),
                  endDate: toDateOnly(goal.endDate),
                  status: goal.status,
                })),
              });
            }
            return true;
          },
        );
        break;
      }

      case "USERS": {
        const validation = usersStepSchema.safeParse(body);
        if (!validation.success) return invalidBody(validation.error);
        result = await persistStep(
          request,
          tenant,
          editableStep,
          { ownerMembershipId: tenant.membership.id },
          async () => false,
        );
        break;
      }
    }

    if (!result) {
      return Response.json(
        { error: "Não foi possível guardar esta etapa." },
        { status: 500 },
      );
    }

    return Response.json(result);
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS COMPANY ONBOARDING STEP]", error);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return Response.json(
        { error: "Já existe uma empresa com este NIF." },
        { status: 409 },
      );
    }

    return Response.json(
      { error: "Não foi possível guardar a configuração desta etapa." },
      { status: 500 },
    );
  }
}
