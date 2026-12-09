import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requestJson: vi.fn(),
}));

vi.mock("@/components/access-security/api", () => ({
  requestJson: mocks.requestJson,
}));

vi.mock("next/link", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

import { CompanyOnboardingWizard } from "@/components/company-onboarding/wizard";

const onboardingData = {
  company: {
    id: "company_1",
    tradeName: "Empresa FINPLUS",
    legalName: null,
    taxNumber: null,
    entityType: "Sociedade",
    activityStartDate: "2020-01-01T00:00:00.000Z",
    logoDataUrl: null,
    website: null,
    email: null,
    phone: null,
    employeeCount: null,
    annualTurnover: null,
    totalAssets: null,
    sizeClassification: null,
    status: "ONBOARDING",
  },
  activities: [],
  location: null,
  settings: {
    primaryCurrency: "AOA",
    secondaryCurrencies: [],
    fiscalYearStart: null,
    fiscalYearEnd: null,
    timezone: null,
  },
  modules: [],
  sources: [],
  availability: [],
  goals: [],
  memberships: [],
  onboarding: {
    currentStep: "IDENTIFICATION",
    completedSteps: [],
    completionPercentage: 0,
    completedAt: null,
  },
};

describe("Company onboarding wizard draft handling", () => {
  afterEach(cleanup);

  beforeEach(() => {
    mocks.requestJson.mockReset().mockResolvedValue(onboardingData);
  });

  it("keeps the form and does not navigate when the user cancels discarding edits", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CompanyOnboardingWizard mode="onboarding" />);

    const tradeName = await screen.findByLabelText("Nome comercial");
    fireEvent.change(tradeName, { target: { value: "Nome ainda não guardado" } });
    fireEvent.click(screen.getByRole("button", { name: "2. Actividade" }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(mocks.requestJson).toHaveBeenCalledTimes(1);
    expect(tradeName).toHaveValue("Nome ainda não guardado");
  });

  it("retains edited form data and reports a persistence failure", async () => {
    render(<CompanyOnboardingWizard mode="onboarding" />);

    const tradeName = await screen.findByLabelText("Nome comercial");
    fireEvent.change(tradeName, { target: { value: "Alteração pendente" } });
    mocks.requestJson.mockRejectedValueOnce(new Error("Falha de persistência"));
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar e continuar" }),
    );

    expect(await screen.findByText("Falha de persistência")).toBeInTheDocument();
    expect(tradeName).toHaveValue("Alteração pendente");
    await waitFor(() => {
      expect(mocks.requestJson).toHaveBeenCalledTimes(2);
    });
  });

  it("does not send a second save while the first request is pending", async () => {
    render(<CompanyOnboardingWizard mode="onboarding" />);
    const tradeName = await screen.findByLabelText("Nome comercial");
    fireEvent.change(tradeName, { target: { value: "Alteração pendente" } });
    mocks.requestJson.mockReturnValueOnce(new Promise(() => {}));

    const form = tradeName.closest("form");
    if (!form) throw new Error("Onboarding form is missing");
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(mocks.requestJson).toHaveBeenCalledTimes(2);
    expect(mocks.requestJson.mock.calls[1][0]).toBe(
      "/api/v1/empresa/onboarding/IDENTIFICATION",
    );
  });
});
