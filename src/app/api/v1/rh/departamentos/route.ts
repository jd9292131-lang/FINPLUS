import { recordSecurityEvent } from "@/core/audit";
import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { departmentSchema } from "@/core/hr/schemas";
import { withHrTransactionLock } from "@/core/hr/transaction";
import { prisma } from "@/lib/prisma";

async function readJson(request: Request) {
  try { return { success: true as const, data: await request.json() }; } catch { return { success: false as const }; }
}

export async function GET(request: Request) {
  try {
    const tenant = await requireHrAuthorization(request, "view");
    const params = new URL(request.url).searchParams;
    const q = params.get("q")?.trim() ?? "";
    const status = params.get("status") ?? "";
    if (status && status !== "ACTIVE" && status !== "INACTIVE") return Response.json({ error: "O estado do departamento é inválido." }, { status: 400 });
    const departments = await prisma.department.findMany({
      where: { companyId: tenant.companyId, ...(status ? { status: status as "ACTIVE" | "INACTIVE" } : {}), ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
      include: { _count: { select: { employees: true } } },
      orderBy: { name: "asc" },
      take: 501,
    });
    return Response.json({ departments: departments.slice(0, 500), hasMore: departments.length > 500 });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS RH DEPARTMENTS]", error);
    return Response.json({ error: "Não foi possível consultar os departamentos." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireHrAuthorization(request, "create");
    const body = await readJson(request);
    if (!body.success) return Response.json({ error: "O pedido não contém JSON válido." }, { status: 400 });
    const parsed = departmentSchema.safeParse(body.data);
    if (!parsed.success) return Response.json({ error: "Os dados do departamento são inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
    const result = await prisma.$transaction((tx) => withHrTransactionLock(tx, async () => {
      const duplicate = await tx.department.findFirst({ where: { companyId: tenant.companyId, name: parsed.data.name }, select: { id: true } });
      if (duplicate) return { kind: "duplicate" as const };
      const department = await tx.department.create({ data: { companyId: tenant.companyId, createdById: tenant.userId, name: parsed.data.name, description: parsed.data.description ?? null } });
      await recordSecurityEvent({ eventType: "DEPARTMENT_CREATED", result: "SUCCESS", userId: tenant.userId, companyId: tenant.companyId, metadata: { operation: "DEPARTMENT_CREATED", departmentId: department.id } }, tx);
      return { kind: "created" as const, department };
    }));
    if (result.kind === "duplicate") return Response.json({ error: "Já existe um departamento com esse nome nesta empresa." }, { status: 409 });
    return Response.json({ department: result.department }, { status: 201 });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS RH DEPARTMENT CREATE]", error);
    return Response.json({ error: "Não foi possível guardar o departamento." }, { status: 500 });
  }
}
