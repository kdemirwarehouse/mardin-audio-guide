-- CreateTable
CREATE TABLE "ContentStatusEvent" (
    "id" TEXT NOT NULL,
    "translationId" TEXT NOT NULL,
    "fromStatus" "ContentStatus" NOT NULL,
    "toStatus" "ContentStatus" NOT NULL,
    "changedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentStatusEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContentStatusEvent_translationId_createdAt_idx" ON "ContentStatusEvent"("translationId", "createdAt");

-- AddForeignKey
ALTER TABLE "ContentStatusEvent" ADD CONSTRAINT "ContentStatusEvent_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "PlaceTranslation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
