"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import { PerformanceMonitor } from "@react-three/drei/core/PerformanceMonitor";
import { Html } from "@react-three/drei/web/Html";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { getCategoryLabel } from "@/components/categories";
import type { Locale } from "@/lib/i18n/config";
import { CategoryArchetypeMesh } from "./CategoryArchetypeMesh";
import { getDioramaCopy } from "./copy";
import { buildIslandGeometries, createSkyDomeMaterial } from "./geometryBuilders";
import {
  generateDioramaLayout,
  generateStarPositions,
  type BoxInstance,
  type GlowInstance,
  type TreeTuftInstance,
  type WindowInstance,
} from "./procedural";
import type { ProjectedPlace } from "./terrain";
import {
  buildLightingPresets,
  readDesignTokens,
  type DesignTokens,
  type LightingMode,
} from "./theme";

export interface DioramaCanvasProps {
  projectedPlaces: readonly ProjectedPlace[];
  locale: Locale;
  lightingMode: LightingMode;
  selectedSlug: string | null;
  onSelectPlace: (slug: string | null) => void;
  resetSignal: number;
  prefersReducedMotion: boolean;
  onContextLost: () => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(12.0, 12.6, 17.8);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.55, -0.2);
const LIGHT_TRANSITION_SECONDS = 1.2;

