import { recordSecurityEvent } from "@/core/audit";
import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { employeeSchema } from "@/core/hr/schemas";
import { withHrTransactionLock } from "@/core/hr/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try {
    return { success: true as const, data: await request.json() };
  } catch {
    return { success: false as const };
  }
}

export async function GET(request: Request) {
  try {
    const tenant = await requireHrAuthorization(request, "view");
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.trim() ?? "";
    const status = params.get("status");
    const departmentId = params.get("departmentId")?.trim() ?? "";
    const jobPositionId = params.get("jobPositionId")?.trim() ?? "";
    if (status && status !== "ACTIVE" && status !== "INACTIVE") {
      return Response.json({ error: "O estado do colaborador é inválido." }, { status: 400 });
    }
    const rows = await prisma.employee.findMany({
      where: {
        companyId: tenant.companyId,
        ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(jobPositionId ? { jobPositionId } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { department: true, jobPosition: true },
      orderBy: [{ name: "asc" }],
      take: 501,
    });
    return Response.json({ employees: rows.slice(0, 500), hasMore: rows.length > 500 });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS HR EMPLOYEES]", error);
    return Response.json({ error: "Não foi possível consultar os colaboradores." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireHrAuthorization(request, "create");
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = employeeSchema.safeParse(body.data);
    if (!parsed.success) return Response.json({ error: "Os dados do colaborador são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });

    const input = parsed.data;
    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      if (input.departmentId) {
        const department = await tx.department.findFirst({ where: { id: input.departmentId, companyId: tenant.companyId, status: "ACTIVE" }, select: { id: true } });
        if (!department) return { kind: "invalid_department" as const };
      }
      if (input.jobPositionId) {
        const position = await tx.jobPosition.findFirst({ where: { id: input.jobPositionId, companyId: tenant.companyId, status: "ACTIVE" }, select: { id: true } });
        if (!position) return { kind: "invalid_position" as const };
      }
      const employee = await tx.employee.create({
        data: {
          companyId: tenant.companyId,
          createdById: tenant.userId,
          name: input.name,
          email: input.email ?? null,
          phone: input.phone ?? null,
          departmentId: input.departmentId ?? null,
          jobPositionId: input.jobPositionId ?? null,
        },
        include: { department: true, jobPosition: true },
      });
      await recordSecurityEvent({ eventType: "EMPLOYEE_CREATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "EMPLOYEE_CREATED", employeeId: employee.id } }, tx);
      return { kind: "created" as const, employee };
    }));

    if (result.kind === "invalid_department") return Response.json({ error: "O departamento indicado não existe ou está inactivo nesta empresa." }, { status: 400 });
    if (result.kind === "invalid_position") return Response.json({ error: "A função indicada não existe ou está inactiva nesta empresa." }, { status: 400 });
    return Response.json({ employee: result.employee }, { status: 201 });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS HR EMPLOYEE CREATE]", error);
    return Response.json({ error: "Não foi possível guardar o colaborador." }, { status: 500 });
  }
}
