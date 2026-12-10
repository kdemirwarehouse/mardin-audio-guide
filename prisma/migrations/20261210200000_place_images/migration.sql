-- CreateTable
CREATE TABLE "PlaceImage" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "credit" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlaceImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaceImageAlt" (
    "id" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "PlaceImageAlt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaceImage_placeId_position_idx" ON "PlaceImage"("placeId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "PlaceImageAlt_imageId_locale_key" ON "PlaceImageAlt"("imageId", "locale");

-- AddForeignKey
ALTER TABLE "PlaceImage" ADD CONSTRAINT "PlaceImage_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaceImageAlt" ADD CONSTRAINT "PlaceImageAlt_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "PlaceImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Move the single cover photo of T26 (ADR-026) to PlaceImage position 0, with its alt texts in every language.
-- The old columns stay in place and are no longer read; a later migration drops them (ADR-027).
INSERT INTO "PlaceImage" ("id", "placeId", "position", "url", "credit", "sourceUrl")
SELECT 'mig' || md5(p."id" || ':cover'), p."id", 0, p."coverImageUrl", COALESCE(p."coverImageCredit", ''), p."coverImageSourceUrl"
FROM "Place" p
WHERE p."coverImageUrl" IS NOT NULL;

INSERT INTO "PlaceImageAlt" ("id", "imageId", "locale", "text")
SELECT 'mig' || md5(t."id" || ':alt'), 'mig' || md5(p."id" || ':cover'), t."locale", t."coverImageAlt"
FROM "PlaceTranslation" t
JOIN "Place" p ON p."id" = t."placeId"
WHERE p."coverImageUrl" IS NOT NULL AND t."coverImageAlt" IS NOT NULL AND btrim(t."coverImageAlt") <> '';