function getResponsiveCameraPos(aspect: number): THREE.Vector3 {
  if (aspect >= 1) return DEFAULT_CAMERA_POS.clone();
  // Pull back smoothly on portrait mobile screens so the entire floating cutaway island fits comfortably
  const scale = THREE.MathUtils.clamp(1.15 / Math.max(aspect, 0.52), 1.08, 1.58);
  return DEFAULT_CAMERA_POS.clone().multiplyScalar(scale);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface InstancedBoxesProps {
  items: readonly BoxInstance[];
  palette: readonly string[];
  roughness?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

function InstancedBoxes({
  items,
  palette,
  roughness = 0.88,
  castShadow = false,
  receiveShadow = true,
}: InstancedBoxesProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.set(item.w, item.h, item.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.set(palette[item.tone % palette.length] ?? palette[0]!);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items, palette]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={roughness} metalness={0.02} />
    </instancedMesh>
  );
}

interface InstancedWindowsProps {
  items: readonly WindowInstance[];
  color: string;
}

function InstancedWindows({ items, color }: InstancedWindowsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.set(item.w, item.h, item.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </instancedMesh>
  );
}

interface InstancedGlowsProps {
  items: readonly GlowInstance[];
  materialRef: React.RefObject<THREE.MeshStandardMaterial | null>;
}

function InstancedGlows({ items, materialRef }: InstancedGlowsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const cWarm = new THREE.Color("#FFA94D");
    const cHoney = new THREE.Color("#FFE0A3");
    const color = new THREE.Color();

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.set(item.w, item.h, item.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.copy(cWarm).lerp(cHoney, item.warmth);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        ref={materialRef}
        color="#FFCF86"
        emissive="#FFAD4E"
        emissiveIntensity={0.04}
        transparent
        opacity={0.02}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

interface InstancedTreesProps {
  items: readonly TreeTuftInstance[];
  palette: readonly string[];
  castShadow: boolean;
}

function InstancedTrees({ items, palette, castShadow }: InstancedTreesProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < items.length; i++) {
      const item = items[i]!;
      dummy.position.set(item.x, item.y, item.z);
      dummy.scale.set(item.scale * 1.15, item.scale * 0.9, item.scale * 1.15);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(palette[item.tone % palette.length] ?? palette[0]!);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items, palette]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      castShadow={castShadow}
      receiveShadow
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial roughness={0.94} />
    </instancedMesh>
  );
}

interface SceneContentProps {
  projectedPlaces: readonly ProjectedPlace[];
  locale: Locale;
  lightingMode: LightingMode;
  selectedSlug: string | null;
  onSelectPlace: (slug: string | null) => void;
  resetSignal: number;
  prefersReducedMotion: boolean;
  tokens: DesignTokens;
  shadowsEnabled: boolean;
  portalRef: React.RefObject<HTMLElement | null>;
}

function SceneContent({
  projectedPlaces,
  locale,
  lightingMode,
  selectedSlug,
  onSelectPlace,
  resetSignal,
  prefersReducedMotion,
  tokens,
  shadowsEnabled,
  portalRef,
}: SceneContentProps) {
  const { camera, invalidate, size } = useThree();
  const copy = getDioramaCopy(locale);

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const fogRef = useRef<THREE.Fog | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const glowMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const starMaterialRef = useRef<THREE.PointsMaterial | null>(null);

  const presets = useMemo(() => buildLightingPresets(tokens), [tokens]);
  const islandGeos = useMemo(() => buildIslandGeometries(tokens), [tokens]);
  const skyMaterial = useMemo(
    () =>
      createSkyDomeMaterial(
        presets.sunset.bgTop,
        presets.sunset.bgHorizon,
        presets.sunset.bgBottom
      ),
    [presets]
  );

  const layout = useMemo(
    () => generateDioramaLayout(projectedPlaces),
    [projectedPlaces]
  );
  const starPositions = useMemo(() => generateStarPositions(180, 34), []);

  // Dispose procedural geometries & shader material cleanly on unmount
  useEffect(() => {
    return () => {
      islandGeos.topGeometry.dispose();
      islandGeos.skirtGeometry.dispose();
      islandGeos.bottomGeometry.dispose();
      skyMaterial.dispose();
    };
  }, [islandGeos, skyMaterial]);

  // Lighting transition state (0 = sunset, 1 = night)
  const lightProgressRef = useRef<number>(lightingMode === "night" ? 1 : 0);
  const archetypeNightMix = lightingMode === "night" ? 1 : 0;

  // Idle auto-orbit stops permanently after first user interaction
  const userInteractedRef = useRef<boolean>(false);
  const autoOrbitActiveRef = useRef<boolean>(!prefersReducedMotion);

  // Camera focus glide state
  const cameraGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const cameraGoalTargetRef = useRef<THREE.Vector3 | null>(null);

  // Scratch vectors & colors to avoid per-frame GC allocations
  const scratchColorA = useMemo(() => new THREE.Color(), []);
  const scratchColorB = useMemo(() => new THREE.Color(), []);
  const scratchFog = useMemo(() => new THREE.Color(presets.sunset.fogColor), [presets]);
  const scratchVecA = useMemo(() => new THREE.Vector3(), []);
  const scratchVecB = useMemo(() => new THREE.Vector3(), []);

  // Sync reduced-motion preference
  useEffect(() => {
    if (prefersReducedMotion) {
      autoOrbitActiveRef.current = false;
    } else if (!userInteractedRef.current) {
      autoOrbitActiveRef.current = true;
      invalidate();
    }
  }, [prefersReducedMotion, invalidate]);

  // Trigger render when lighting mode changes
  useEffect(() => {
    invalidate();
  }, [lightingMode, invalidate]);

  // Smoothly focus camera when a marker is selected
  useEffect(() => {
    if (!selectedSlug) return;
    const match = projectedPlaces.find((p) => p.place.slug === selectedSlug);
    if (!match) return;

    autoOrbitActiveRef.current = false;
    const nextTarget = new THREE.Vector3(match.x, match.y + 0.45, match.z);
    const nextPos = new THREE.Vector3(
      THREE.MathUtils.clamp(match.x + 3.2, -11, 11),
      Math.max(4.6, match.y + 4.2),
      THREE.MathUtils.clamp(match.z + 5.9, 5.5, 16.5)
    );

    if (prefersReducedMotion) {
      camera.position.copy(nextPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(nextTarget);
        controlsRef.current.update();
      }
      cameraGoalPosRef.current = null;
      cameraGoalTargetRef.current = null;
    } else {
      cameraGoalPosRef.current = nextPos;
      cameraGoalTargetRef.current = nextTarget;
    }
    invalidate();
  }, [selectedSlug, projectedPlaces, prefersReducedMotion, camera, invalidate]);

  // Adapt initial framing to viewport aspect (desktop vs portrait mobile) before user interaction
  const initialFramedRef = useRef<boolean>(false);
  useEffect(() => {
    if (initialFramedRef.current || size.height <= 0) return;
    initialFramedRef.current = true;
    const aspect = size.width / size.height;
    const initialPos = getResponsiveCameraPos(aspect);
    camera.position.copy(initialPos);
    if (controlsRef.current) {
      controlsRef.current.target.copy(DEFAULT_TARGET);
      controlsRef.current.update();
    }
    invalidate();
  }, [camera, invalidate, size.width, size.height]);

  // Reset camera overview on explicit button press
  useEffect(() => {
    if (resetSignal === 0) return;
    const aspect = size.height > 0 ? size.width / size.height : 1.5;
    const overviewPos = getResponsiveCameraPos(aspect);
    if (prefersReducedMotion) {
      camera.position.copy(overviewPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(DEFAULT_TARGET);
        controlsRef.current.update();
      }
      cameraGoalPosRef.current = null;
      cameraGoalTargetRef.current = null;
    } else {
      cameraGoalPosRef.current = overviewPos;
      cameraGoalTargetRef.current = DEFAULT_TARGET.clone();
    }
    invalidate();
  }, [resetSignal, prefersReducedMotion, camera, invalidate, size.width, size.height]);

  // Stop auto-orbit & camera focus glide on first manual user interaction
  const handleControlsStart = useCallback(() => {
    userInteractedRef.current = true;
    autoOrbitActiveRef.current = false;
    cameraGoalPosRef.current = null;
    cameraGoalTargetRef.current = null;
  }, []);

  // Trigger initial frame so auto-orbit starts cleanly in demand mode
  useEffect(() => {
    invalidate();
  }, [invalidate]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    let keepAnimating = false;

    // 1. Sunset <-> Night smooth lighting transition (~1.2s, instant if reduced motion)
    const targetNight = lightingMode === "night" ? 1 : 0;
    const current = lightProgressRef.current;

    if (Math.abs(targetNight - current) > 0.0005) {
      if (prefersReducedMotion) {
        lightProgressRef.current = targetNight;
      } else {
        const step = delta / LIGHT_TRANSITION_SECONDS;
        lightProgressRef.current =
          targetNight > current
            ? Math.min(1, current + step)
            : Math.max(0, current - step);
        keepAnimating = true;
      }
    }

    const mix = easeInOutCubic(lightProgressRef.current);
    const sunset = presets.sunset;
    const night = presets.night;

    // Update sky gradient shader uniforms
    scratchColorA.set(sunset.bgTop);
    scratchColorB.set(night.bgTop);
    (skyMaterial.uniforms.uTopColor.value as THREE.Color).copy(scratchColorA).lerp(scratchColorB, mix);

    scratchColorA.set(sunset.bgHorizon);
    scratchColorB.set(night.bgHorizon);
    (skyMaterial.uniforms.uHorizonColor.value as THREE.Color).copy(scratchColorA).lerp(scratchColorB, mix);

    scratchColorA.set(sunset.bgBottom);
    scratchColorB.set(night.bgBottom);
    (skyMaterial.uniforms.uBottomColor.value as THREE.Color).copy(scratchColorA).lerp(scratchColorB, mix);

    if (fogRef.current) {
      scratchColorA.set(sunset.fogColor);
      scratchColorB.set(night.fogColor);
      scratchFog.copy(scratchColorA).lerp(scratchColorB, mix);
      fogRef.current.color.copy(scratchFog);
    }

    // Update lights
    if (sunLightRef.current) {
      scratchColorA.set(sunset.sunColor);
      scratchColorB.set(night.sunColor);
      sunLightRef.current.color.copy(scratchColorA).lerp(scratchColorB, mix);
      sunLightRef.current.intensity = THREE.MathUtils.lerp(
        sunset.sunIntensity,
        night.sunIntensity,
        mix
      );
      scratchVecA.set(...sunset.sunPosition);
      scratchVecB.set(...night.sunPosition);
      sunLightRef.current.position.copy(scratchVecA).lerp(scratchVecB, mix);
    }

    if (hemiLightRef.current) {
      scratchColorA.set(sunset.hemiSky);
      scratchColorB.set(night.hemiSky);
      hemiLightRef.current.color.copy(scratchColorA).lerp(scratchColorB, mix);

      scratchColorA.set(sunset.hemiGround);
      scratchColorB.set(night.hemiGround);
      hemiLightRef.current.groundColor.copy(scratchColorA).lerp(scratchColorB, mix);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(
        sunset.hemiIntensity,
        night.hemiIntensity,
        mix
      );
    }

    if (rimLightRef.current) {
      scratchColorA.set(sunset.rimColor);
      scratchColorB.set(night.rimColor);
      rimLightRef.current.color.copy(scratchColorA).lerp(scratchColorB, mix);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(
        sunset.rimIntensity,
        night.rimIntensity,
        mix
      );
    }

    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(
        sunset.ambientIntensity,
        night.ambientIntensity,
        mix
      );
    }

    // Slowly light up warm window & alley glows as night arrives
    if (glowMaterialRef.current) {
      const glowFactor = THREE.MathUtils.smoothstep(mix, 0.2, 0.96);
      glowMaterialRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        sunset.windowEmissive,
        night.windowEmissive,
        glowFactor
      );
      glowMaterialRef.current.opacity = THREE.MathUtils.lerp(0.0, 0.96, glowFactor);
    }

    if (starMaterialRef.current) {
      const starFactor = THREE.MathUtils.smoothstep(mix, 0.35, 1.0);
      starMaterialRef.current.opacity = starFactor * night.starOpacity;
    }

    // 2. Gentle idle camera orbit (stops on first interaction or reduced motion)
    if (autoOrbitActiveRef.current && controlsRef.current) {
      const offset = camera.position.clone().sub(controlsRef.current.target);
      offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, delta * 0.055);
      camera.position.copy(controlsRef.current.target).add(offset);
      controlsRef.current.update();
      keepAnimating = true;
    }

    // 3. Smooth camera focus glide to selected marker / overview reset
    if (cameraGoalPosRef.current && cameraGoalTargetRef.current && controlsRef.current) {
      const lerpAlpha = 1 - Math.exp(-delta * 5.2);
      camera.position.lerp(cameraGoalPosRef.current, lerpAlpha);
      controlsRef.current.target.lerp(cameraGoalTargetRef.current, lerpAlpha);
      controlsRef.current.update();

      const posDist = camera.position.distanceTo(cameraGoalPosRef.current);
      const tgtDist = controlsRef.current.target.distanceTo(cameraGoalTargetRef.current);
      if (posDist < 0.03 && tgtDist < 0.03) {
        camera.position.copy(cameraGoalPosRef.current);
        controlsRef.current.target.copy(cameraGoalTargetRef.current);
        controlsRef.current.update();
        cameraGoalPosRef.current = null;
        cameraGoalTargetRef.current = null;
      } else {
        keepAnimating = true;
      }
    }

    if (keepAnimating) {
      invalidate();
    }
  });

  const housePalette = useMemo(
    () => [tokens.limestone, tokens.sandstone, "#DFCCA9", "#D3BC97"],
    [tokens]
  );
  const citadelPalette = useMemo(
    () => [tokens.sandstone, "#D8C1A0", "#C8AC87", "#B89772"],
    [tokens]
  );
  const streetPalette = useMemo(() => ["#B79D7E", "#A68C6D"], []);
  const treePalette = useMemo(
    () => [tokens.mutedOlive, "#6E7550", "#4F573A"],
    [tokens]
  );

  return (
    <>
      <fog ref={fogRef} attach="fog" args={[presets.sunset.fogColor, 34, 72]} />

      {/* Warm atmospheric gradient sky dome */}
      <mesh material={skyMaterial} scale={[55, 55, 55]}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>

      {/* Subtle warm stars revealed in night mode */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[starPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          ref={starMaterialRef}
          color={tokens.paleLimestone}
          size={0.4}
          sizeAttenuation
          fog={false}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </points>

      {/* Primary sun (sunset) / moon (night) directional light */}
      <directionalLight
        ref={sunLightRef}
        position={presets.sunset.sunPosition}
        color={presets.sunset.sunColor}
        intensity={presets.sunset.sunIntensity}
        castShadow={shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />

      {/* Warm limestone bounce hemisphere light */}
      <hemisphereLight
        ref={hemiLightRef}
        args={[
          presets.sunset.hemiSky,
          presets.sunset.hemiGround,
          presets.sunset.hemiIntensity,
        ]}
      />

      {/* Subtle eastern terracotta rim light separating silhouettes */}
      <directionalLight
        ref={rimLightRef}
        position={[12, 5.5, -8]}
        color={presets.sunset.rimColor}
        intensity={presets.sunset.rimIntensity}
      />

      <ambientLight
        ref={ambientLightRef}
        color={tokens.sandstone}
        intensity={presets.sunset.ambientIntensity}
      />

      {/* Floating cutaway rectangular island */}
      <group>
        <mesh
          geometry={islandGeos.topGeometry}
          receiveShadow={shadowsEnabled}
          onClick={(e) => {
            e.stopPropagation();
            if (selectedSlug) onSelectPlace(null);
          }}
        >
          <meshStandardMaterial vertexColors roughness={0.92} metalness={0.01} />
        </mesh>

        <mesh geometry={islandGeos.skirtGeometry} receiveShadow={shadowsEnabled}>
          <meshStandardMaterial vertexColors roughness={0.96} metalness={0.01} />
        </mesh>

        <mesh geometry={islandGeos.bottomGeometry}>
          <meshStandardMaterial color={tokens.umber} roughness={0.98} />
        </mesh>

        {/* Citadel fortress atop northern ridge */}
        <InstancedBoxes
          items={layout.citadelBlocks}
          palette={citadelPalette}
          roughness={0.88}
          castShadow={shadowsEnabled}
        />

        {/* Narrow stepped stone alleys */}
        <InstancedBoxes
          items={layout.streets}
          palette={streetPalette}
          roughness={0.95}
          castShadow={false}
        />

        {/* Procedural terraced old-town houses */}
        <InstancedBoxes
          items={layout.houses}
          palette={housePalette}
          roughness={0.86}
          castShadow={shadowsEnabled}
        />

        {/* Rooftop parapets & courtyard walls */}
        <InstancedBoxes
          items={layout.parapets}
          palette={housePalette}
          roughness={0.88}
          castShadow={false}
        />
        <InstancedBoxes
          items={layout.courtyardWalls}
          palette={citadelPalette}
          roughness={0.9}
          castShadow={false}
        />

        {/* Dark arched openings on south-facing facades */}
        <InstancedWindows items={layout.windows} color={tokens.stoneBrown} />

        {/* Instanced warm night window & alley glows (zero extra dynamic lights) */}
        <InstancedGlows items={layout.glowPoints} materialRef={glowMaterialRef} />

        {/* Sparse olive-hill tufts near the Mesopotamian plain */}
        <InstancedTrees
          items={layout.treeTufts}
          palette={treePalette}
          castShadow={shadowsEnabled}
        />

        {/* Generic category archetypes & accessible HTML pins for published places */}
        {projectedPlaces.map((projected) => {
          const isSelected = projected.place.slug === selectedSlug;
          const categoryLabel = getCategoryLabel(projected.place.category, locale);
          const pinOffsetY = projected.archetype === "mosque" ? 1.55 : 1.15;

          return (
            <group
              key={projected.place.slug}
              position={[projected.x, projected.y, projected.z]}
            >
              <group
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPlace(isSelected ? null : projected.place.slug);
                }}
              >
                <CategoryArchetypeMesh
                  archetype={projected.archetype}
                  selected={isSelected}
                  nightMix={archetypeNightMix}
                  stoneColor={tokens.limestone}
                  accentColor={
                    lightingMode === "night" ? tokens.clayGlow : tokens.terracotta
                  }
                  domeColor={tokens.sandstone}
                  darkRecessColor={tokens.stoneBrown}
                  castShadow={shadowsEnabled}
                />
              </group>

              <Html
                portal={portalRef as React.RefObject<HTMLElement>}
                position={[0, pinOffsetY, 0]}
                center
                zIndexRange={[10, 0]}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={copy.formatMarkerAriaLabel(
                    projected.place.title,
                    categoryLabel
                  )}
                  onClick={() =>
                    onSelectPlace(isSelected ? null : projected.place.slug)
                  }
                  className="pointer-events-auto group flex min-h-[44px] min-w-[44px] cursor-pointer flex-col items-center justify-end gap-1 rounded-[6px] px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  <span
                    className={[
                      "flex max-w-[164px] flex-col items-start rounded-[6px] border px-2 py-1 text-left transition-colors",
                      isSelected
                        ? "border-primary bg-primary text-on-primary"
                        : "border-border-strong bg-surface/95 text-ink group-hover:border-primary group-hover:bg-bg",
                    ].join(" ")}
                  >
                    <span className="w-full truncate font-sans text-[11px] leading-[14px] font-semibold">
                      {projected.place.title}
                    </span>
                    <span
                      className={[
                        "w-full truncate font-sans text-[10px] leading-[13px] font-medium",
                        isSelected ? "text-on-primary/90" : "text-secondary",
                      ].join(" ")}
                    >
                      {categoryLabel}
                    </span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={[
                      "block h-3 w-3 rounded-full border-2 transition-transform group-hover:scale-110",
                      isSelected
                        ? "border-limestone bg-primary scale-110"
                        : "border-bg bg-primary",
                    ].join(" ")}
                  />
                </button>
              </Html>
            </group>
          );
        })}
      </group>

      {/* Clamped orbit controls: never pans island offscreen, never dips below ground */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={[DEFAULT_TARGET.x, DEFAULT_TARGET.y, DEFAULT_TARGET.z]}
        enablePan={false}
        enableDamping
        dampingFactor={0.075}
        rotateSpeed={0.68}
        zoomSpeed={0.85}
        minPolarAngle={0.36}
        maxPolarAngle={1.16}
        minDistance={8.5}
        maxDistance={34}
        onStart={handleControlsStart}
        onChange={() => invalidate()}
      />
    </>
  );
}

/**
 * Client-only React Three Fiber diorama canvas, lazy-loaded via `next/dynamic(..., { ssr: false })`.
 */
export default function DioramaCanvas({
  projectedPlaces,
  locale,
  lightingMode,
  selectedSlug,
  onSelectPlace,
  resetSignal,
  prefersReducedMotion,
  onContextLost,
}: DioramaCanvasProps) {
  const copy = getDioramaCopy(locale);
  const tokens = useMemo(() => readDesignTokens(), []);

  const [maxDpr] = useState<number>(() => {
    if (typeof window === "undefined") return 1.5;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    return isCoarsePointer ? 1.5 : 2;
  });

  const [dpr, setDpr] = useState<number>(() => Math.min(maxDpr, 1.5));
  const [shadowsEnabled, setShadowsEnabled] = useState<boolean>(true);
  const contextLostCleanupRef = useRef<(() => void) | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      contextLostCleanupRef.current?.();
      contextLostCleanupRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop="demand"
        dpr={[1, dpr]}
        shadows={shadowsEnabled ? "percentage" : false}
        camera={{
          position: [
            DEFAULT_CAMERA_POS.x,
            DEFAULT_CAMERA_POS.y,
            DEFAULT_CAMERA_POS.z,
          ],
          fov: 38,
          near: 0.25,
          far: 140,
        }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        aria-label={copy.canvasAriaLabel}
        role="img"
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleLost = (event: Event) => {
            event.preventDefault();
            onContextLost();
          };
          canvas.addEventListener("webglcontextlost", handleLost, false);
          contextLostCleanupRef.current = () => {
            canvas.removeEventListener("webglcontextlost", handleLost, false);
          };
        }}
      >
        <PerformanceMonitor
          ms={350}
          iterations={6}
          onDecline={() => {
            setDpr(1);
            setShadowsEnabled(false);
          }}
          onIncline={() => {
            setDpr(maxDpr);
            setShadowsEnabled(true);
          }}
        />
        <SceneContent
          projectedPlaces={projectedPlaces}
          locale={locale}
          lightingMode={lightingMode}
          selectedSlug={selectedSlug}
          onSelectPlace={onSelectPlace}
          resetSignal={resetSignal}
          prefersReducedMotion={prefersReducedMotion}
          tokens={tokens}
          shadowsEnabled={shadowsEnabled}
          portalRef={portalRef}
        />
      </Canvas>
      <div
        ref={portalRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      />
    </div>
  );
}
