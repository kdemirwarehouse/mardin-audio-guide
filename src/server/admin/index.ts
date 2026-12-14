// Public API of the admin content service (T12, ADR-017). Import from "@/server/admin" only.
export { changeCanonicalStatus, type StatusChange } from "./status";
export {
  createPlace,
  getPlaceForAdmin,
  listPlaces,
  updatePlace,
  CANONICAL_LOCALE,
  type AdminLinkedSource,
  type AdminPlaceDetail,
  type AdminPlaceListItem,
  type AdminStatusEvent,
  type PlaceUpdate,
} from "./places";
export {
  createSource,
  getSourceForAdmin,
  linkSource,
  listSources,
  unlinkSource,
  updateSource,
  type AdminSourceDetail,
  type AdminSourceListItem,
} from "./sources";
export { removeStreetView, saveStreetView, type StreetViewChange, type StreetViewOutcome } from "./street-view";
export { allowedTargets } from "./transitions";
export { invalidateAfterAction, invalidateAfterRoute } from "./cache";
export { httpStatusFor, type AdminFailure, type AdminResult } from "./result";
export {
  parseLinkForm,
  parsePlaceForm,
  parseSourceForm,
  parseStatusBody,
  parseStreetViewForm,
  type LinkInput,
  type PlaceInput,
  type SourceInput,
} from "./validation";
