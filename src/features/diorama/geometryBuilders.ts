import * as THREE from "three";
import {
  getTerrainHeight,
  getTerrainZone,
  ISLAND_BASE_Y,
  ISLAND_DEPTH,
  ISLAND_HALF_D,
  ISLAND_HALF_W,
  ISLAND_WIDTH,
} from "./terrain";
import type { DesignTokens } from "./theme";

export interface IslandGeometries {
  topGeometry: THREE.BufferGeometry;
  skirtGeometry: THREE.BufferGeometry;
  bottomGeometry: THREE.BufferGeometry;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Builds the floating cutaway rectangular island geometries with vertex colors:
 * - Sculpted south-facing terrain (citadel cliff, honey limestone terraces, olive-earth Mesopotamian plain)
 * - Stratified geological cutaway skirt walls (limestone -> sandstone -> terracotta clay -> umber bedrock)
 * - Solid dark-umber underside cap
 */
export function buildIslandGeometries(tokens: DesignTokens): IslandGeometries {
  const segX = 68;
  const segZ = 56;

  // 1. Sculpted top terrain mesh
  const topGeometry = new THREE.PlaneGeometry(ISLAND_WIDTH, ISLAND_DEPTH, segX, segZ);
  topGeometry.rotateX(-Math.PI / 2);

  const pos = topGeometry.attributes.position as THREE.BufferAttribute;
  const topColors = new Float32Array(pos.count * 3);

  const cLimestone = new THREE.Color(tokens.limestone);
  const cSandstone = new THREE.Color(tokens.sandstone);
  const cCliffOchre = new THREE.Color("#B89872");
  const cCliffShadow = new THREE.Color("#8B6E52");
  const cPlainOlive = new THREE.Color(tokens.mutedOlive);
  const cPlainEarth = new THREE.Color("#8F8160");
  const cPlainEdgeFade = new THREE.Color("#4E4135");
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Estimate local slope steepness to shade cliffs naturally
    const hx = getTerrainHeight(x + 0.25, z) - getTerrainHeight(x - 0.25, z);
    const hz = getTerrainHeight(x, z + 0.25) - getTerrainHeight(x, z - 0.25);
    const slope = Math.hypot(hx, hz) / 0.5;

    const zone = getTerrainZone(x, z);
    if (zone === "citadel") {
      tmpColor.copy(cSandstone).lerp(cCliffOchre, 0.45);
    } else if (zone === "cliff") {
      const steepness = clamp(slope * 0.75, 0, 1);
      tmpColor.copy(cCliffOchre).lerp(cCliffShadow, steepness * 0.65);
    } else if (zone === "old-town") {
      const terraceTint = clamp((y - 0.35) / 2.6, 0, 1);
      tmpColor.copy(cSandstone).lerp(cLimestone, terraceTint * 0.42);
      // Warm dusty ochre on steeper risers between terraces
      tmpColor.lerp(cCliffOchre, clamp((slope - 0.35) * 0.6, 0, 0.45));
    } else {
      // Mesopotamian plain: light muted olive-earth fading gently toward the front edge
      const plainBlend = smoothstep(2.2, 4.1, z);
      const edgeFade = smoothstep(4.6, ISLAND_HALF_D, z);
      const oliveVar = 0.38 + 0.28 * Math.sin(x * 0.55 + z * 0.45);
      tmpColor
        .copy(cPlainEarth)
        .lerp(cPlainOlive, clamp(oliveVar * plainBlend, 0, 0.65))
        .lerp(cPlainEdgeFade, edgeFade * 0.58);
    }

    // Subtle organic grain variation
    const grain = (Math.sin(x * 2.1 + z * 1.7) * 0.5 + 0.5) * 0.05;
    tmpColor.offsetHSL(0, 0, grain - 0.025);

    topColors[i * 3] = tmpColor.r;
    topColors[i * 3 + 1] = tmpColor.g;
    topColors[i * 3 + 2] = tmpColor.b;
  }

  topGeometry.setAttribute("color", new THREE.BufferAttribute(topColors, 3));
  topGeometry.computeVertexNormals();

  // 2. Stratified cutaway skirt walls (North, South, East, West)
  const skirtPositions: number[] = [];
  const skirtColors: number[] = [];
  const skirtIndices: number[] = [];
  let vertexOffset = 0;

  const strataLimestone = new THREE.Color(tokens.sandstone);
  const strataSandstone = new THREE.Color("#C7A882");
  const strataTerracotta = new THREE.Color(tokens.terracotta).lerp(new THREE.Color("#7B4D38"), 0.35);
  const strataDarkEarth = new THREE.Color("#523D30");
  const strataBedrock = new THREE.Color(tokens.umber);
  const wallColor = new THREE.Color();

