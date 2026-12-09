import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import { calculateCompletionPercentage, currentStepSchema } from "@/core/company-onboarding";
import { withOnboardingTransactionLock } from "@/core/company-onboarding/transaction";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { onboarding, company } = await prisma.$transaction((tx) =>
      withOnboardingTransactionLock(tx, async () => {
        let onboarding = await tx.companyOnboarding.upsert({
          where: { companyId: tenant.companyId },
          create: { companyId: tenant.companyId },
          update: {},
        });
        const completionPercentage = calculateCompletionPercentage(
          onboarding.completedSteps,
        );
        if (completionPercentage !== onboarding.completionPercentage) {
          onboarding = await tx.companyOnboarding.update({
            where: { companyId: tenant.companyId },
            data: { completionPercentage },
          });
          await recordSecurityEvent(
            {
              eventType: "COMPANY_CONFIGURATION_CHANGED",
              result: "SUCCESS",
              userId: tenant.userId,
              companyId: tenant.companyId,
              userAgent: request.headers.get("user-agent") ?? undefined,
              metadata: {
                operation: "ONBOARDING_PROGRESS_RECALCULATED",
                completionPercentage,
                snapshot: JSON.stringify({
                  completedSteps: onboarding.completedSteps,
                }),
              },
            },
            tx,
          );
        }
        const company = await tx.company.findUnique({
          where: { id: tenant.companyId },
          include: {
            settings: true,
            location: true,
            activities: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            modules: { orderBy: { moduleName: "asc" } },
            dataSources: { orderBy: { sourceType: "asc" } },
            dataAvailability: { orderBy: { dataType: "asc" } },
            goals: { orderBy: [{ startDate: "asc" }, { createdAt: "asc" }] },
            memberships: {
              select: {
                id: true,
                role: true,
                status: true,
                user: { select: { name: true, email: true } },
              },
            },
          },
        });

        return { onboarding, company };
      }),
    );
    const completionPercentage = calculateCompletionPercentage(onboarding.completedSteps);

    if (!company || !company.settings) {
      return Response.json(
        { error: "Não foi possível carregar a configuração da empresa." },
        { status: 500 },
      );
    }

    return Response.json({
      company: {
        id: company.id,
        tradeName: company.name,
        legalName: company.legalName,
        taxNumber: company.taxNumber,
        entityType: company.entityType,
        activityStartDate: company.activityStartDate,
        logoDataUrl: company.logoDataUrl,
        website: company.website,
        email: company.email,
        phone: company.phone,
        employeeCount: company.employeeCount,
        annualTurnover: company.annualTurnover,
        totalAssets: company.totalAssets,
        sizeClassification: company.sizeClassification,
        status: company.status,
      },
      activities: company.activities,
      location: company.location,
      settings: {
        primaryCurrency: company.settings.primaryCurrency,
        secondaryCurrencies: company.settings.secondaryCurrencies,
        fiscalYearStart: company.settings.fiscalYearStart,
        fiscalYearEnd: company.settings.fiscalYearEnd,
        timezone: company.settings.timezone,
      },
      modules: company.modules,
      sources: company.dataSources,
      availability: company.dataAvailability,
      goals: company.goals,
      memberships: company.memberships,
      onboarding: {
        currentStep: onboarding.currentStep,
        completedSteps: onboarding.completedSteps,
        completionPercentage,
        completedAt: onboarding.completedAt,
      },
    });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS COMPANY ONBOARDING]", error);
    return Response.json(
      { error: "Não foi possível consultar a configuração da empresa." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    const validation = currentStepSchema.safeParse(body);
    if (!validation.success) {
      return Response.json(
        { error: "A etapa do onboarding é inválida." },
        { status: 400 },
      );
    }

    const onboarding = await prisma.$transaction((tx) =>
      withOnboardingTransactionLock(tx, () =>
        tx.companyOnboarding.upsert({
          where: { companyId: tenant.companyId },
          create: {
            companyId: tenant.companyId,
            currentStep: validation.data.currentStep,
          },
          update: { currentStep: validation.data.currentStep },
        }),
      ),
    );

    return Response.json({
      currentStep: onboarding.currentStep,
      completedSteps: onboarding.completedSteps,
      completionPercentage: calculateCompletionPercentage(
        onboarding.completedSteps,
      ),
    });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS COMPANY ONBOARDING]", error);
    return Response.json(
      { error: "Não foi possível guardar o progresso do onboarding." },
      { status: 500 },
    );
  }
}
