import { describe, expect, it, vi } from "vitest";
import {
  activitySchema,
  calculateCompletionPercentage,
  companyDataTypes,
  companyModuleNames,
  dataAvailabilitySchema,
  modulesSchema,
  requiredOnboardingSteps,
} from "@/core/company-onboarding";
import { withOnboardingTransactionLock } from "@/core/company-onboarding/transaction";

describe("Company onboarding validation", () => {
  it("requires exactly one primary activity", () => {
    const activity = {
      sector: "Comércio",
      activityName: "Venda a retalho",
      classificationCode: null,
      isPrimary: true,
    };

    expect(
      activitySchema.safeParse({ activities: [activity] }).success,
    ).toBe(true);
    expect(
      activitySchema.safeParse({
        activities: [
          activity,
          { ...activity, isPrimary: false },
          { ...activity, isPrimary: true },
        ],
      }).success,
    ).toBe(false);
    expect(activitySchema.safeParse({ activities: [] }).success).toBe(false);
  });

  it("requires every configured module exactly once", () => {
    const modules = companyModuleNames.map((moduleName) => ({
      moduleName,
      enabled: false,
    }));

    expect(modulesSchema.safeParse({ modules }).success).toBe(true);
    expect(
      modulesSchema.safeParse({ modules: modules.slice(1) }).success,
    ).toBe(false);
    expect(
      modulesSchema.safeParse({ modules: [...modules, modules[0]] }).success,
    ).toBe(false);
  });

  it("requires an explicit availability state for each data type", () => {
    const availability = companyDataTypes.map((dataType, index) => ({
      dataType,
      status: (["NA", "SEM_DADOS", "COM_DADOS"] as const)[index % 3],
    }));

    expect(dataAvailabilitySchema.safeParse({ availability }).success).toBe(
      true,
    );
    expect(
      dataAvailabilitySchema.safeParse({
        availability: availability.slice(1),
      }).success,
    ).toBe(false);
    expect(
      dataAvailabilitySchema.safeParse({
        availability: [...availability, availability[0]],
      }).success,
    ).toBe(false);
  });

  it("calculates progress from required steps only", () => {
    expect(calculateCompletionPercentage([])).toBe(0);
    expect(
      calculateCompletionPercentage(requiredOnboardingSteps.slice(0, -1)),
    ).toBe(89);
    expect(
      calculateCompletionPercentage([
        ...requiredOnboardingSteps,
        "USERS",
        "REVIEW",
      ]),
    ).toBe(100);
  });

  it("preserves progress from concurrent saves under the onboarding lock", async () => {
    let tail = Promise.resolve();
    let completedSteps = ["IDENTIFICATION"];
    const lockQuery = vi.fn(async () => {
      const previous = tail;
      let release!: () => void;
      tail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      return release;
    });

    async function save(step: string) {
      let release: (() => void) | undefined;
      const tx = {
        $queryRaw: async () => {
          release = await lockQuery();
          return [];
        },
      };

      try {
        await withOnboardingTransactionLock(tx, async () => {
          const current = [...completedSteps];
          await new Promise((resolve) => setTimeout(resolve, 1));
          completedSteps = [...new Set([...current, step])];
        });
      } finally {
        release?.();
      }
    }

    await Promise.all([save("ACTIVITY"), save("DIMENSION")]);

    expect(completedSteps).toEqual([
      "IDENTIFICATION",
      "ACTIVITY",
      "DIMENSION",
    ]);
    expect(lockQuery).toHaveBeenCalledTimes(2);
  });
});
