CREATE TYPE "DataImportStatus" AS ENUM (
    'DRAFT',
    'READY',
    'IMPORTED',
    'REJECTED'
);

CREATE TYPE "DataValidationStatus" AS ENUM (
    'PENDING',
    'VALID',
    'WARNING',
    'INVALID'
);

CREATE TABLE "DataImportBatch" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "dataType" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "fileFormat" TEXT,
    "originalFileName" TEXT,
    "fileSha256" TEXT,
    "sheetName" TEXT,
    "periodStart" DATE,
    "periodEnd" DATE,
    "headers" JSONB NOT NULL,
    "sourceRows" JSONB NOT NULL,
    "stagedRows" JSONB NOT NULL,
    "sourceRowNumbers" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    "fieldMappings" JSONB NOT NULL DEFAULT '[]'::JSONB,
    "validationReport" JSONB,
    "status" "DataImportStatus" NOT NULL DEFAULT 'DRAFT',
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "validCount" INTEGER NOT NULL DEFAULT 0,
    "warningCount" INTEGER NOT NULL DEFAULT 0,
    "invalidCount" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DataImportBatch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DataImportBatchRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeMappings" JSONB NOT NULL,
    "afterMappings" JSONB NOT NULL,
    "beforeStagedRows" JSONB NOT NULL,
    "afterStagedRows" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DataImportBatchRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyDataRecord" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "createdById" TEXT,
    "dataType" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "periodStart" DATE,
    "periodEnd" DATE,
    "sourceRow" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "sourceData" JSONB NOT NULL,
    "fieldMappings" JSONB NOT NULL,
    "validationStatus" "DataValidationStatus" NOT NULL,
    "validationIssues" JSONB NOT NULL,
    "duplicateFingerprint" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyDataRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyDataRecordHistory" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforePayload" JSONB NOT NULL,
    "afterPayload" JSONB NOT NULL,
    "beforeValidationStatus" "DataValidationStatus" NOT NULL,
    "afterValidationStatus" "DataValidationStatus" NOT NULL,
    "beforeValidationIssues" JSONB NOT NULL,
    "afterValidationIssues" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompanyDataRecordHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DataImportBatchRevision_batchId_version_key"
    ON "DataImportBatchRevision"("batchId", "version");
CREATE INDEX "DataImportBatchRevision_companyId_batchId_createdAt_idx"
    ON "DataImportBatchRevision"("companyId", "batchId", "createdAt");
CREATE INDEX "DataImportBatch_companyId_createdAt_idx"
    ON "DataImportBatch"("companyId", "createdAt");
CREATE INDEX "DataImportBatch_companyId_status_idx"
    ON "DataImportBatch"("companyId", "status");
CREATE INDEX "DataImportBatch_companyId_dataType_periodStart_idx"
    ON "DataImportBatch"("companyId", "dataType", "periodStart");

CREATE UNIQUE INDEX "CompanyDataRecord_batchId_sourceRow_key"
    ON "CompanyDataRecord"("batchId", "sourceRow");
CREATE INDEX "CompanyDataRecord_companyId_dataType_periodStart_idx"
    ON "CompanyDataRecord"("companyId", "dataType", "periodStart");
CREATE INDEX "CompanyDataRecord_companyId_duplicateFingerprint_idx"
    ON "CompanyDataRecord"("companyId", "duplicateFingerprint");
CREATE INDEX "CompanyDataRecord_companyId_validationStatus_createdAt_idx"
    ON "CompanyDataRecord"("companyId", "validationStatus", "createdAt");

CREATE UNIQUE INDEX "CompanyDataRecordHistory_recordId_version_key"
    ON "CompanyDataRecordHistory"("recordId", "version");
CREATE INDEX "CompanyDataRecordHistory_companyId_recordId_createdAt_idx"
    ON "CompanyDataRecordHistory"("companyId", "recordId", "createdAt");

ALTER TABLE "DataImportBatch"
    ADD CONSTRAINT "DataImportBatch_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DataImportBatch"
    ADD CONSTRAINT "DataImportBatch_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DataImportBatchRevision"
    ADD CONSTRAINT "DataImportBatchRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DataImportBatchRevision"
    ADD CONSTRAINT "DataImportBatchRevision_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "DataImportBatch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DataImportBatchRevision"
    ADD CONSTRAINT "DataImportBatchRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CompanyDataRecord"
    ADD CONSTRAINT "CompanyDataRecord_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataRecord"
    ADD CONSTRAINT "CompanyDataRecord_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "DataImportBatch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataRecord"
    ADD CONSTRAINT "CompanyDataRecord_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CompanyDataRecordHistory"
    ADD CONSTRAINT "CompanyDataRecordHistory_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataRecordHistory"
    ADD CONSTRAINT "CompanyDataRecordHistory_recordId_fkey"
    FOREIGN KEY ("recordId") REFERENCES "CompanyDataRecord"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyDataRecordHistory"
    ADD CONSTRAINT "CompanyDataRecordHistory_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
