import { Prisma } from "@/generated/prisma/client";
import { recordSecurityEvent } from "@/core/audit";
import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { remunerationSchema } from "@/core/hr/schemas";
import { withHrTransactionLock } from "@/core/hr/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) { try { return { success: true as const, data: await request.json() }; } catch { return { success: false as const }; } }

export async function POST(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "update"); const { employeeId } = await context.params; const body = await readJson(request); if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = remunerationSchema.safeParse(body.data); if (!parsed.success) return Response.json({ error: "Os dados remuneratórios são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => { const employee = await tx.employee.findFirst({ where: { id: employeeId, companyId: tenant.companyId }, select: { id: true } }); if (!employee) return { kind: "not_found" as const }; const record = await tx.employeeRemuneration.create({ data: { companyId: tenant.companyId, employeeId, actorId: tenant.userId, amount: new Prisma.Decimal(parsed.data.amount), currencyCode: parsed.data.currencyCode, effectiveDate: new Date(`${parsed.data.effectiveDate}T00:00:00.000Z`), notes: parsed.data.notes ?? null } }); await recordSecurityEvent({ eventType: "EMPLOYEE_REMUNERATION_RECORDED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "EMPLOYEE_REMUNERATION_RECORDED", employeeId, remunerationId: record.id, currencyCode: record.currencyCode } }, tx); return { kind: "created" as const, record }; }));
    if (result.kind === "not_found") return Response.json({ error: "Colaborador não encontrado." }, { status: 404 }); return Response.json({ remuneration: { ...result.record, amount: result.record.amount.toString(), effectiveDate: result.record.effectiveDate.toISOString().slice(0, 10) } }, { status: 201 });
  } catch (error) { const response = hrAuthErrorResponse(error); if (response) return response; console.error("[FINPLUS HR REMUNERATION]", error); return Response.json({ error: "Não foi possível guardar a remuneração." }, { status: 500 }); }
}
