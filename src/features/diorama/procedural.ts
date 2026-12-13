import {
  getTerrainHeight,
  ISLAND_HALF_W,
  type ProjectedPlace,
} from "./terrain";

export const DEFAULT_DIORAMA_SEED = 2026047;

export interface BoxInstance {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  /** Palette tone index 0..3 for subtle limestone variation. */
  tone: number;
}

export interface WindowInstance {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  /** Whether this opening emits warm amber light at night. */
  litAtNight: boolean;
}

export interface GlowInstance {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  /** Warmth tone 0..1 (amber to honey). */
  warmth: number;
  /** Phase offset 0..1 so lights gently illuminate over the transition. */
  phase: number;
}

export interface TreeTuftInstance {
  x: number;
  y: number;
  z: number;
  scale: number;
  tone: number;
}

export interface DioramaLayout {
  houses: BoxInstance[];
  parapets: BoxInstance[];
  courtyardWalls: BoxInstance[];
  windows: WindowInstance[];
  streets: BoxInstance[];
  citadelBlocks: BoxInstance[];
  glowPoints: GlowInstance[];
  treeTufts: TreeTuftInstance[];
}

/** Deterministic Mulberry32 PRNG returning numbers in [0, 1). */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Checks if a candidate footprint is clear of published place markers and stepped streets. */
function isClearOfMarkers(
  x: number,
  z: number,
  markers: readonly Pick<ProjectedPlace, "x" | "z">[],
  clearance: number
): boolean {
  const c2 = clearance * clearance;
  for (const m of markers) {
    const dx = x - m.x;
    const dz = z - m.z;
    if (dx * dx + dz * dz < c2) return false;
  }
  return true;
}

/** Defines 4 narrow stepped north-south alleys curving gently down the old-town slope. */
function getAlleyCenterX(alleyIndex: number, z: number): number {
  const bases = [-4.2, -1.45, 1.35, 4.15];
  const base = bases[alleyIndex] ?? 0;
  return base + Math.sin(z * 0.72 + alleyIndex * 1.4) * 0.28;
}

function isNearAlley(x: number, z: number, halfWidth: number): boolean {
  for (let i = 0; i < 4; i++) {
    if (Math.abs(x - getAlleyCenterX(i, z)) < halfWidth) return true;
  }
  return false;
}

/**
 * Procedurally generates Mardin's stylized terraced old town, hilltop citadel,
 * narrow stepped alleys, arched openings, rooftop parapets, courtyard walls,
 * night glow points, and sparse olive-hill foliage.
 *
 * Pure and deterministic for a given `(markers, seed)` pair.
 */
