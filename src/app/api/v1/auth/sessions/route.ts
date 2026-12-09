import { z } from "zod";
import { authErrorResponse } from "@/core/auth";
import { getTenantContext } from "@/core/tenancy";
import { recordSecurityEvent } from "@/core/audit";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const revokeSessionSchema = z.object({
  sessionId: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    const tenant = await getTenantContext(request);
    const sessions = await auth.api.listSessions({
      headers: request.headers,
    });

    return Response.json(
      {
        sessions: sessions.map((session) => ({
          id: session.id,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          current: session.id === tenant.sessionId,
        })),
      },
    );
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS SESSIONS]", error);
    return Response.json(
      { error: "Não foi possível consultar as sessões." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const tenant = await getTenantContext(request);
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    const validation = revokeSessionSchema.safeParse(body);

    if (!validation.success) {
      return Response.json(
        { error: "Identificador de sessão inválido." },
        { status: 400 },
      );
    }

    const session = await prisma.session.findFirst({
      where: {
        id: validation.data.sessionId,
        userId: tenant.userId,
      },
      select: { token: true },
    });

    if (!session) {
      return Response.json(
        { error: "A sessão não existe ou não pertence ao utilizador." },
        { status: 404 },
      );
    }

    await auth.api.revokeSession({
      headers: request.headers,
      body: { token: session.token },
    });

    await recordSecurityEvent({
      eventType: "SESSION_REVOKED",
      result: "SUCCESS",
      userId: tenant.userId,
      companyId: tenant.companyId,
      userAgent: request.headers.get("user-agent") ?? undefined,
      metadata: { sessionId: validation.data.sessionId },
    });

    return Response.json({ success: true });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS SESSIONS]", error);
    return Response.json(
      { error: "Não foi possível revogar a sessão." },
      { status: 500 },
    );
  }
}
