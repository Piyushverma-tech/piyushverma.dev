import { describe, expect, it } from "vitest";
import { ALPHA, FIELD_SEED } from "./config";
import { generateLayout } from "./layout";

describe("generateLayout", () => {
  it("is deterministic and prefix-stable (poster matches the live field)", () => {
    const a = generateLayout(110, FIELD_SEED);
    const b = generateLayout(280, FIELD_SEED);
    for (let i = 0; i < 110; i++) {
      expect(b.nx[i]).toBe(a.nx[i]);
      expect(b.ny[i]).toBe(a.ny[i]);
      expect(b.shape[i]).toBe(a.shape[i]);
      expect(b.color[i]).toBe(a.color[i]);
    }
  });

  it("keeps values in range", () => {
    const L = generateLayout(2000, FIELD_SEED);
    let cyan = 0;
    for (let i = 0; i < L.count; i++) {
      expect(L.nx[i]).toBeGreaterThanOrEqual(0);
      expect(L.nx[i]).toBeLessThanOrEqual(1);
      expect(L.ny[i]).toBeGreaterThanOrEqual(0);
      expect(L.ny[i]).toBeLessThanOrEqual(1);
      expect(L.alpha[i]).toBeGreaterThanOrEqual(ALPHA.min);
      expect(L.alpha[i]).toBeLessThanOrEqual(ALPHA.min + ALPHA.span);
      cyan += L.color[i];
    }
    expect(cyan / L.count).toBeGreaterThan(0.25);
    expect(cyan / L.count).toBeLessThan(0.35);
  });

  it("spreads evenly: no side of the screen is denser than another", () => {
    for (const n of [120, 280, 460]) {
      const L = generateLayout(n, FIELD_SEED);
      const cols = new Array(5).fill(0);
      let left = 0;
      for (let i = 0; i < n; i++) {
        cols[Math.min(4, Math.floor(L.nx[i] * 5))]++;
        if (L.nx[i] < 0.5) left++;
      }
      expect(left / n).toBeGreaterThan(0.45);
      expect(left / n).toBeLessThan(0.55);
      for (const c of cols) {
        expect(c / n).toBeGreaterThan(0.16);
        expect(c / n).toBeLessThan(0.24);
      }
    }
  });
});
