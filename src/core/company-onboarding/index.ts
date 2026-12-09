import { z } from "zod";

export const onboardingSteps = [
  "IDENTIFICATION",
  "ACTIVITY",
  "DIMENSION",
  "LOCATION",
  "FINANCIAL",
  "MODULES",
  "DATA_SOURCES",
  "DATA_AVAILABILITY",
  "GOALS",
  "USERS",
  "REVIEW",
] as const;

export type OnboardingStep = (typeof onboardingSteps)[number];

export const requiredOnboardingSteps = [
  "IDENTIFICATION",
  "ACTIVITY",
  "DIMENSION",
  "LOCATION",
  "FINANCIAL",
  "MODULES",
  "DATA_SOURCES",
  "DATA_AVAILABILITY",
  "GOALS",
] as const satisfies readonly OnboardingStep[];

export const companyModuleNames = [
  "Financeiro",
  "Tesouraria",
  "Vendas",
  "Clientes",
  "Stock",
  "Compras",
  "RH",
  "Operações",
  "Compliance",
] as const;

export const companyDataSourceTypes = [
  "Excel",
  "Software de gestão",
  "Software contabilístico",
  "Registos manuais",
  "Sistema próprio",
  "Sem sistema estruturado",
  "Outro",
] as const;

export const companyDataTypes = [
  "Vendas",
  "Compras",
  "Despesas",
  "Clientes",
  "Produtos",
  "Stock",
  "Caixa",
  "Bancos",
  "Contas a receber",
  "Contas a pagar",
  "Trabalhadores",
] as const;

export const dataAvailabilityStatuses = [
  "NA",
  "SEM_DADOS",
  "COM_DADOS",
] as const;

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().trim().max(max).nullable().optional(),
  );

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Indique uma data válida.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Indique uma data válida.");

export function toDateOnly(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export const identificationSchema = z.object({
  tradeName: z.string().trim().min(2).max(160),
  legalName: optionalText(200),
  taxNumber: z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().trim().toUpperCase().max(64).nullable().optional(),
  ),
  entityType: z.string().trim().min(1).max(100),
  activityStartDate: dateOnlySchema,
  logoDataUrl: z
    .preprocess(
      (value) => (value === "" ? null : value),
      z.string().max(1_500_000).nullable().optional(),
    )
    .refine(
      (value) =>
        value == null ||
        /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
          value,
        ),
      "Use um logótipo PNG, JPEG ou WebP válido.",
    ),
  website: z.preprocess(
    (value) => (value === "" ? null : value),
    z
      .string()
      .trim()
      .url()
      .max(500)
      .refine((value) => /^https?:\/\//i.test(value))
      .nullable()
      .optional(),
  ),
  email: z.preprocess(
    (value) => (value === "" ? null : value),
    z.string().trim().email().max(254).nullable().optional(),
  ),
  phone: optionalText(64),
});

export const activitySchema = z
  .object({
    activities: z
      .array(
        z.object({
          sector: z.string().trim().min(1).max(160),
          activityName: z.string().trim().min(1).max(200),
          classificationCode: optionalText(100),
          isPrimary: z.boolean(),
        }),
      )
      .min(1)
      .max(30),
  })
  .superRefine(({ activities }, context) => {
    const primaryCount = activities.filter(
      (activity) => activity.isPrimary,
    ).length;
    if (primaryCount !== 1) {
      context.addIssue({
        code: "custom",
        path: ["activities"],
        message: "Defina exactamente uma actividade principal.",
      });
    }
  });

const optionalNonNegativeInteger = z
  .number()
  .int()
  .min(0)
  .max(2_147_483_647)
  .nullable()
  .optional();