export function generateDioramaLayout(
  markers: readonly Pick<ProjectedPlace, "x" | "z">[],
  seed: number = DEFAULT_DIORAMA_SEED
): DioramaLayout {
  const rand = createSeededRandom(seed);

  const houses: BoxInstance[] = [];
  const parapets: BoxInstance[] = [];
  const courtyardWalls: BoxInstance[] = [];
  const windows: WindowInstance[] = [];
  const streets: BoxInstance[] = [];
  const citadelBlocks: BoxInstance[] = [];
  const glowPoints: GlowInstance[] = [];
  const treeTufts: TreeTuftInstance[] = [];

  // 1. Hilltop Citadel (North ridge, z in [-5.65, -4.45])
  const citadelY = getTerrainHeight(0, -5.05);
  // Central fortified keep & inner tower
  citadelBlocks.push(
    { x: -0.35, y: citadelY + 0.36, z: -5.1, w: 2.3, h: 0.92, d: 1.05, rotY: 0.03, tone: 1 },
    { x: 1.35, y: citadelY + 0.28, z: -5.18, w: 1.25, h: 0.72, d: 0.88, rotY: -0.04, tone: 2 },
    { x: -1.85, y: citadelY + 0.26, z: -5.02, w: 1.15, h: 0.68, d: 0.85, rotY: 0.04, tone: 0 }
  );

  // Southern curtain wall running along the crest with bastions & crenellations
  const wallSegments = 11;
  for (let i = 0; i < wallSegments; i++) {
    const t = i / (wallSegments - 1);
    const wx = -4.6 + t * 9.2;
    const wz = -4.48 - Math.abs(wx) * 0.06;
    const wy = getTerrainHeight(wx, wz);
    citadelBlocks.push({
      x: wx,
      y: wy + 0.22,
      z: wz,
      w: 0.96,
      h: 0.62,
      d: 0.26,
      rotY: wx > 0 ? -0.05 : 0.05,
      tone: i % 2 === 0 ? 1 : 2,
    });
    // Merlons (crenellations) along top of wall
    citadelBlocks.push({
      x: wx - 0.22,
      y: wy + 0.58,
      z: wz,
      w: 0.2,
      h: 0.14,
      d: 0.24,
      rotY: 0,
      tone: 0,
    });
    citadelBlocks.push({
      x: wx + 0.22,
      y: wy + 0.58,
      z: wz,
      w: 0.2,
      h: 0.14,
      d: 0.24,
      rotY: 0,
      tone: 0,
    });
  }

  // Corner & flank bastions along the citadel ridge
  const bastionXs = [-4.7, -2.35, 0.0, 2.35, 4.7];
  for (let i = 0; i < bastionXs.length; i++) {
    const bx = bastionXs[i];
    const bz = -4.46 - Math.abs(bx) * 0.06;
    const by = getTerrainHeight(bx, bz);
    const isCenter = i === 2;
    citadelBlocks.push({
      x: bx,
      y: by + (isCenter ? 0.4 : 0.34),
      z: bz + 0.06,
      w: isCenter ? 0.72 : 0.58,
      h: isCenter ? 0.95 : 0.84,
      d: 0.58,
      rotY: 0,
      tone: 3,
    });
  }

  // Subtle warm beacon windows on the citadel keep at night
  glowPoints.push(
    { x: -0.65, y: citadelY + 0.54, z: -4.56, w: 0.14, h: 0.16, d: 0.05, rotY: 0, warmth: 0.65, phase: 0.15 },
    { x: 0.1, y: citadelY + 0.56, z: -4.56, w: 0.14, h: 0.16, d: 0.05, rotY: 0, warmth: 0.5, phase: 0.35 },
    { x: 1.35, y: citadelY + 0.44, z: -4.72, w: 0.13, h: 0.15, d: 0.05, rotY: 0, warmth: 0.7, phase: 0.55 }
  );

  // 2. Narrow stepped stone alleys descending through the old town
  for (let a = 0; a < 4; a++) {
    const stepCount = 18;
    for (let s = 0; s < stepCount; s++) {
      const sz = -3.15 + (s / (stepCount - 1)) * 5.25;
      const sx = getAlleyCenterX(a, sz);
      const sy = getTerrainHeight(sx, sz);
      streets.push({
        x: sx,
        y: sy + 0.015,
        z: sz,
        w: 0.42,
        h: 0.08,
        d: 0.34,
        rotY: Math.cos(sz * 0.72 + a * 1.4) * 0.16,
        tone: s % 2,
      });

      // Occasional warm alley lanterns at night
      if (s % 4 === 1 && isClearOfMarkers(sx, sz, markers, 0.7)) {
        glowPoints.push({
          x: sx + (s % 8 === 1 ? 0.22 : -0.22),
          y: sy + 0.19,
          z: sz,
          w: 0.075,
          h: 0.075,
          d: 0.075,
          rotY: 0,
          warmth: 0.9,
          phase: rand(),
        });
      }
    }
  }

  // 3. Terraced Old-Town Houses (hundreds of honey-limestone cubic houses)
  const terraceRows = 12;
  const minZ = -3.15;
  const maxZ = 2.05;
  const markerClearance = 0.88;

  for (let row = 0; row < terraceRows; row++) {
    const rowT = row / (terraceRows - 1);
    const baseZ = minZ + rowT * (maxZ - minZ);

    // Taper width slightly at the highest and lowest rows for an organic hillside town footprint
    const edgeMargin = 0.85 + Math.abs(rowT - 0.48) * 1.05;
    let cursorX = -ISLAND_HALF_W + edgeMargin + rand() * 0.32;
    const maxRowX = ISLAND_HALF_W - edgeMargin;

    while (cursorX < maxRowX) {
      const w = 0.44 + rand() * 0.34;
      const d = 0.36 + rand() * 0.28;
      const x = cursorX + w * 0.5;
      const z = baseZ + (rand() - 0.5) * 0.24;

      cursorX += w + 0.09 + rand() * 0.18;

      if (x > maxRowX - 0.25) break;
      if (isNearAlley(x, z, 0.36)) continue;
      if (!isClearOfMarkers(x, z, markers, markerClearance)) continue;

      // Occasional narrow horizontal lane / garden gap
      if (rand() < 0.08) continue;

      // Taller houses higher on the ridge and near center, stepping down gracefully
      const centerWeight = 1 - Math.min(1, Math.abs(x) / 7.5);
      const h = 0.34 + rand() * 0.32 + centerWeight * 0.14 + (1 - rowT) * 0.08;
      const groundY = getTerrainHeight(x, z);
      const rotY = (rand() - 0.5) * 0.12;
      const tone = Math.floor(rand() * 4);

      // Sink foundation slightly into the slope so houses never float on steep terraces
      const foundationSink = 0.18;
      const centerY = groundY + h * 0.5 - foundationSink;

      houses.push({
        x,
        y: centerY,
        z,
        w,
        h: h + foundationSink,
        d,
        rotY,
        tone,
      });

      const roofY = groundY + h - foundationSink;

      // Rooftop parapet / low limestone cornice on ~75% of houses
      if (rand() < 0.75) {
        const parapetH = 0.055;
        const parapetThick = 0.05;
        parapets.push(
          {
            x,
            y: roofY + parapetH * 0.5,
            z: z + d * 0.5 - parapetThick * 0.5,
            w,
            h: parapetH,
            d: parapetThick,
            rotY,
            tone: (tone + 1) % 4,
          },
          {
            x: x - w * 0.5 + parapetThick * 0.5,
            y: roofY + parapetH * 0.5,
            z,
            w: parapetThick,
            h: parapetH,
            d: d * 0.92,
            rotY,
            tone,
          },
          {
            x: x + w * 0.5 - parapetThick * 0.5,
            y: roofY + parapetH * 0.5,
            z,
            w: parapetThick,
            h: parapetH,
            d: d * 0.92,
            rotY,
            tone,
          }
        );
      }

      // Small front courtyard enclosure on ~30% of houses
      if (rand() < 0.3 && row < terraceRows - 1) {
        const yardD = 0.18 + rand() * 0.12;
        const yardH = 0.12;
        const yardZ = z + d * 0.5 + yardD * 0.5;
        const yardY = getTerrainHeight(x, yardZ);
        courtyardWalls.push({
          x,
          y: yardY + yardH * 0.5 - 0.04,
          z: yardZ + yardD * 0.45,
          w: w * 0.88,
          h: yardH,
          d: 0.05,
          rotY,
          tone: (tone + 2) % 4,
        });
      }

      // Arched windows / recessed doorway openings on south-facing facade
      const frontZ = z + d * 0.5 + 0.012;
      const winCount = w > 0.62 ? 2 : 1;
      for (let wi = 0; wi < winCount; wi++) {
        const offsetX =
          winCount === 2 ? (wi === 0 ? -w * 0.22 : w * 0.22) : (rand() - 0.5) * w * 0.18;
        const wx = x + offsetX * Math.cos(rotY);
        const wz = frontZ - offsetX * Math.sin(rotY);
        const wy = roofY - h * 0.34;
        const litAtNight = rand() < 0.58;

        windows.push({
          x: wx,
          y: wy,
          z: wz,
          w: 0.095,
          h: 0.13,
          d: 0.03,
          rotY,
          litAtNight,
        });

        if (litAtNight) {
          glowPoints.push({
            x: wx,
            y: wy,
            z: wz + 0.008,
            w: 0.082,
            h: 0.11,
            d: 0.024,
            rotY,
            warmth: rand(),
            phase: rand(),
          });
        }
      }
    }
  }

  // 4. Sparse low-poly olive/cypress hill tufts along the lower slope & plain transition
  for (let i = 0; i < 42; i++) {
    const tx = -7.0 + rand() * 14.0;
    const tz = 2.05 + rand() * 3.1;
    if (!isClearOfMarkers(tx, tz, markers, 0.75)) continue;
    const ty = getTerrainHeight(tx, tz);
    treeTufts.push({
      x: tx,
      y: ty + 0.08,
      z: tz,
      scale: 0.11 + rand() * 0.12,
      tone: Math.floor(rand() * 3),
    });
  }

  return {
    houses,
    parapets,
    courtyardWalls,
    windows,
    streets,
    citadelBlocks,
    glowPoints,
    treeTufts,
  };
}

/** Deterministic star positions distributed across the upper sky backdrop for night mode. */
export function generateStarPositions(
  count: number = 140,
  radius: number = 36,
  seed: number = DEFAULT_DIORAMA_SEED + 99
): Float32Array {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    // Span from horizon band up into the sky dome so stars remain visible at three-quarter overhead pitch
    const elev = -0.15 + rand() * 0.78;
    const horiz = Math.sqrt(Math.max(0.05, 1 - elev * elev));
    const r = radius * (0.88 + rand() * 0.18);

    positions[i * 3] = r * horiz * Math.cos(theta);
    positions[i * 3 + 1] = r * elev + 6.5;
    positions[i * 3 + 2] = r * horiz * Math.sin(theta);
  }

  return positions;
}
