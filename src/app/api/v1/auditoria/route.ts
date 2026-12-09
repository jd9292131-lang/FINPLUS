import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const events = await prisma.securityEvent.findMany({
      where: { companyId: tenant.companyId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return Response.json({ events });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS SECURITY AUDIT]", error);
    return Response.json(
      { error: "Não foi possível consultar os eventos de segurança." },
      { status: 500 },
    );
  }
}