  const strataColorAt = (depthFrac: number, uCoord: number): THREE.Color => {
    // Sedimentary wave in geological strata layers
    const wave = Math.sin(uCoord * 0.72) * 0.045 + Math.cos(uCoord * 1.35) * 0.02;
    const f = clamp(depthFrac + wave, 0, 1);

    if (f < 0.14) {
      return wallColor.copy(strataLimestone).lerp(strataSandstone, f / 0.14);
    }
    if (f < 0.36) {
      return wallColor.copy(strataSandstone).lerp(strataTerracotta, (f - 0.14) / 0.22);
    }
    if (f < 0.62) {
      return wallColor.copy(strataTerracotta).lerp(strataDarkEarth, (f - 0.36) / 0.26);
    }
    return wallColor.copy(strataDarkEarth).lerp(strataBedrock, (f - 0.62) / 0.38);
  };

  const verticalLayers = 7;

  const appendSkirtWall = (
    steps: number,
    sampleEdge: (i: number) => [number, number],
    flipWinding: boolean
  ) => {
    const baseVertex = vertexOffset;
    for (let i = 0; i <= steps; i++) {
      const [wx, wz] = sampleEdge(i);
      const topY = getTerrainHeight(wx, wz);
      const uWave = wx + wz * 0.7;

      for (let v = 0; v <= verticalLayers; v++) {
        const depthFrac = v / verticalLayers;
        // Slight inward bevel at the very bottom for a crisp diorama plinth feel
        const bevel = depthFrac > 0.85 ? (depthFrac - 0.85) * 0.35 : 0;
        const bx = wx * (1 - bevel * 0.03);
        const bz = wz * (1 - bevel * 0.03);
        const y = topY + (ISLAND_BASE_Y - topY) * depthFrac;

        skirtPositions.push(bx, y, bz);
        const col = strataColorAt(depthFrac, uWave);
        skirtColors.push(col.r, col.g, col.b);
        vertexOffset += 1;
      }
    }

    const stride = verticalLayers + 1;
    for (let i = 0; i < steps; i++) {
      for (let v = 0; v < verticalLayers; v++) {
        const a = baseVertex + i * stride + v;
        const b = baseVertex + (i + 1) * stride + v;
        const c = baseVertex + (i + 1) * stride + v + 1;
        const d = baseVertex + i * stride + v + 1;

        if (flipWinding) {
          skirtIndices.push(a, d, b, b, d, c);
        } else {
          skirtIndices.push(a, b, d, b, c, d);
        }
      }
    }
  };

  // South wall (z = +ISLAND_HALF_D, facing +Z toward viewer)
  appendSkirtWall(
    segX,
    (i) => [-ISLAND_HALF_W + (i / segX) * ISLAND_WIDTH, ISLAND_HALF_D],
    true
  );
  // North wall (z = -ISLAND_HALF_D, facing -Z)
  appendSkirtWall(
    segX,
    (i) => [-ISLAND_HALF_W + (i / segX) * ISLAND_WIDTH, -ISLAND_HALF_D],
    false
  );
  // East wall (x = +ISLAND_HALF_W, facing +X)
  appendSkirtWall(
    segZ,
    (i) => [ISLAND_HALF_W, -ISLAND_HALF_D + (i / segZ) * ISLAND_DEPTH],
    true
  );
  // West wall (x = -ISLAND_HALF_W, facing -X)
  appendSkirtWall(
    segZ,
    (i) => [-ISLAND_HALF_W, -ISLAND_HALF_D + (i / segZ) * ISLAND_DEPTH],
    false
  );

  const skirtGeometry = new THREE.BufferGeometry();
  skirtGeometry.setAttribute("position", new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeometry.setAttribute("color", new THREE.Float32BufferAttribute(skirtColors, 3));
  skirtGeometry.setIndex(skirtIndices);
  skirtGeometry.computeVertexNormals();

  // 3. Underside cap
  const bottomGeometry = new THREE.PlaneGeometry(ISLAND_WIDTH * 0.99, ISLAND_DEPTH * 0.99);
  bottomGeometry.rotateX(Math.PI / 2);
  bottomGeometry.translate(0, ISLAND_BASE_Y, 0);

  return { topGeometry, skirtGeometry, bottomGeometry };
}

/** Creates a warm gradient sky dome material transitioning smoothly between Sunset and Night. */
export function createSkyDomeMaterial(
  topHex: string,
  horizonHex: string,
  bottomHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(topHex) },
      uHorizonColor: { value: new THREE.Color(horizonHex) },
      uBottomColor: { value: new THREE.Color(bottomHex) },
    },
    vertexShader: `
      varying vec3 vWorldDirection;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDirection = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldDirection;
      void main() {
        float h = vWorldDirection.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.58);
          col = mix(uHorizonColor, uTopColor, t);
        } else {
          float t = pow(clamp(-h, 0.0, 1.0), 0.55);
          col = mix(uHorizonColor, uBottomColor, t);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
