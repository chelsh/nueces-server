-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "reported_user_id" INTEGER;

-- CreateIndex
CREATE INDEX "Report_reported_user_id_idx" ON "Report"("reported_user_id");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
