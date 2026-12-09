import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataIntakeWorkspace } from "@/components/data-intake/data-intake-workspace";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("DataIntakeWorkspace", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return jsonResponse({
          batch: {
            id: "batch_1",
            status: "READY",
            version: 1,
            rowCount: 1,
            validCount: 1,
            warningCount: 0,
            invalidCount: 0,
          },
          headers: ["Quantidade"],
          rows: [
            {
              rowNumber: 1,
              status: "VALID",
              issues: [],
              payload: { Quantidade: "0.0" },
              fingerprint: "a".repeat(64),
            },
          ],
        }, 201);
      }

      expect(url).toBe("/api/v1/dados");
      return jsonResponse({
        availability: [],
        batches: [],
        records: [],
        currencies: ["AOA"],
      });
    });
  });

  it("submits a manual zero as staged data without choosing a client tenant", async () => {
    render(<DataIntakeWorkspace />);

    await screen.findByRole("heading", { name: "Entrada e gestão de dados" });
    fireEvent.change(screen.getByLabelText("Nome do campo"), {
      target: { value: "Quantidade" },
    });
    fireEvent.change(screen.getByLabelText("Valor"), {
      target: { value: "0" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Guardar para validação" }).closest("form")!,
    );

    await screen.findByText("Entrada manual guardada para validação e confirmação.");
    const submission = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "POST",
    );
    expect(submission).toBeDefined();
    const body = JSON.parse(String(submission?.[1]?.body)) as {
      fields: Array<{ value: string }>;
      companyId?: string;
    };
    expect(body.fields[0]?.value).toBe("0");
    expect(body.companyId).toBeUndefined();
  });
});
