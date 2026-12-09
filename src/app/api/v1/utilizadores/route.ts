import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireCompanyOwner(request);
    const memberships = await prisma.companyMembership.findMany({
      where: { companyId: tenant.companyId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            emailVerified: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return Response.json({ memberships });
  } catch (error) {
    const response = authErrorResponse(error);

    if (response) {
      return response;
    }

    console.error("[FINPLUS USERS]", error);
    return Response.json(
      { error: "Não foi possível consultar os utilizadores." },
      { status: 500 },
    );
  }
}
