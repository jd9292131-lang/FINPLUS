CREATE TYPE "CompanyStatus" AS ENUM (
    'DRAFT',
    'ONBOARDING',
    'CONFIGURADA',
    'AGUARDA_DADOS',
    'ACTIVA'
);

CREATE TYPE "CompanyOnboardingStep" AS ENUM (
    'IDENTIFICATION',
    'ACTIVITY',
    'DIMENSION',
    'LOCATION',
    'FINANCIAL',
    'MODULES',
    'DATA_SOURCES',
    'DATA_AVAILABILITY',
    'GOALS',
    'USERS',
    'REVIEW'
);

CREATE TYPE "DataAvailabilityStatus" AS ENUM (
    'NA',
    'SEM_DADOS',
    'COM_DADOS'
);

ALTER TABLE "Company"
    ADD COLUMN "legalName" TEXT,
    ADD COLUMN "entityType" TEXT,
    ADD COLUMN "activityStartDate" DATE,
    ADD COLUMN "logoDataUrl" TEXT,
    ADD COLUMN "website" TEXT,
    ADD COLUMN "employeeCount" INTEGER,
    ADD COLUMN "annualTurnover" DECIMAL(24,8),
    ADD COLUMN "totalAssets" DECIMAL(24,8),
    ADD COLUMN "sizeClassification" TEXT,
    ADD COLUMN "status" "CompanyStatus" NOT NULL DEFAULT 'DRAFT';

ALTER TABLE "CompanySettings"
    ADD COLUMN "primaryCurrency" TEXT NOT NULL DEFAULT 'AOA',
    ADD COLUMN "secondaryCurrencies" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "fiscalYearStart" DATE,
    ADD COLUMN "fiscalYearEnd" DATE,
    ADD COLUMN "timezone" TEXT;

CREATE TABLE "CompanyLocation" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "province" TEXT,
    "municipality" TEXT,
    "commune" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyLocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyActivity" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "activityName" TEXT NOT NULL,
    "classificationCode" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyModule" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "moduleName" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyModule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyDataSource" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyDataSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyDataAvailability" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "dataType" TEXT NOT NULL,
    "status" "DataAvailabilityStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyDataAvailability_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyGoal" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "indicatorLabel" TEXT NOT NULL,
    "kpiCode" TEXT,
    "targetValue" DECIMAL(24,8) NOT NULL,
    "period" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyGoal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyOnboarding" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "currentStep" "CompanyOnboardingStep" NOT NULL DEFAULT 'IDENTIFICATION',
    "completedSteps" "CompanyOnboardingStep"[] NOT NULL DEFAULT ARRAY[]::"CompanyOnboardingStep"[],
    "completionPercentage" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyOnboarding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CompanyLocation_companyId_key" ON "CompanyLocation"("companyId");
CREATE INDEX "CompanyActivity_companyId_isPrimary_idx" ON "CompanyActivity"("companyId", "isPrimary");
CREATE UNIQUE INDEX "CompanyModule_companyId_moduleName_key" ON "CompanyModule"("companyId", "moduleName");
CREATE INDEX "CompanyModule_companyId_enabled_idx" ON "CompanyModule"("companyId", "enabled");
CREATE UNIQUE INDEX "CompanyDataSource_companyId_sourceType_key" ON "CompanyDataSource"("companyId", "sourceType");
CREATE UNIQUE INDEX "CompanyDataAvailability_companyId_dataType_key" ON "CompanyDataAvailability"("companyId", "dataType");
CREATE INDEX "CompanyGoal_companyId_startDate_endDate_idx" ON "CompanyGoal"("companyId", "startDate", "endDate");
CREATE UNIQUE INDEX "CompanyOnboarding_companyId_key" ON "CompanyOnboarding"("companyId");

ALTER TABLE "CompanyLocation"
    ADD CONSTRAINT "CompanyLocation_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyActivity"
    ADD CONSTRAINT "CompanyActivity_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyModule"
    ADD CONSTRAINT "CompanyModule_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataSource"
    ADD CONSTRAINT "CompanyDataSource_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataAvailability"
    ADD CONSTRAINT "CompanyDataAvailability_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyGoal"
    ADD CONSTRAINT "CompanyGoal_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyOnboarding"
    ADD CONSTRAINT "CompanyOnboarding_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "CompanyLocation" (
    "id",
    "companyId",
    "address",
    "createdAt",
    "updatedAt"
)
SELECT
    'location_' || "id",
    "id",
    "address",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Company"
WHERE "address" IS NOT NULL
ON CONFLICT ("companyId") DO NOTHING;

INSERT INTO "CompanyOnboarding" (
    "id",
    "companyId",
    "currentStep",
    "completedSteps",
    "completionPercentage",
    "createdAt",
    "updatedAt"
)
SELECT
    'onboarding_' || "id",
    "id",
    'IDENTIFICATION',
    ARRAY[]::"CompanyOnboardingStep"[],
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Company"
ON CONFLICT ("companyId") DO NOTHING;
