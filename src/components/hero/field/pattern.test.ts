import { describe, expect, it } from "vitest";
import { PATTERNS, generatePattern } from "./pattern";
import { mulberry32 } from "./rng";

function largestShare(m: number, edges: Int32Array): number {
  const parent = Array.from({ length: m }, (_, i) => i);
  const find = (a: number): number =>
    parent[a] === a ? a : (parent[a] = find(parent[a]));
  for (let e = 0; e < edges.length; e += 2) parent[find(edges[e])] = find(edges[e + 1]);
  const size = new Map<number, number>();
  for (let i = 0; i < m; i++) size.set(find(i), (size.get(find(i)) ?? 0) + 1);
  return Math.max(...size.values()) / m;
}

describe("patterns", () => {
  for (const kind of PATTERNS) {
    it(`${kind}: valid, connected, spaced, and sized to the wanted radius`, () => {
      for (const m of [5, 9, 16, 34, 56]) {
        for (let seed = 1; seed <= 25; seed++) {
          const spacing = 27;
          const p = generatePattern(kind, m, spacing, mulberry32(seed * 7919 + m));
          // Penrose keeps whole symmetric shells, so it may build a few nodes under budget
          expect(p.x.length).toBeLessThanOrEqual(m);
          expect(p.x.length).toBeGreaterThanOrEqual(
            kind === "penrose" ? Math.min(m, 5) : m,
          );
          const n = p.x.length;
          expect(p.edgeCount).toBeGreaterThanOrEqual(n - 2);
          const seen = new Set<string>();
          for (let e = 0; e < p.edgeCount; e++) {
            const a = p.edges[e * 2];
            const b = p.edges[e * 2 + 1];
            expect(a).not.toBe(b);
            expect(a).toBeGreaterThanOrEqual(0);
            expect(b).toBeLessThan(n);
            const key = a < b ? `${a}-${b}` : `${b}-${a}`;
            expect(seen.has(key)).toBe(false);
            seen.add(key);
          }
          expect(largestShare(n, p.edges)).toBeGreaterThanOrEqual(n >= 12 ? 0.9 : 0.6);
          let far = 0;
          let near = Infinity;
          for (let a = 0; a < n; a++) {
            far = Math.max(far, Math.hypot(p.x[a], p.y[a]));
            for (let b = a + 1; b < n; b++)
              near = Math.min(near, Math.hypot(p.x[a] - p.x[b], p.y[a] - p.y[b]));
          }
          const want = spacing * Math.sqrt(n / Math.PI);
          expect(far).toBeGreaterThan(want * 0.95);
          expect(far).toBeLessThan(want * 1.5);
          // particles are 1-3 px, but nodes must not stack into one blob
          expect(near, `${kind} m=${m} seed=${seed}`).toBeGreaterThan(spacing * 0.2);
        }
      }
    });
  }

  it("differs from call to call", () => {
    const rng = mulberry32(5);
    const a = generatePattern("lens", 40, 27, rng);
    const b = generatePattern("lens", 40, 27, rng);
    expect(Array.from(a.x)).not.toEqual(Array.from(b.x));
  });
});
