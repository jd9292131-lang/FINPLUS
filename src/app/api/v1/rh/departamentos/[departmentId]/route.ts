import { recordSecurityEvent } from "@/core/audit";
import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { departmentStatusSchema, updateDepartmentSchema } from "@/core/hr/schemas";
import { withHrTransactionLock } from "@/core/hr/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try { return { success: true as const, data: await request.json() }; } catch { return { success: false as const }; }
}

export async function PATCH(request: Request, context: { params: Promise<{ departmentId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "update");
    const { departmentId } = await context.params;
    const body = await readJson(request); if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = updateDepartmentSchema.safeParse(body.data); if (!parsed.success) return Response.json({ error: "Os dados do departamento são inválidos." }, { status: 400 });
    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      const department = await tx.department.findFirst({ where: { id: departmentId, companyId: tenant.companyId } }); if (!department) return { kind: "not_found" as const }; if (department.version !== parsed.data.version) return { kind: "stale" as const };
      const duplicate = await tx.department.findFirst({ where: { companyId: tenant.companyId, name: parsed.data.name, id: { not: departmentId } }, select: { id: true } }); if (duplicate) return { kind: "duplicate" as const };
      const before = { name: department.name, description: department.description, status: department.status, version: department.version }; const after = { name: parsed.data.name, description: parsed.data.description ?? null, status: department.status, version: department.version + 1 };
      if (JSON.stringify(before) === JSON.stringify(after)) return { kind: "unchanged" as const };
      await tx.departmentRevision.create({ data: { companyId: tenant.companyId, departmentId, actorId: tenant.userId, version: department.version + 1, reason: parsed.data.reason, beforeSnapshot: before, afterSnapshot: after } });
      const updated = await tx.department.update({ where: { id: departmentId }, data: { name: parsed.data.name, description: parsed.data.description ?? null, version: department.version + 1 } });
      await recordSecurityEvent({ eventType: "DEPARTMENT_UPDATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "DEPARTMENT_UPDATED", departmentId, version: updated.version, reason: parsed.data.reason } }, tx);
      return { kind: "updated" as const, department: updated };
    }));
    if (result.kind === "not_found") return Response.json({ error: "Departamento não encontrado." }, { status: 404 }); if (result.kind === "stale") return Response.json({ error: "O departamento foi alterado. Actualize antes de guardar." }, { status: 409 }); if (result.kind === "duplicate") return Response.json({ error: "Já existe outro departamento com esse nome." }, { status: 409 }); if (result.kind === "unchanged") return Response.json({ message: "Não foram detectadas alterações." }); return Response.json({ department: result.department });
  } catch (error) { const response = hrAuthErrorResponse(error); if (response) return response; console.error("[FINPLUS RH DEPARTMENT UPDATE]", error); return Response.json({ error: "Não foi possível guardar o departamento." }, { status: 500 }); }
}

export async function DELETE(request: Request, context: { params: Promise<{ departmentId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "delete"); const { departmentId } = await context.params; const body = await readJson(request); if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = departmentStatusSchema.safeParse(body.data); if (!parsed.success) return Response.json({ error: "Indique a versão e o motivo da inactivação." }, { status: 400 });
    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      const department = await tx.department.findFirst({ where: { id: departmentId, companyId: tenant.companyId } }); if (!department) return { kind: "not_found" as const }; if (department.version !== parsed.data.version) return { kind: "stale" as const }; if (department.status === "INACTIVE") return { kind: "inactive" as const };
      const nextVersion = department.version + 1; await tx.departmentRevision.create({ data: { companyId: tenant.companyId, departmentId, actorId: tenant.userId, version: nextVersion, reason: parsed.data.reason, beforeSnapshot: { status: department.status, version: department.version }, afterSnapshot: { status: "INACTIVE", version: nextVersion } } });
      const updated = await tx.department.update({ where: { id: departmentId }, data: { status: "INACTIVE", version: nextVersion } }); await recordSecurityEvent({ eventType: "DEPARTMENT_INACTIVATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "DEPARTMENT_INACTIVATED", departmentId, version: nextVersion, reason: parsed.data.reason } }, tx); return { kind: "updated" as const, department: updated };
    }));
    if (result.kind === "not_found") return Response.json({ error: "Departamento não encontrado." }, { status: 404 }); if (result.kind === "stale") return Response.json({ error: "O departamento foi alterado. Actualize antes de guardar." }, { status: 409 }); if (result.kind === "inactive") return Response.json({ error: "O departamento já se encontra inactivo." }, { status: 409 }); return Response.json({ department: result.department });
  } catch (error) { const response = hrAuthErrorResponse(error); if (response) return response; console.error("[FINPLUS RH DEPARTMENT INACTIVATE]", error); return Response.json({ error: "Não foi possível inactivar o departamento." }, { status: 500 }); }
}
