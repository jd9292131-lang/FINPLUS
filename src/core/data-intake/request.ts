import { MAX_STAGED_JSON_BYTES } from "@/core/data-intake";

export class DataIntakeRequestError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 413,
  ) {
    super(message);
    this.name = "DataIntakeRequestError";
  }
}

export async function readLimitedRequestBody(
  request: Request,
  maxBytes: number,
  tooLargeMessage: string,
) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new DataIntakeRequestError(tooLargeMessage, 413);
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new DataIntakeRequestError("O corpo do pedido é obrigatório.", 400);
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      throw new DataIntakeRequestError(tooLargeMessage, 413);
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return bytes;
}

export async function readDataIntakeJson(request: Request) {
  const bytes = await readLimitedRequestBody(
    request,
    MAX_STAGED_JSON_BYTES,
    "O pedido excede o limite de conteúdo aceite.",
  );
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return JSON.parse(text) as unknown;
  } catch {
    throw new DataIntakeRequestError(
      "O corpo da solicitação não contém JSON UTF-8 válido.",
      400,
    );
  }
}
