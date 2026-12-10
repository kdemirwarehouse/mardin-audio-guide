-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "coverImageCredit" TEXT,
ADD COLUMN     "coverImageSourceUrl" TEXT;

-- AlterTable
ALTER TABLE "PlaceTranslation" ADD COLUMN     "coverImageAlt" TEXT;