const optionalDecimal = z
  .string()
  .regex(/^\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor numérico não negativo.")
  .nullable()
  .optional();

export const dimensionSchema = z.object({
  employeeCount: optionalNonNegativeInteger,
  annualTurnover: optionalDecimal,
  totalAssets: optionalDecimal,
  sizeClassification: optionalText(160),
});

export const locationSchema = z.object({
  province: optionalText(160),
  municipality: optionalText(160),
  commune: optionalText(160),
  address: optionalText(500),
});

const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use um código de moeda com três letras.");

export const financialSchema = z
  .object({
    primaryCurrency: currencyCodeSchema,
    secondaryCurrencies: z.array(currencyCodeSchema).max(20),
    fiscalYearStart: dateOnlySchema.nullable(),
    fiscalYearEnd: dateOnlySchema.nullable(),
    timezone: optionalText(100),
  })
  .superRefine((financial, context) => {
    if (financial.secondaryCurrencies.includes(financial.primaryCurrency)) {
      context.addIssue({
        code: "custom",
        path: ["secondaryCurrencies"],
        message: "A moeda principal não pode ser repetida como secundária.",
      });
    }
    if (new Set(financial.secondaryCurrencies).size !== financial.secondaryCurrencies.length) {
      context.addIssue({
        code: "custom",
        path: ["secondaryCurrencies"],
        message: "Não repita moedas secundárias.",
      });
    }
    if (
      financial.fiscalYearStart &&
      financial.fiscalYearEnd &&
      financial.fiscalYearStart > financial.fiscalYearEnd
    ) {
      context.addIssue({
        code: "custom",
        path: ["fiscalYearEnd"],
        message: "O fim do exercício deve ser posterior ao início.",
      });
    }
  });

export const modulesSchema = z
  .object({
    modules: z.array(
      z.object({
        moduleName: z.enum(companyModuleNames),
        enabled: z.boolean(),
      }),
    ),
  })
  .superRefine(({ modules }, context) => {
    const supplied = new Set(modules.map((module) => module.moduleName));
    if (
      modules.length !== companyModuleNames.length ||
      supplied.size !== companyModuleNames.length ||
      companyModuleNames.some((name) => !supplied.has(name))
    ) {
      context.addIssue({
        code: "custom",
        path: ["modules"],
        message: "Configure cada módulo disponível uma única vez.",
      });
    }
  });

export const dataSourcesSchema = z
  .object({
    sources: z.array(
      z.object({
        sourceType: z.enum(companyDataSourceTypes),
        description: optionalText(500),
      }),
    ).min(1),
  })
  .superRefine(({ sources }, context) => {
    const sourceTypes = sources.map((source) => source.sourceType);
    if (new Set(sourceTypes).size !== sourceTypes.length) {
      context.addIssue({
        code: "custom",
        path: ["sources"],
        message: "Não repita uma fonte de dados.",
      });
    }
    if (
      sources.some(
        (source) =>
          source.sourceType === "Outro" && !source.description?.trim(),
      )
    ) {
      context.addIssue({
        code: "custom",
        path: ["sources"],
        message: "Descreva a fonte seleccionada como Outro.",
      });
    }
  });

export const dataAvailabilitySchema = z
  .object({
    availability: z.array(
      z.object({
        dataType: z.enum(companyDataTypes),
        status: z.enum(dataAvailabilityStatuses),
      }),
    ),
  })
  .superRefine(({ availability }, context) => {
    const dataTypes = new Set(availability.map((item) => item.dataType));
    if (
      availability.length !== companyDataTypes.length ||
      dataTypes.size !== companyDataTypes.length ||
      companyDataTypes.some((dataType) => !dataTypes.has(dataType))
    ) {
      context.addIssue({
        code: "custom",
        path: ["availability"],
        message: "Seleccione um estado para cada tipo de dado.",
      });
    }
  });

export const goalsSchema = z.object({
  goals: z
    .array(
      z
        .object({
          indicatorLabel: z.string().trim().min(1).max(200),
          targetValue: z
            .string()
            .regex(/^-?\d{1,16}(?:\.\d{1,8})?$/, "Indique um valor-alvo válido."),
          period: z.string().trim().min(1).max(160),
          startDate: dateOnlySchema,
          endDate: dateOnlySchema,
          status: optionalText(100),
        })
        .refine(
          (goal) => goal.startDate <= goal.endDate,
          "O fim do período deve ser posterior ao início.",
        ),
    )
    .max(50),
});

export const usersStepSchema = z.object({});
export const currentStepSchema = z.object({
  currentStep: z.enum(onboardingSteps),
});

export function calculateCompletionPercentage(
  completedSteps: readonly string[],
) {
  const completed = new Set(completedSteps);
  const count = requiredOnboardingSteps.filter((step) =>
    completed.has(step),
  ).length;
  return Math.round((count / requiredOnboardingSteps.length) * 100);
}

export function nextOnboardingStep(step: OnboardingStep): OnboardingStep {
  const index = onboardingSteps.indexOf(step);
  return onboardingSteps[Math.min(index + 1, onboardingSteps.length - 1)];
}
