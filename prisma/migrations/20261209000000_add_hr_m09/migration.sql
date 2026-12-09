CREATE TYPE "HrStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "HrStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DepartmentRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DepartmentRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobPosition" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "HrStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "JobPosition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobPositionRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "jobPositionId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobPositionRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "departmentId" TEXT,
    "jobPositionId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "status" "HrStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmployeeRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeRemuneration" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "actorId" TEXT,
    "amount" DECIMAL(24,8) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmployeeRemuneration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Department_companyId_name_key" ON "Department"("companyId", "name");
CREATE INDEX "Department_companyId_status_name_idx" ON "Department"("companyId", "status", "name");
CREATE UNIQUE INDEX "DepartmentRevision_departmentId_version_key" ON "DepartmentRevision"("departmentId", "version");
CREATE INDEX "DepartmentRevision_companyId_departmentId_createdAt_idx" ON "DepartmentRevision"("companyId", "departmentId", "createdAt");
CREATE UNIQUE INDEX "JobPosition_companyId_name_key" ON "JobPosition"("companyId", "name");
CREATE INDEX "JobPosition_companyId_status_name_idx" ON "JobPosition"("companyId", "status", "name");
CREATE UNIQUE INDEX "JobPositionRevision_jobPositionId_version_key" ON "JobPositionRevision"("jobPositionId", "version");
CREATE INDEX "JobPositionRevision_companyId_jobPositionId_createdAt_idx" ON "JobPositionRevision"("companyId", "jobPositionId", "createdAt");
CREATE INDEX "Employee_companyId_status_name_idx" ON "Employee"("companyId", "status", "name");
CREATE INDEX "Employee_companyId_departmentId_name_idx" ON "Employee"("companyId", "departmentId", "name");
CREATE INDEX "Employee_companyId_jobPositionId_name_idx" ON "Employee"("companyId", "jobPositionId", "name");
CREATE UNIQUE INDEX "EmployeeRevision_employeeId_version_key" ON "EmployeeRevision"("employeeId", "version");
CREATE INDEX "EmployeeRevision_companyId_employeeId_createdAt_idx" ON "EmployeeRevision"("companyId", "employeeId", "createdAt");
CREATE INDEX "EmployeeRemuneration_companyId_employeeId_effectiveDate_idx" ON "EmployeeRemuneration"("companyId", "employeeId", "effectiveDate");

ALTER TABLE "Department" ADD CONSTRAINT "Department_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Department" ADD CONSTRAINT "Department_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DepartmentRevision" ADD CONSTRAINT "DepartmentRevision_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DepartmentRevision" ADD CONSTRAINT "DepartmentRevision_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DepartmentRevision" ADD CONSTRAINT "DepartmentRevision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JobPosition" ADD CONSTRAINT "JobPosition_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobPosition" ADD CONSTRAINT "JobPosition_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JobPositionRevision" ADD CONSTRAINT "JobPositionRevision_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobPositionRevision" ADD CONSTRAINT "JobPositionRevision_jobPositionId_fkey" FOREIGN KEY ("jobPositionId") REFERENCES "JobPosition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobPositionRevision" ADD CONSTRAINT "JobPositionRevision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_jobPositionId_fkey" FOREIGN KEY ("jobPositionId") REFERENCES "JobPosition"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmployeeRevision" ADD CONSTRAINT "EmployeeRevision_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeRevision" ADD CONSTRAINT "EmployeeRevision_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeRevision" ADD CONSTRAINT "EmployeeRevision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmployeeRemuneration" ADD CONSTRAINT "EmployeeRemuneration_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeRemuneration" ADD CONSTRAINT "EmployeeRemuneration_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeRemuneration" ADD CONSTRAINT "EmployeeRemuneration_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "moduleCode", "action", "createdAt", "updatedAt") VALUES
('rh_view', 'RH', 'view', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('rh_create', 'RH', 'create', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('rh_update', 'RH', 'update', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('rh_delete', 'RH', 'delete', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('rh_export', 'RH', 'export', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('rh_manage', 'RH', 'manage', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("moduleCode", "action") DO NOTHING;
