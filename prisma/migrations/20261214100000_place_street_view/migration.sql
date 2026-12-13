-- T33 (ADR-029): an optional Google Street View point per place. Only empty columns are added; nothing is read, copied or
-- changed in existing rows, so the migration is safe to run on the production database and needs no backfill.
-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "streetViewFov" DOUBLE PRECISION,
ADD COLUMN     "streetViewHeading" DOUBLE PRECISION,
ADD COLUMN     "streetViewLatitude" DECIMAL(9,6),
ADD COLUMN     "streetViewLongitude" DECIMAL(9,6),
ADD COLUMN     "streetViewPanoId" TEXT,
ADD COLUMN     "streetViewPitch" DOUBLE PRECISION;
