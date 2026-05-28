/*
  Warnings:

  - A unique constraint covering the columns `[parentId,name]` on the table `profiles` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "profiles_name_key";

-- CreateIndex
CREATE UNIQUE INDEX "profiles_parentId_name_key" ON "profiles"("parentId", "name");
