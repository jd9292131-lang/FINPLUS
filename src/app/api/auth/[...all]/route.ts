import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { recordSecurityEvent } from "@/core/audit";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

async function responseUserId(response: Response) {
  const body: unknown = await response.clone().json();

  if (
    typeof body === "object" &&
    body !== null &&
    "user" in body &&
    typeof body.user === "object" &&
    body.user !== null &&
    "id" in body.user &&
    typeof body.user.id === "string"
  ) {
    return body.user.id;
  }

  return undefined;
}

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  const eventType =
    path.endsWith("/sign-in/email")
      ? "LOGIN_SUCCESS"
      : path.endsWith("/sign-out")
        ? "LOGOUT"
        : undefined;

  if (!eventType) {
    return handlers.POST(request);
  }

  const sessionBeforeLogout =
    eventType === "LOGOUT"
      ? await auth.api.getSession({ headers: request.headers })
      : null;

  const response = await handlers.POST(request);
  const userId =
    eventType === "LOGIN_SUCCESS" && response.ok
      ? await responseUserId(response)
      : sessionBeforeLogout?.user.id;

  await recordSecurityEvent({
    eventType:
      eventType === "LOGIN_SUCCESS" && !response.ok
        ? "LOGIN_FAILED"
        : eventType,
    result: response.ok ? "SUCCESS" : "FAILURE",
    userId,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });

  return response;
}