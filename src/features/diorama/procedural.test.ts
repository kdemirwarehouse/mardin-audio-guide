import { describe, expect, it } from "vitest";
import {
  createSeededRandom,
  DEFAULT_DIORAMA_SEED,
  generateDioramaLayout,
  generateStarPositions,
} from "./procedural";
import { ISLAND_HALF_D, ISLAND_HALF_W } from "./terrain";

describe("diorama procedural generation", () => {
  it("produces deterministic pseudo-random sequences for a given seed", () => {
    const a = createSeededRandom(12345);
    const b = createSeededRandom(12345);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());

    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("generates hundreds of terraced houses deterministically within island bounds", () => {
    const markers = [
      { x: -2.0, z: -1.1 },
      { x: 1.8, z: 0.4 },
    ];

    const layoutA = generateDioramaLayout(markers, DEFAULT_DIORAMA_SEED);
    const layoutB = generateDioramaLayout(markers, DEFAULT_DIORAMA_SEED);

    expect(layoutA).toEqual(layoutB);
    expect(layoutA.houses.length).toBeGreaterThanOrEqual(140);
    expect(layoutA.citadelBlocks.length).toBeGreaterThan(15);
    expect(layoutA.streets.length).toBeGreaterThan(40);
    expect(layoutA.windows.length).toBeGreaterThan(100);
    expect(layoutA.glowPoints.length).toBeGreaterThan(50);

    for (const house of layoutA.houses) {
      expect(Math.abs(house.x)).toBeLessThan(ISLAND_HALF_W);
      expect(Math.abs(house.z)).toBeLessThan(ISLAND_HALF_D);
      expect(house.w).toBeGreaterThan(0);
      expect(house.h).toBeGreaterThan(0);
      expect(house.d).toBeGreaterThan(0);
    }
  });

  it("keeps procedural houses clear of published place markers", () => {
    const markers = [
      { x: -1.5, z: -0.9 },
      { x: 2.2, z: 0.6 },
    ];
    const layout = generateDioramaLayout(markers, DEFAULT_DIORAMA_SEED);

    for (const house of layout.houses) {
      for (const marker of markers) {
        const dist = Math.hypot(house.x - marker.x, house.z - marker.z);
        expect(dist).toBeGreaterThanOrEqual(0.87);
      }
    }
  });

  it("places the hilltop citadel along the northern ridge (-Z)", () => {
    const layout = generateDioramaLayout([], DEFAULT_DIORAMA_SEED);
    for (const block of layout.citadelBlocks) {
      expect(block.z).toBeLessThan(-4.2);
      expect(block.y).toBeGreaterThan(3.0);
    }
  });

  it("generates deterministic night sky star coordinates in the upper hemisphere", () => {
    const starsA = generateStarPositions(60, 40, 777);
    const starsB = generateStarPositions(60, 40, 777);

    expect(starsA).toEqual(starsB);
    expect(starsA.length).toBe(180);
    for (let i = 0; i < 60; i++) {
      expect(starsA[i * 3 + 1]).toBeGreaterThan(-1);
    }
  });
});
