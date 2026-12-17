-- CreateEnum
CREATE TYPE "CheckType" AS ENUM ('PAYABLE', 'RECEIVABLE');

-- CreateEnum
CREATE TYPE "CheckStatus" AS ENUM ('WAITING_PAYMENT', 'PAID', 'CANCELLED', 'WAITING_COLLECTION', 'COLLECTED', 'RETURNED');

-- CreateEnum
CREATE TYPE "LoanType" AS ENUM ('BANK_LOAN', 'INSTALLMENT_PURCHASE', 'OTHER');

-- CreateEnum
CREATE TYPE "InstallmentStatus" AS ENUM ('UNPAID', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "FinancialRecordType" AS ENUM ('DEBT', 'RECEIVABLE');

-- CreateEnum
CREATE TYPE "FinancialRecordStatus" AS ENUM ('UNPAID', 'PAID', 'UNRECEIVED', 'RECEIVED', 'CANCELLED');

-- DropIndex
DROP INDEX "IDX_session_expire";

-- AlterTable
ALTER TABLE "session" ALTER COLUMN "sess" SET DATA TYPE JSONB;

-- CreateTable
CREATE TABLE "FinancialCheck" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "type" "CheckType" NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "partyName" TEXT NOT NULL,
    "checkNumber" TEXT,
    "bankName" TEXT NOT NULL,
    "accountReference" TEXT,
    "description" TEXT,
    "status" "CheckStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "LoanType" NOT NULL,
    "bankOrStoreName" TEXT,
    "totalAmount" BIGINT NOT NULL,
    "installmentCount" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Installment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "status" "InstallmentStatus" NOT NULL DEFAULT 'UNPAID',
    "paidAt" TIMESTAMP(3),
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Installment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "FinancialRecordType" NOT NULL,
    "counterparty" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "status" "FinancialRecordStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "transactedAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinancialCheck_userId_dueDate_idx" ON "FinancialCheck"("userId", "dueDate");

-- CreateIndex
CREATE INDEX "FinancialCheck_userId_type_idx" ON "FinancialCheck"("userId", "type");

-- CreateIndex
CREATE INDEX "LoanPlan_userId_startDate_idx" ON "LoanPlan"("userId", "startDate");

-- CreateIndex
CREATE INDEX "Installment_userId_dueDate_idx" ON "Installment"("userId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Installment_planId_number_key" ON "Installment"("planId", "number");

-- CreateIndex
CREATE INDEX "FinancialRecord_userId_dueDate_idx" ON "FinancialRecord"("userId", "dueDate");

-- CreateIndex
CREATE INDEX "FinancialRecord_userId_type_idx" ON "FinancialRecord"("userId", "type");

-- CreateIndex
CREATE INDEX "FinancialTransaction_userId_transactedAt_idx" ON "FinancialTransaction"("userId", "transactedAt");

-- CreateIndex
CREATE INDEX "FinancialTransaction_recordId_idx" ON "FinancialTransaction"("recordId");

-- AddForeignKey
ALTER TABLE "FinancialCheck" ADD CONSTRAINT "FinancialCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanPlan" ADD CONSTRAINT "LoanPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Installment" ADD CONSTRAINT "Installment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Installment" ADD CONSTRAINT "Installment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "LoanPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialRecord" ADD CONSTRAINT "FinancialRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialTransaction" ADD CONSTRAINT "FinancialTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialTransaction" ADD CONSTRAINT "FinancialTransaction_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "FinancialRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
