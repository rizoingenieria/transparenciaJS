-- AlterTable
ALTER TABLE "document_types" ADD COLUMN     "expirationDays" INTEGER,
ADD COLUMN     "hasExpiration" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "user_documents" ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3);
