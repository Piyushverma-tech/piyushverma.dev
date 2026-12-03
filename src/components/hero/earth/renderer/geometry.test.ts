import { describe, expect, it } from "vitest";
import { carryAngle, computeGeometry, pickPixelRatio } from "./geometry";

describe("computeGeometry", () => {
  it.each([0.3, 0.4, 0.67, 1, 1.6, 2.48, 4])(
    "keeps the resting light inside its limits (aspect %s)",
    (aspect) => {
      const g = computeGeometry(aspect);
      expect(g.low).toBeLessThan(g.rest);
      expect(g.rest).toBeLessThan(g.high);
      // The light's angle is never positive (atan2 would wrap on a very narrow canvas).
      expect(g.high).toBeLessThan(0);
      expect(g.radius).toBeGreaterThanOrEqual(1.4);
    },
  );

  it("puts the planet below and to the right of the visible limb, like the original", () => {
    const g = computeGeometry(2.48);
    expect(g.center[1]).toBeGreaterThan(1);
  });
});

describe("carryAngle", () => {
  it("starts at the resting angle", () => {
    const next = computeGeometry(1.6);
    expect(carryAngle(0, undefined, next)).toBe(next.rest);
  });

  it("keeps the offset from rest across a resize and respects the new limits", () => {
    const before = computeGeometry(1.6);
    const after = computeGeometry(2.48);
    const moved = before.rest + 0.1;
    const carried = carryAngle(moved, before, after);
    expect(carried).toBeCloseTo(after.rest + 0.1, 10);
    expect(carryAngle(after.high + 5, before, after)).toBe(after.high);
  });
});

describe("pickPixelRatio", () => {
  it("never exceeds 2x or the pixel budget", () => {
    expect(pickPixelRatio({ width: 400, height: 300 }, 3, 16384)).toBe(2);
    const big = pickPixelRatio({ width: 3000, height: 2000 }, 2, 16384);
    expect(big * big * 3000 * 2000).toBeLessThanOrEqual(3_000_001);
  });

  it("falls back to 1 when the device ratio is unknown", () => {
    expect(pickPixelRatio({ width: 800, height: 400 }, 0, 16384)).toBe(1);
  });
});
