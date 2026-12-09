import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import {
  calculateCompletionPercentage,
  companyDataTypes,
  companyModuleNames,
  requiredOnboardingSteps,
} from "@/core/company-onboarding";
import { withOnboardingTransactionLock } from "@/core/company-onboarding/transaction";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const result = await prisma.$transaction((tx) =>
      withOnboardingTransactionLock(tx, async () => {
      const [company, onboarding] = await Promise.all([
        tx.company.findUnique({
          where: { id: tenant.companyId },
          include: {
            settings: true,
            activities: true,
            modules: true,
            dataSources: true,
            dataAvailability: true,
            location: true,
          },
        }),
        tx.companyOnboarding.findUnique({
          where: { companyId: tenant.companyId },
        }),
      ]);

      if (!company || !company.settings || !onboarding) {
        return {
          error: "Não existe uma configuração de onboarding completa.",
          missing: ["IDENTIFICATION"],
        };
      }

      const missing = requiredOnboardingSteps.filter(
        (step) => !onboarding.completedSteps.includes(step),
      );
      const configuredModules = new Set(
        company.modules.map((module) => module.moduleName),
      );
      const configuredAvailability = new Set(
        company.dataAvailability.map((item) => item.dataType),
      );

      if (
        !company.entityType ||
        !company.activityStartDate ||
        company.activities.filter((activity) => activity.isPrimary).length !== 1 ||
        !company.location ||
        !company.settings.primaryCurrency ||
        !company.settings.fiscalYearStart ||
        !company.settings.fiscalYearEnd ||
        company.settings.fiscalYearStart > company.settings.fiscalYearEnd ||
        company.modules.length !== companyModuleNames.length ||
        configuredModules.size !== companyModuleNames.length ||
        companyModuleNames.some((name) => !configuredModules.has(name)) ||
        !company.dataSources.length ||
        company.dataAvailability.length !== companyDataTypes.length ||
        configuredAvailability.size !== companyDataTypes.length ||
        companyDataTypes.some((type) => !configuredAvailability.has(type)) ||
        missing.length > 0
      ) {
        return {
          error: "Conclua os dados obrigatórios antes de confirmar.",
          missing,
        };
      }

      const completedSteps = Array.from(
        new Set([...onboarding.completedSteps, "REVIEW" as const]),
      );
      const completionPercentage =
        calculateCompletionPercentage(completedSteps);
      const status =
        company.status === "ACTIVA" ? "ACTIVA" : "AGUARDA_DADOS";

      if (onboarding.completedAt && company.status === status) {
        return {
          onboarding,
          status,
        };
      }

      const updatedOnboarding = await tx.companyOnboarding.update({
        where: { companyId: tenant.companyId },
        data: {
          currentStep: "REVIEW",
          completedSteps,
          completionPercentage,
          completedAt: new Date(),
        },
      });

      if (company.status !== status) {
        await tx.company.update({
          where: { id: tenant.companyId },
          data: { status },
        });
      }

      await recordSecurityEvent(
        {
          eventType: "COMPANY_CONFIGURATION_CHANGED",
          result: "SUCCESS",
          userId: tenant.userId,
          companyId: tenant.companyId,
          userAgent: request.headers.get("user-agent") ?? undefined,
          metadata: {
            operation: "ONBOARDING_CONFIRMED",
            step: "REVIEW",
            status,
            completionPercentage,
            snapshot: JSON.stringify({ completedSteps }),
          },
        },
        tx,
      );

      return {
        onboarding: updatedOnboarding,
        status,
      };
      }),
    );

    if ("error" in result) {
      return Response.json(
        { error: result.error, missing: result.missing },
        { status: 409 },
      );
    }

    return Response.json({
      success: true,
      status: result.status,
      completionPercentage: result.onboarding.completionPercentage,
    });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;

    console.error("[FINPLUS COMPANY ONBOARDING CONFIRM]", error);
    return Response.json(
      { error: "Não foi possível confirmar a configuração da empresa." },
      { status: 500 },
    );
  }
}
