import { z } from "zod";
import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { recordSecurityEvent } from "@/core/audit";
import { prisma } from "@/lib/prisma";

const updateSettingsSchema = z.object({
  permissionMode: z.enum(["SIMPLE", "ADVANCED"]),
});

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const settings = await prisma.companySettings.findUnique({
      where: { companyId: tenant.companyId },
      select: { companyId: true, permissionMode: true, updatedAt: true },
    });

    if (!settings) {
      return Response.json(
        { error: "As definições da empresa não existem." },
        { status: 404 },
      );
    }

    return Response.json({ settings });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS ACCESS SETTINGS]", error);
    return Response.json(
      { error: "Não foi possível consultar as definições." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "O corpo da solicitação não contém JSON válido." },
        { status: 400 },
      );
    }

    const validation = updateSettingsSchema.safeParse(body);

    if (!validation.success) {
      return Response.json(
        { error: "Modo de permissões inválido." },
        { status: 400 },
      );
    }

    const previousSettings = await prisma.companySettings.findUnique({
      where: { companyId: tenant.companyId },
      select: { permissionMode: true },
    });

    if (!previousSettings) {
      return Response.json(
        { error: "As definições da empresa não existem." },
        { status: 404 },
      );
    }

    const settings = await prisma.$transaction(async (tx) => {
      const updatedSettings = await tx.companySettings.update({
        where: { companyId: tenant.companyId },
        data: { permissionMode: validation.data.permissionMode },
        select: { companyId: true, permissionMode: true, updatedAt: true },
      });

      if (previousSettings.permissionMode !== validation.data.permissionMode) {
        await recordSecurityEvent(
          {
            eventType: "PERMISSION_CHANGED",
            result: "SUCCESS",
            userId: tenant.userId,
            companyId: tenant.companyId,
            userAgent: request.headers.get("user-agent") ?? undefined,
            metadata: {
              setting: "permissionMode",
              previousMode: previousSettings.permissionMode,
              newMode: validation.data.permissionMode,
            },
          },
          tx,
        );
      }

      return updatedSettings;
    });

    return Response.json({ settings });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS ACCESS SETTINGS]", error);
    return Response.json(
      { error: "Não foi possível actualizar as definições." },
      { status: 500 },
    );
  }
}
