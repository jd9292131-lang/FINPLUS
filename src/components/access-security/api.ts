import { z } from "zod";

export class ApiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function requestJson<T>(
  url: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError(
      "O servidor devolveu uma resposta inválida.",
      response.status,
    );
  }

  if (!response.ok) {
    const errorResult = z.object({ error: z.string() }).safeParse(payload);
    throw new ApiRequestError(
      errorResult.success
        ? errorResult.data.error
        : "Não foi possível concluir o pedido.",
      response.status,
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiRequestError(
      "A resposta do servidor tem um formato inesperado.",
      response.status,
    );
  }

  return parsed.data;
}
