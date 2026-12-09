CREATE TYPE "FinancialEntryType" AS ENUM ('REVENUE', 'COST', 'EXPENSE');
CREATE TYPE "FinancialEntryStatus" AS ENUM ('ACTIVE', 'VOIDED');
CREATE TYPE "TreasuryAccountType" AS ENUM ('CASH', 'BANK');
CREATE TYPE "TreasuryMovementDirection" AS ENUM ('INFLOW', 'OUTFLOW');
CREATE TYPE "TreasuryMovementStatus" AS ENUM ('POSTED', 'VOIDED');

CREATE TABLE "FinancialEntry" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "entryType" "FinancialEntryType" NOT NULL,
    "status" "FinancialEntryStatus" NOT NULL DEFAULT 'ACTIVE',
    "description" TEXT NOT NULL,
    "amount" DECIMAL(24,8) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "occurredOn" DATE NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'Registos manuais',
    "classification" TEXT,
    "counterpartyLabel" TEXT,
    "externalReference" TEXT,
    "duplicateFingerprint" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FinancialEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FinancialEntryRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FinancialEntryRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TreasuryAccount" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "accountType" "TreasuryAccountType" NOT NULL,
    "name" TEXT NOT NULL,
    "institutionName" TEXT,
    "currencyCode" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TreasuryAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TreasuryAccountRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TreasuryAccountRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TreasuryMovement" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdById" TEXT,
    "direction" "TreasuryMovementDirection" NOT NULL,
    "status" "TreasuryMovementStatus" NOT NULL DEFAULT 'POSTED',
    "description" TEXT NOT NULL,
    "amount" DECIMAL(24,8) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "occurredOn" DATE NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'Registos manuais',
    "externalReference" TEXT,
    "duplicateFingerprint" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TreasuryMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TreasuryMovementRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "movementId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TreasuryMovementRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FinancialEntry_companyId_duplicateFingerprint_key"
    ON "FinancialEntry"("companyId", "duplicateFingerprint");
CREATE INDEX "FinancialEntry_companyId_occurredOn_entryType_idx"
    ON "FinancialEntry"("companyId", "occurredOn", "entryType");
CREATE INDEX "FinancialEntry_companyId_status_occurredOn_idx"
    ON "FinancialEntry"("companyId", "status", "occurredOn");
CREATE UNIQUE INDEX "FinancialEntryRevision_entryId_version_key"
    ON "FinancialEntryRevision"("entryId", "version");
CREATE INDEX "FinancialEntryRevision_companyId_entryId_createdAt_idx"
    ON "FinancialEntryRevision"("companyId", "entryId", "createdAt");

CREATE UNIQUE INDEX "TreasuryAccount_companyId_name_key"
    ON "TreasuryAccount"("companyId", "name");
CREATE INDEX "TreasuryAccount_companyId_accountType_isActive_idx"
    ON "TreasuryAccount"("companyId", "accountType", "isActive");
CREATE UNIQUE INDEX "TreasuryAccountRevision_accountId_version_key"
    ON "TreasuryAccountRevision"("accountId", "version");
CREATE INDEX "TreasuryAccountRevision_companyId_accountId_createdAt_idx"
    ON "TreasuryAccountRevision"("companyId", "accountId", "createdAt");

CREATE UNIQUE INDEX "TreasuryMovement_companyId_duplicateFingerprint_key"
    ON "TreasuryMovement"("companyId", "duplicateFingerprint");
CREATE INDEX "TreasuryMovement_companyId_occurredOn_direction_idx"
    ON "TreasuryMovement"("companyId", "occurredOn", "direction");
CREATE INDEX "TreasuryMovement_accountId_occurredOn_status_idx"
    ON "TreasuryMovement"("accountId", "occurredOn", "status");
CREATE UNIQUE INDEX "TreasuryMovementRevision_movementId_version_key"
    ON "TreasuryMovementRevision"("movementId", "version");
CREATE INDEX "TreasuryMovementRevision_companyId_movementId_createdAt_idx"
    ON "TreasuryMovementRevision"("companyId", "movementId", "createdAt");

ALTER TABLE "FinancialEntry"
    ADD CONSTRAINT "FinancialEntry_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FinancialEntry"
    ADD CONSTRAINT "FinancialEntry_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FinancialEntryRevision"
    ADD CONSTRAINT "FinancialEntryRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FinancialEntryRevision"
    ADD CONSTRAINT "FinancialEntryRevision_entryId_fkey"
    FOREIGN KEY ("entryId") REFERENCES "FinancialEntry"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FinancialEntryRevision"
    ADD CONSTRAINT "FinancialEntryRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TreasuryAccount"
    ADD CONSTRAINT "TreasuryAccount_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryAccount"
    ADD CONSTRAINT "TreasuryAccount_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TreasuryAccountRevision"
    ADD CONSTRAINT "TreasuryAccountRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryAccountRevision"
    ADD CONSTRAINT "TreasuryAccountRevision_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "TreasuryAccount"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryAccountRevision"
    ADD CONSTRAINT "TreasuryAccountRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TreasuryMovement"
    ADD CONSTRAINT "TreasuryMovement_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryMovement"
    ADD CONSTRAINT "TreasuryMovement_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "TreasuryAccount"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryMovement"
    ADD CONSTRAINT "TreasuryMovement_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TreasuryMovementRevision"
    ADD CONSTRAINT "TreasuryMovementRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryMovementRevision"
    ADD CONSTRAINT "TreasuryMovementRevision_movementId_fkey"
    FOREIGN KEY ("movementId") REFERENCES "TreasuryMovement"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TreasuryMovementRevision"
    ADD CONSTRAINT "TreasuryMovementRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
