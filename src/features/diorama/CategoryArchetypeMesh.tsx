"use client";

import type { CategoryArchetype } from "./terrain";

export interface CategoryArchetypeMeshProps {
  archetype: CategoryArchetype;
  selected: boolean;
  nightMix: number;
  stoneColor: string;
  accentColor: string;
  domeColor: string;
  darkRecessColor: string;
  castShadow: boolean;
}

/**
 * Generic low-poly architectural silhouette placed at a published place's coordinates.
 * Intentionally schematic per category — never models specific named monuments.
 */
export function CategoryArchetypeMesh({
  archetype,
  selected,
  nightMix,
  stoneColor,
  accentColor,
  domeColor,
  darkRecessColor,
  castShadow,
}: CategoryArchetypeMeshProps) {
  const emissive = selected ? accentColor : "#000000";
  const emissiveIntensity = selected ? 0.28 : 0;
  const windowGlow = nightMix > 0.08 ? "#FFB75A" : darkRecessColor;
  const windowEmissive = nightMix > 0.08 ? "#F59E3D" : "#000000";
  const windowEmissiveIntensity = nightMix * 1.15;

  return (
    <group>
      {/* Stone plinth sinking slightly into the sloped terrace */}
      <mesh position={[0, -0.06, 0]} receiveShadow castShadow={castShadow}>
        <boxGeometry args={[0.96, 0.24, 0.88]} />
        <meshStandardMaterial
          color={selected ? accentColor : stoneColor}
          roughness={0.9}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity * 0.7}
        />
      </mesh>

      {archetype === "mosque" && (
        <group position={[0, 0.06, 0]}>
          {/* Main prayer block */}
          <mesh position={[-0.08, 0.24, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.66, 0.48, 0.56]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.85}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Shallow dome */}
          <mesh position={[-0.08, 0.49, 0]} castShadow={castShadow}>
            <sphereGeometry args={[0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
          {/* Slender minaret */}
          <mesh position={[0.31, 0.62, -0.14]} castShadow={castShadow}>
            <cylinderGeometry args={[0.055, 0.072, 1.24, 8]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.82}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Minaret gallery ring */}
          <mesh position={[0.31, 0.96, -0.14]}>
            <cylinderGeometry args={[0.088, 0.082, 0.07, 8]} />
            <meshStandardMaterial color={domeColor} roughness={0.8} />
          </mesh>
          {/* Minaret cap */}
          <mesh position={[0.31, 1.32, -0.14]}>
            <coneGeometry args={[0.06, 0.18, 8]} />
            <meshStandardMaterial color={accentColor} roughness={0.75} />
          </mesh>
          {/* South-facing window accent */}
          <mesh position={[-0.08, 0.22, 0.285]}>
            <boxGeometry args={[0.16, 0.18, 0.02]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
              roughness={0.9}
            />
          </mesh>
        </group>
      )}

      {archetype === "madrasa" && (
        <group position={[0, 0.06, 0]}>
          {/* Back main wing */}
          <mesh position={[0, 0.24, -0.16]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.84, 0.48, 0.34]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.86}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Two flanking courtyard wings */}
          <mesh position={[-0.32, 0.18, 0.14]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.2, 0.36, 0.32]} />
            <meshStandardMaterial color={stoneColor} roughness={0.88} />
          </mesh>
          <mesh position={[0.32, 0.18, 0.14]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.2, 0.36, 0.32]} />
            <meshStandardMaterial color={stoneColor} roughness={0.88} />
          </mesh>
          {/* Two small domes */}
          <mesh position={[-0.22, 0.48, -0.16]} castShadow={castShadow}>
            <sphereGeometry args={[0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
          <mesh position={[0.22, 0.48, -0.16]} castShadow={castShadow}>
            <sphereGeometry args={[0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
          {/* Courtyard iwan opening */}
          <mesh position={[0, 0.2, 0.015]}>
            <boxGeometry args={[0.22, 0.24, 0.03]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
        </group>
      )}

      {archetype === "church" && (
        <group position={[0, 0.06, 0]}>
          {/* Nave block */}
          <mesh position={[-0.08, 0.25, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.64, 0.5, 0.5]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.85}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Small bell tower */}
          <mesh position={[0.26, 0.44, 0]} castShadow={castShadow}>
            <boxGeometry args={[0.2, 0.88, 0.2]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.84}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Belfry opening */}
          <mesh position={[0.26, 0.72, 0.105]}>
            <boxGeometry args={[0.09, 0.13, 0.02]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
          {/* Pyramid bell-tower cap */}
          <mesh position={[0.26, 0.96, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.16, 0.18, 4]} />
            <meshStandardMaterial color={accentColor} roughness={0.8} />
          </mesh>
        </group>
      )}

      {archetype === "mansion" && (
        <group position={[0, 0.06, 0]}>
          {/* Broad two-story residence */}
          <mesh position={[0, 0.28, -0.06]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.84, 0.56, 0.54]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.85}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Lower terrace wings framing a central arched iwan */}
          <mesh position={[-0.29, 0.15, 0.24]} castShadow={castShadow}>
            <boxGeometry args={[0.24, 0.3, 0.18]} />
            <meshStandardMaterial color={domeColor} roughness={0.88} />
          </mesh>
          <mesh position={[0.29, 0.15, 0.24]} castShadow={castShadow}>
            <boxGeometry args={[0.24, 0.3, 0.18]} />
            <meshStandardMaterial color={domeColor} roughness={0.88} />
          </mesh>
          {/* Deep central iwan recess */}
          <mesh position={[0, 0.23, 0.215]}>
            <boxGeometry args={[0.26, 0.3, 0.04]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
          {/* Upper iwan lintel / cornice */}
          <mesh position={[0, 0.58, -0.06]}>
            <boxGeometry args={[0.88, 0.06, 0.58]} />
            <meshStandardMaterial color={domeColor} roughness={0.84} />
          </mesh>
        </group>
      )}

      {archetype === "fortification" && (
        <group position={[0, 0.06, 0]}>
          {/* Rampart curtain wall */}
          <mesh position={[0, 0.28, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.88, 0.56, 0.28]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.9}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Corner bastion */}
          <mesh position={[-0.34, 0.36, 0.04]} castShadow={castShadow}>
            <boxGeometry args={[0.3, 0.72, 0.36]} />
            <meshStandardMaterial color={domeColor} roughness={0.88} />
          </mesh>
          {/* Battlements */}
          {[-0.1, 0.14, 0.36].map((mx) => (
            <mesh key={mx} position={[mx, 0.61, 0]}>
              <boxGeometry args={[0.14, 0.12, 0.26]} />
              <meshStandardMaterial color={stoneColor} roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {archetype === "caravanserai" && (
        <group position={[0, 0.06, 0]}>
          {/* Four perimeter courtyard wings */}
          <mesh position={[0, 0.2, -0.26]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.84, 0.4, 0.2]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.86}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[0, 0.2, 0.26]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.84, 0.4, 0.2]} />
            <meshStandardMaterial color={stoneColor} roughness={0.86} />
          </mesh>
          <mesh position={[-0.32, 0.2, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.2, 0.4, 0.36]} />
            <meshStandardMaterial color={stoneColor} roughness={0.86} />
          </mesh>
          <mesh position={[0.32, 0.2, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.2, 0.4, 0.36]} />
            <meshStandardMaterial color={stoneColor} roughness={0.86} />
          </mesh>
          {/* Portal gate */}
          <mesh position={[0, 0.16, 0.365]}>
            <boxGeometry args={[0.2, 0.24, 0.03]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
        </group>
      )}

      {archetype === "bath" && (
        <group position={[0, 0.06, 0]}>
          {/* Low sturdy stone block */}
          <mesh position={[0, 0.17, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.82, 0.34, 0.62]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.87}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          {/* Clustered small bath domes */}
          <mesh position={[-0.18, 0.34, 0]} castShadow={castShadow}>
            <sphereGeometry args={[0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
          <mesh position={[0.16, 0.34, -0.08]} castShadow={castShadow}>
            <sphereGeometry args={[0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
          <mesh position={[0.18, 0.34, 0.14]} castShadow={castShadow}>
            <sphereGeometry args={[0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={domeColor} roughness={0.78} />
          </mesh>
        </group>
      )}

      {archetype === "large-house" && (
        <group position={[0, 0.06, 0]}>
          <mesh position={[0, 0.27, 0]} castShadow={castShadow} receiveShadow>
            <boxGeometry args={[0.78, 0.54, 0.58]} />
            <meshStandardMaterial
              color={stoneColor}
              roughness={0.85}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
          <mesh position={[-0.18, 0.26, 0.295]}>
            <boxGeometry args={[0.14, 0.18, 0.02]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
          <mesh position={[0.18, 0.26, 0.295]}>
            <boxGeometry args={[0.14, 0.18, 0.02]} />
            <meshStandardMaterial
              color={windowGlow}
              emissive={windowEmissive}
              emissiveIntensity={windowEmissiveIntensity}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
