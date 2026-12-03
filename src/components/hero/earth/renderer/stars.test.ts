import { describe, expect, it } from "vitest";
import { STAR_POINTS, buildStarData } from "./stars";

describe("buildStarData", () => {
  it("is deterministic, so the sky is the same on every visit", () => {
    expect(buildStarData(50)).toEqual(buildStarData(50));
  });

  it("lays out STAR_POINTS points of 5 floats per star", () => {
    expect(buildStarData(10)).toHaveLength(10 * STAR_POINTS * 5);
    expect(buildStarData(0)).toHaveLength(0);
  });

  it("keeps positions in 0–1, sizes in range, and tail indices 0..N-1 per star", () => {
    const data = buildStarData(40);
    for (let star = 0; star < 40; star++) {
      for (let tail = 0; tail < STAR_POINTS; tail++) {
        const at = (star * STAR_POINTS + tail) * 5;
        const [x, y, size, identity, index] = Array.from(data.slice(at, at + 5));
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(1);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(1);
        expect(size).toBeGreaterThanOrEqual(1);
        expect(size).toBeLessThanOrEqual(3.6);
        expect(identity).toBeGreaterThanOrEqual(0);
        expect(index).toBe(tail);
      }
    }
  });

  it("repeats a star's position and identity across its tail points", () => {
    const data = buildStarData(3);
    for (let tail = 1; tail < STAR_POINTS; tail++) {
      expect(Array.from(data.slice(tail * 5, tail * 5 + 4))).toEqual(
        Array.from(data.slice(0, 4)),
      );
    }
  });
});
