-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateTable
CREATE TABLE "TransparencyRecord" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "fractionId" TEXT NOT NULL,
    "embedding" vector(1536),
    "storagePath" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransparencyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatAudit" (
    "id" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "useful" BOOLEAN,

    CONSTRAINT "ChatAudit_pkey" PRIMARY KEY ("id")
);
