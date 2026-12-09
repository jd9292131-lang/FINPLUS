import { recordSecurityEvent } from "@/core/audit";
import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { employeeStatusSchema, updateEmployeeSchema } from "@/core/hr/schemas";
import { withHrTransactionLock } from "@/core/hr/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

export async function GET(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "view");
    const { employeeId } = await context.params;
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: tenant.companyId },
      include: {
        department: true,
        jobPosition: true,
        remunerations: { orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }], include: { actor: { select: { name: true } } } },
        revisions: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } },
      },
    });
    if (!employee) return Response.json({ error: "Colaborador não encontrado." }, { status: 404 });
    return Response.json({
      employee: {
        ...employee,
        remunerations: employee.remunerations.map((item) => ({ ...item, amount: item.amount.toString(), effectiveDate: item.effectiveDate.toISOString().slice(0, 10) })),
      },
    });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS HR EMPLOYEE]", error);
    return Response.json({ error: "Não foi possível consultar o colaborador." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "update");
    const { employeeId } = await context.params;
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = updateEmployeeSchema.safeParse(body.data);
    if (!parsed.success) return Response.json({ error: "Os dados do colaborador são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const input = parsed.data;

    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      const employee = await tx.employee.findFirst({ where: { id: employeeId, companyId: tenant.companyId } });
      if (!employee) return { kind: "not_found" as const };
      if (employee.version !== input.version) return { kind: "stale" as const };
      if (input.departmentId) {
        if (!await tx.department.findFirst({ where: { id: input.departmentId, companyId: tenant.companyId, status: "ACTIVE" }, select: { id: true } })) return { kind: "invalid_department" as const };
      }
      if (input.jobPositionId) {
        if (!await tx.jobPosition.findFirst({ where: { id: input.jobPositionId, companyId: tenant.companyId, status: "ACTIVE" }, select: { id: true } })) return { kind: "invalid_position" as const };
      }
      const before = { name: employee.name, email: employee.email, phone: employee.phone, departmentId: employee.departmentId, jobPositionId: employee.jobPositionId, status: employee.status, version: employee.version };
      const after = { name: input.name, email: input.email ?? null, phone: input.phone ?? null, departmentId: input.departmentId ?? null, jobPositionId: input.jobPositionId ?? null, status: employee.status, version: employee.version + 1 };
      if (JSON.stringify(before) === JSON.stringify(after)) return { kind: "unchanged" as const };
      await tx.employeeRevision.create({ data: { companyId: tenant.companyId, employeeId, actorId: tenant.userId, version: employee.version + 1, reason: input.reason, beforeSnapshot: before, afterSnapshot: after } });
      const updated = await tx.employee.update({ where: { id: employeeId }, data: { name: input.name, email: input.email ?? null, phone: input.phone ?? null, departmentId: input.departmentId ?? null, jobPositionId: input.jobPositionId ?? null, version: employee.version + 1 }, include: { department: true, jobPosition: true } });
      await recordSecurityEvent({ eventType: "EMPLOYEE_UPDATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "EMPLOYEE_UPDATED", employeeId, version: updated.version, reason: input.reason } }, tx);
      return { kind: "updated" as const, employee: updated };
    }));

    if (result.kind === "not_found") return Response.json({ error: "Colaborador não encontrado." }, { status: 404 });
    if (result.kind === "stale") return Response.json({ error: "O colaborador foi alterado. Actualize antes de guardar." }, { status: 409 });
    if (result.kind === "invalid_department") return Response.json({ error: "O departamento indicado não existe ou está inactivo nesta empresa." }, { status: 400 });
    if (result.kind === "invalid_position") return Response.json({ error: "A função indicada não existe ou está inactiva nesta empresa." }, { status: 400 });
    if (result.kind === "unchanged") return Response.json({ message: "Não foram detectadas alterações." });
    return Response.json({ employee: result.employee });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS HR EMPLOYEE UPDATE]", error);
    return Response.json({ error: "Não foi possível guardar a correcção do colaborador." }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ employeeId: string }> }) {
  try {
    const tenant = await requireHrAuthorization(request, "delete");
    const { employeeId } = await context.params;
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = employeeStatusSchema.safeParse(body.data);
    if (!parsed.success) return Response.json({ error: "Indique a versão e o motivo da inactivação." }, { status: 400 });

    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      const employee = await tx.employee.findFirst({ where: { id: employeeId, companyId: tenant.companyId } });
      if (!employee) return { kind: "not_found" as const };
      if (employee.version !== parsed.data.version) return { kind: "stale" as const };
      if (employee.status === "INACTIVE") return { kind: "inactive" as const };
      const nextVersion = employee.version + 1;
      await tx.employeeRevision.create({ data: { companyId: tenant.companyId, employeeId, actorId: tenant.userId, version: nextVersion, reason: parsed.data.reason, beforeSnapshot: { status: employee.status, version: employee.version }, afterSnapshot: { status: "INACTIVE", version: nextVersion } } });
      const updated = await tx.employee.update({ where: { id: employeeId }, data: { status: "INACTIVE", version: nextVersion } });
      await recordSecurityEvent({ eventType: "EMPLOYEE_INACTIVATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "EMPLOYEE_INACTIVATED", employeeId, version: nextVersion, reason: parsed.data.reason } }, tx);
      return { kind: "updated" as const, employee: updated };
    }));

    if (result.kind === "not_found") return Response.json({ error: "Colaborador não encontrado." }, { status: 404 });
    if (result.kind === "stale") return Response.json({ error: "O colaborador foi alterado. Actualize antes de guardar." }, { status: 409 });
    if (result.kind === "inactive") return Response.json({ error: "O colaborador já se encontra inactivo." }, { status: 409 });
    return Response.json({ employee: result.employee });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS HR EMPLOYEE INACTIVATE]", error);
    return Response.json({ error: "Não foi possível inactivar o colaborador." }, { status: 500 });
  }
}
