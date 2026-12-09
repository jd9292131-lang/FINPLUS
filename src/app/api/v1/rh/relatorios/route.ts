import { hrAuthErrorResponse, requireHrAuthorization } from "@/core/hr/authorization";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const tenant = await requireHrAuthorization(request, "view");
    const [active, inactive, withDepartment, withPosition, departments, positions] = await Promise.all([
      prisma.employee.count({ where: { companyId: tenant.companyId, status: "ACTIVE" } }),
      prisma.employee.count({ where: { companyId: tenant.companyId, status: "INACTIVE" } }),
      prisma.employee.count({ where: { companyId: tenant.companyId, departmentId: { not: null } } }),
      prisma.employee.count({ where: { companyId: tenant.companyId, jobPositionId: { not: null } } }),
      prisma.department.findMany({ where: { companyId: tenant.companyId }, select: { id: true, name: true, status: true, _count: { select: { employees: true } } }, orderBy: { name: "asc" } }),
      prisma.jobPosition.findMany({ where: { companyId: tenant.companyId }, select: { id: true, name: true, status: true, _count: { select: { employees: true } } }, orderBy: { name: "asc" } }),
    ]);
    return Response.json({
      employees: { active, inactive, withDepartment, withPosition },
      departments: departments.map((item) => ({ id: item.id, name: item.name, status: item.status, employeeCount: item._count.employees })),
      positions: positions.map((item) => ({ id: item.id, name: item.name, status: item.status, employeeCount: item._count.employees })),
    });
  } catch (error) {
    const response = hrAuthErrorResponse(error);
    if (response) return response;
    console.error("[FINPLUS RH REPORT]", error);
    return Response.json({ error: "Não foi possível consultar o relatório de recursos humanos." }, { status: 500 });
  }
}
