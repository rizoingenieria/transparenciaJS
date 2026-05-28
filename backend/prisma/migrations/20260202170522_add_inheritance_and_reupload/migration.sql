-- AlterEnum
ALTER TYPE "DocumentStatus" ADD VALUE 'REQUIRES_REUPLOAD';

-- AlterTable
ALTER TABLE "profiles" ADD COLUMN     "parentId" UUID;

-- CreateTable
CREATE TABLE "document_type_overrides" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "isRequired" BOOLEAN NOT NULL,
    "profileId" UUID NOT NULL,
    "documentTypeId" UUID NOT NULL,

    CONSTRAINT "document_type_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_type_overrides_profileId_documentTypeId_key" ON "document_type_overrides"("profileId", "documentTypeId");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_type_overrides" ADD CONSTRAINT "document_type_overrides_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_type_overrides" ADD CONSTRAINT "document_type_overrides_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "document_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
