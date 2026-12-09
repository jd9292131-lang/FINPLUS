import { authErrorResponse, requireCompanyOwner } from "@/core/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const tenant = await requireCompanyOwner(request);
    const { batchId } = await context.params;
    const batch = await prisma.dataImportBatch.findFirst({
      where: { id: batchId, companyId: tenant.companyId },
      include: {
        revisions: {
          where: { companyId: tenant.companyId },
          orderBy: { createdAt: "desc" },
          include: {
            actor: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    if (!batch) {
      return Response.json({ error: "Importação não encontrada." }, { status: 404 });
    }

    return Response.json({ batch });
  } catch (error) {
    const response = authErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS DATA IMPORT]", error);
    return Response.json(
      { error: "Não foi possível consultar a importação." },
      { status: 500 },
    );
  }
}
