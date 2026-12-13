export { DioramaExplorer, type DioramaExplorerProps } from "./DioramaExplorer";
export { getDioramaCopy, type DioramaCopy } from "./copy";
export {
  DEFAULT_PROJECTION_PADDING,
  getCategoryArchetype,
  getTerrainHeight,
  getTerrainZone,
  ISLAND_BASE_Y,
  ISLAND_DEPTH,
  ISLAND_HALF_D,
  ISLAND_HALF_W,
  ISLAND_WIDTH,
  isValidDioramaCoordinate,
  MARKER_ZONE,
  projectPlacesToIsland,
  type CategoryArchetype,
  type MappedDioramaPlace,
  type ProjectedPlace,
  type TerrainZone,
} from "./terrain";
export {
  createSeededRandom,
  DEFAULT_DIORAMA_SEED,
  generateDioramaLayout,
  generateStarPositions,
  type BoxInstance,
  type DioramaLayout,
  type GlowInstance,
  type TreeTuftInstance,
  type WindowInstance,
} from "./procedural";
export type { DesignTokens, LightingMode, LightingPreset } from "./theme";
