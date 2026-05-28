-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'CLARIFICATION_REQUESTED', 'EXTENDED', 'ANSWERED', 'ANSWERED_LATE', 'EXPIRED');

-- CreateTable
CREATE TABLE "information_requests" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "folio" TEXT NOT NULL,
    "citizenId" UUID NOT NULL,
    "obligatedSubjectId" UUID NOT NULL,
    "requestText" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseDeadline" TIMESTAMP(3) NOT NULL,
    "extensionRequested" BOOLEAN NOT NULL DEFAULT false,
    "extensionJustification" TEXT,
    "extensionDeadline" TIMESTAMP(3),
    "clarificationRequested" BOOLEAN NOT NULL DEFAULT false,
    "clarificationText" TEXT,
    "clarificationDeadline" TIMESTAMP(3),
    "responseText" TEXT,
    "responseFileUrl" TEXT,
    "answeredAt" TIMESTAMP(3),
    "answeredBy" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "information_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "information_requests_folio_key" ON "information_requests"("folio");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- AddForeignKey
ALTER TABLE "information_requests" ADD CONSTRAINT "information_requests_citizenId_fkey" FOREIGN KEY ("citizenId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "information_requests" ADD CONSTRAINT "information_requests_obligatedSubjectId_fkey" FOREIGN KEY ("obligatedSubjectId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "information_requests" ADD CONSTRAINT "information_requests_answeredBy_fkey" FOREIGN KEY ("answeredBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
