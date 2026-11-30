// Keyless Google Maps directions link (ADR-011): opens the Maps app/site with the place as destination.
// Docs: https://developers.google.com/maps/documentation/urls/get-started#directions-action

/**
 * Builds the directions URL for a place. Throws `RangeError` for coordinates that are not finite or are outside
 * the valid range: a broken coordinate must fail loudly in development, not become a wrong map link for a visitor.
 */
export function getDirectionsUrl(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError(`Invalid latitude: ${latitude}`);
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError(`Invalid longitude: ${longitude}`);
  }
  const destination = `${latitude},${longitude}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
