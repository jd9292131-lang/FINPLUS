import { describe, expect, it } from "vitest";
import {
  createDataFingerprint,
  validateDataRows,
  withDuplicateWarnings,
} from "@/core/data-intake";
import { parseImportFile } from "@/core/data-intake/file-parser";

function importFile(name: string, value: string | Uint8Array) {
  const bytes =
    typeof value === "string" ? new TextEncoder().encode(value) : value;
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () =>
      bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer,
  };
}

describe("M03 data validation", () => {
  it("keeps a numeric zero distinct from a missing required value", () => {
    const rows = validateDataRows({
      dataType: "Vendas",
      periodStart: null,
      periodEnd: null,
      headers: ["Quantidade"],
      rows: [["0"], [""]],
      rowNumbers: [2, 3],
      mappings: [
        {
          sourceIndex: 0,
          fieldName: "Quantidade",
          kind: "NUMBER",
          required: true,
        },
      ],
      currencies: ["AOA"],
    });

    expect(rows[0]).toMatchObject({
      rowNumber: 2,
      status: "VALID",
      payload: { Quantidade: "0.0" },
    });
    expect(rows[1]).toMatchObject({
      rowNumber: 3,
      status: "INVALID",
      payload: { Quantidade: null },
    });
    expect(rows[1]?.issues.map((issue) => issue.code)).toContain(
      "REQUIRED_VALUE_MISSING",
    );
  });

  it("validates ISO dates and configured currencies without inferring absent data", () => {
    const rows = validateDataRows({
      dataType: "Despesas",
      periodStart: "2026-01-01",
      periodEnd: "2026-12-31",
      headers: ["Data", "Valor"],
      rows: [
        ["2026-02-28", "0"],
        ["2026-02-30", "1.25"],
      ],
      rowNumbers: [2, 3],
      mappings: [
        {
          sourceIndex: 0,
          fieldName: "Data",
          kind: "DATE",
          required: true,
        },
        {
          sourceIndex: 1,
          fieldName: "Valor",
          kind: "MONEY",
          required: true,
          currencyCode: "USD",
        },
      ],
      currencies: ["AOA"],
    });

    expect(rows[0]?.status).toBe("INVALID");
    expect(rows[0]?.payload.Valor).toBe("0.0");
    expect(rows[0]?.issues.map((issue) => issue.code)).toContain(
      "UNCONFIGURED_CURRENCY",
    );
    expect(rows[1]?.issues.map((issue) => issue.code)).toContain(
      "INVALID_DATE",
    );
  });

  it("flags exact duplicates for review without deleting rows", () => {
    const fingerprint = createDataFingerprint("Clientes", null, null, {
      Nome: "Cliente A",
    }, {
      Nome: { kind: "TEXT", currencyCode: null },
    });
    const rows = validateDataRows({
      dataType: "Clientes",
      periodStart: null,
      periodEnd: null,
      headers: ["Nome"],
      rows: [["Cliente A"], ["Cliente A"]],
      rowNumbers: [2, 3],
      mappings: [
        {
          sourceIndex: 0,
          fieldName: "Nome",
          kind: "TEXT",
          required: true,
        },
      ],
      currencies: ["AOA"],
    });

    const reviewed = withDuplicateWarnings(rows, new Set([fingerprint]));

    expect(reviewed).toHaveLength(2);
    expect(reviewed.map((row) => row.status)).toEqual(["WARNING", "WARNING"]);
    expect(
      reviewed.every((row) =>
        row.issues.some((issue) => issue.code === "EXACT_DUPLICATE"),
      ),
    ).toBe(true);
  });

  it("includes the configured currency and field type in duplicate identity", () => {
    const payload = { Valor: "10.0" };
    const aoa = createDataFingerprint("Vendas", null, null, payload, {
      Valor: { kind: "MONEY", currencyCode: "AOA" },
    });
    const usd = createDataFingerprint("Vendas", null, null, payload, {
      Valor: { kind: "MONEY", currencyCode: "USD" },
    });
    const text = createDataFingerprint("Vendas", null, null, payload, {
      Valor: { kind: "TEXT", currencyCode: null },
    });

    expect(aoa).not.toBe(usd);
    expect(aoa).not.toBe(text);
  });
});

describe("M03 file parsing", () => {
  it("parses UTF-8 semicolon CSV and preserves Portuguese headers and source lines", async () => {
    const parsed = await parseImportFile(
      importFile(
        "vendas.csv",
        "\uFEFFDescrição;Quantidade\r\n\"Café\r\ncom leite\";0\r\n",
      ),
    );

    expect(parsed).toMatchObject({
      fileFormat: "CSV",
      headers: ["Descrição", "Quantidade"],
      rows: [["Café\r\ncom leite", "0"]],
      rowNumbers: [2],
    });
    expect(parsed.fileSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects malformed UTF-8 and inconsistent CSV structures", async () => {
    await expect(
      parseImportFile(importFile("dados.csv", new Uint8Array([0xff, 0xfe]))),
    ).rejects.toThrow("UTF-8");
    await expect(
      parseImportFile(importFile("dados.csv", "A;B\n1;2\n3")),
    ).rejects.toThrow("estrutura inválida");
  });

  it("keeps physical source lines when blank lines are skipped", async () => {
    const parsed = await parseImportFile(
      importFile("dados.csv", "Nome;Valor\r\n\r\nProduto;0"),
    );

    expect(parsed.rows).toEqual([["Produto", "0"]]);
    expect(parsed.rowNumbers).toEqual([3]);
  });

  it("rejects unsupported extensions and files over the size limit", async () => {
    await expect(
      parseImportFile(importFile("dados.xls", "conteúdo")),
    ).rejects.toThrow("CSV ou Excel");
    await expect(
      parseImportFile({
        ...importFile("dados.csv", "A\n1"),
        size: 10 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow("10 MB");
  });
});
