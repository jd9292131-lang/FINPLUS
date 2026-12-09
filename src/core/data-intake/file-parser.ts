import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";
import {
  MAX_IMPORT_COLUMNS,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from "@/core/data-intake";

export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFileError";
  }
}

export interface ParsedImportFile {
  fileFormat: "CSV" | "XLSX";
  originalFileName: string;
  fileSha256: string;
  sheetName: string | null;
  headers: string[];
  rows: string[][];
  rowNumbers: number[];
}

type ParsedCsvRecord = { record: string[]; raw: string };

function isParsedCsvRecord(value: unknown): value is ParsedCsvRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = "record" in value ? value.record : undefined;
  const raw = "raw" in value ? value.raw : undefined;
  return (
    Array.isArray(record) &&
    record.every((cell) => typeof cell === "string") &&
    typeof raw === "string"
  );
}

function sanitizeFileName(name: string) {
  return name
    .replace(/[\\/]/g, "_")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 255);
}

function detectCsvDelimiter(firstLine: string) {
  const candidates = [",", ";", "\t"];
  let bestDelimiter = ",";
  let bestCount = -1;

  for (const delimiter of candidates) {
    let columns = 1;
    let quoted = false;
    for (let index = 0; index < firstLine.length; index += 1) {
      const character = firstLine[index];
      if (character === '"' && firstLine[index + 1] === '"' && quoted) {
        index += 1;
      } else if (character === '"') {
        quoted = !quoted;
      } else if (character === delimiter && !quoted) {
        columns += 1;
      }
    }

    if (columns > bestCount) {
      bestCount = columns;
      bestDelimiter = delimiter;
    }
  }

  return bestDelimiter;
}

function normalizeCell(cell: ExcelJS.Cell) {
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && "formula" in value) {
    throw new ImportFileError(
      "O ficheiro contém fórmulas. Converta-as em valores antes de importar.",
    );
  }
  if (typeof value === "object" && "sharedFormula" in value) {
    throw new ImportFileError(
      "O ficheiro contém fórmulas. Converta-as em valores antes de importar.",
    );
  }
  return cell.text.trim();
}

export async function parseImportFile(
  file: Pick<File, "name" | "size" | "arrayBuffer">,
): Promise<ParsedImportFile> {
  const originalFileName = sanitizeFileName(file.name);
  const extension = originalFileName.split(".").pop()?.toLowerCase();

  if (file.size === 0 || file.size > MAX_IMPORT_FILE_BYTES) {
    throw new ImportFileError(
      "O ficheiro deve ter conteúdo e não pode exceder 10 MB.",
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = Buffer.from(arrayBuffer);
  const fileSha256 = createHash("sha256").update(bytes).digest("hex");

  if (extension === "csv") {
    let csvText: string;
    try {
      csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new ImportFileError(
        "O CSV deve estar codificado em UTF-8.",
      );
    }

    const delimiter = detectCsvDelimiter(
      csvText.split(/\r?\n/).find((line) => line.trim()) ?? "",
    );
    let parsedRecords: unknown;
    try {
      parsedRecords = parseCsv(csvText, {
        bom: true,
        delimiter,
        raw: true,
        relax_column_count: true,
        skip_empty_lines: false,
        trim: false,
      });
    } catch {
      throw new ImportFileError(
        "O CSV tem uma estrutura inválida ou linhas com número de colunas inconsistente.",
      );
    }
    if (
      !Array.isArray(parsedRecords) ||
      !parsedRecords.every(isParsedCsvRecord)
    ) {
      throw new ImportFileError("O CSV não pôde ser interpretado correctamente.");
    }

    let headers: string[] = [];
    const rows: string[][] = [];
    const rowNumbers: number[] = [];
    let sourceLine = 1;
    parsedRecords.forEach(({ record, raw }) => {
      const row = record.map((cell) => String(cell));
      const rowLine = sourceLine;
      sourceLine += raw.match(/\r\n|\r|\n/g)?.length ?? 0;
      if (!headers.length) {
        if (row.every((cell) => !cell.trim())) return;
        headers = row.map((header) => header.trim());
        return;
      }

      if (row.every((cell) => !cell.trim())) return;
      if (row.length !== headers.length) {
        throw new ImportFileError(
          "O CSV tem uma estrutura inválida ou linhas com número de colunas inconsistente.",
        );
      }

      const normalizedRow = headers.map((_, index) => row[index] ?? "");
      if (!normalizedRow.some((cell) => cell.trim())) return;
      rows.push(normalizedRow);
      rowNumbers.push(rowLine);
    });
    validateDimensions(headers, rows);

    return {
      fileFormat: "CSV",
      originalFileName,
      fileSha256,
      sheetName: null,
      headers,
      rows,
      rowNumbers,
    };
  }

  if (extension !== "xlsx") {
    throw new ImportFileError(
      "Seleccione um ficheiro CSV ou Excel .xlsx.",
    );
  }

  let workbook: ExcelJS.Workbook;
  try {
    workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
  } catch {
    throw new ImportFileError(
      "Não foi possível ler o livro Excel. Verifique se o ficheiro .xlsx é válido.",
    );
  }

  const worksheets = workbook.worksheets.filter(
    (worksheet) => worksheet.actualRowCount > 0,
  );
  if (worksheets.length !== 1) {
    throw new ImportFileError(
      "O livro Excel deve conter exactamente uma folha com dados. Separe as folhas em ficheiros distintos.",
    );
  }

  const worksheet = worksheets[0];
  if (!worksheet) {
    throw new ImportFileError("O livro Excel não contém dados.");
  }
  if (
    worksheet.actualRowCount > MAX_IMPORT_ROWS + 1 ||
    worksheet.actualColumnCount > MAX_IMPORT_COLUMNS
  ) {
    throw new ImportFileError(
      `O limite é ${MAX_IMPORT_ROWS} linhas de dados e ${MAX_IMPORT_COLUMNS} colunas.`,
    );
  }

  const headerRow = worksheet.getRow(1);
  const headers = Array.from(
    { length: worksheet.actualColumnCount },
    (_, index) => normalizeCell(headerRow.getCell(index + 1)),
  );
  const rows: string[][] = [];
  const rowNumbers: number[] = [];

  for (let rowNumber = 2; rowNumber <= worksheet.actualRowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values = headers.map((_, index) =>
      normalizeCell(row.getCell(index + 1)),
    );
    if (!values.some((value) => value.trim())) continue;
    rows.push(values);
    rowNumbers.push(rowNumber);
  }

  validateDimensions(headers, rows);
  return {
    fileFormat: "XLSX",
    originalFileName,
    fileSha256,
    sheetName: worksheet.name,
    headers,
    rows,
    rowNumbers,
  };
}

function validateDimensions(headers: string[], rows: string[][]) {
  if (
    headers.length === 0 ||
    headers.length > MAX_IMPORT_COLUMNS ||
    headers.every((header) => !header)
  ) {
    throw new ImportFileError(
      `O cabeçalho deve ter entre 1 e ${MAX_IMPORT_COLUMNS} colunas nomeadas.`,
    );
  }
  if (rows.length === 0 || rows.length > MAX_IMPORT_ROWS) {
    throw new ImportFileError(
      `O ficheiro deve conter entre 1 e ${MAX_IMPORT_ROWS} registos.`,
    );
  }
}
