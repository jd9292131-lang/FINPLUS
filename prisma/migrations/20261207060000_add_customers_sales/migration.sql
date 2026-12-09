CREATE TYPE "CommercialCustomerStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "SaleStatus" AS ENUM ('ACTIVE', 'VOIDED');

CREATE TABLE "CommercialCustomer" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "name" TEXT NOT NULL,
    "identificationType" TEXT,
    "identificationNumber" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "classification" TEXT,
    "status" "CommercialCustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "duplicateFingerprint" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CommercialCustomer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CommercialCustomerRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommercialCustomerRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Sale" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "customerId" TEXT,
    "createdById" TEXT,
    "occurredOn" DATE NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'ACTIVE',
    "description" TEXT,
    "externalReference" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'Registos manuais',
    "subtotal" DECIMAL(24,8) NOT NULL,
    "discountTotal" DECIMAL(24,8) NOT NULL,
    "totalAmount" DECIMAL(24,8) NOT NULL,
    "duplicateFingerprint" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SaleItem" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(24,8) NOT NULL,
    "unitPrice" DECIMAL(24,8) NOT NULL,
    "discount" DECIMAL(24,8) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(24,8) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SaleItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SaleRevision" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "actorId" TEXT,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "beforeSnapshot" JSONB NOT NULL,
    "afterSnapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SaleRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CommercialCustomer_companyId_duplicateFingerprint_key"
    ON "CommercialCustomer"("companyId", "duplicateFingerprint");
CREATE INDEX "CommercialCustomer_companyId_name_idx"
    ON "CommercialCustomer"("companyId", "name");
CREATE INDEX "CommercialCustomer_companyId_status_name_idx"
    ON "CommercialCustomer"("companyId", "status", "name");
CREATE UNIQUE INDEX "CommercialCustomerRevision_customerId_version_key"
    ON "CommercialCustomerRevision"("customerId", "version");
CREATE INDEX "CommercialCustomerRevision_companyId_customerId_createdAt_idx"
    ON "CommercialCustomerRevision"("companyId", "customerId", "createdAt");

CREATE UNIQUE INDEX "Sale_companyId_duplicateFingerprint_key"
    ON "Sale"("companyId", "duplicateFingerprint");
CREATE INDEX "Sale_companyId_occurredOn_status_idx"
    ON "Sale"("companyId", "occurredOn", "status");
CREATE INDEX "Sale_companyId_customerId_occurredOn_idx"
    ON "Sale"("companyId", "customerId", "occurredOn");
CREATE INDEX "SaleItem_saleId_sortOrder_idx"
    ON "SaleItem"("saleId", "sortOrder");
CREATE UNIQUE INDEX "SaleRevision_saleId_version_key"
    ON "SaleRevision"("saleId", "version");
CREATE INDEX "SaleRevision_companyId_saleId_createdAt_idx"
    ON "SaleRevision"("companyId", "saleId", "createdAt");

ALTER TABLE "CommercialCustomer"
    ADD CONSTRAINT "CommercialCustomer_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommercialCustomer"
    ADD CONSTRAINT "CommercialCustomer_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CommercialCustomerRevision"
    ADD CONSTRAINT "CommercialCustomerRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommercialCustomerRevision"
    ADD CONSTRAINT "CommercialCustomerRevision_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "CommercialCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommercialCustomerRevision"
    ADD CONSTRAINT "CommercialCustomerRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Sale"
    ADD CONSTRAINT "Sale_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Sale"
    ADD CONSTRAINT "Sale_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "CommercialCustomer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Sale"
    ADD CONSTRAINT "Sale_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SaleItem"
    ADD CONSTRAINT "SaleItem_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleRevision"
    ADD CONSTRAINT "SaleRevision_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleRevision"
    ADD CONSTRAINT "SaleRevision_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleRevision"
    ADD CONSTRAINT "SaleRevision_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
