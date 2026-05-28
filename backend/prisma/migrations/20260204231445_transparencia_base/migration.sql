/*
  Warnings:

  - A unique constraint covering the columns `[userId,documentTypeId,period]` on the table `user_documents` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'OBLIGATED_SUBJECT';

-- DropIndex
DROP INDEX "user_documents_userId_documentTypeId_key";

-- AlterTable
ALTER TABLE "document_types" ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "user_documents" ADD COLUMN     "period" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "user_documents_userId_documentTypeId_period_key" ON "user_documents"("userId", "documentTypeId", "period");
