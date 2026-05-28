-- CreateEnum
CREATE TYPE "Periodicity" AS ENUM ('TRIMESTRAL', 'MENSUAL');

-- AlterTable
ALTER TABLE "document_types" ADD COLUMN     "periodicity" "Periodicity" NOT NULL DEFAULT 'TRIMESTRAL';
