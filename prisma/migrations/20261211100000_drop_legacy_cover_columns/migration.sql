-- T30 (ADR-027 §2, ADR-028): drop the T26 single-cover columns. T27's migration already copied every cover and its alt
-- texts to PlaceImage / PlaceImageAlt; nothing in the code reads these columns any more.

-- AlterTable
ALTER TABLE "Place" DROP COLUMN "coverImageUrl",
DROP COLUMN "coverImageCredit",
DROP COLUMN "coverImageSourceUrl";

-- AlterTable
ALTER TABLE "PlaceTranslation" DROP COLUMN "coverImageAlt";
