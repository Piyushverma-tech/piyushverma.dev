import { ALPHA } from "./config";
import { mulberry32 } from "./rng";

export const SHAPE = { dot: 0, square: 1, tick: 2, plus: 3 } as const;

export type Layout = {
  count: number;
  /** Normalised 0..1 positions so the layout works at any size. */
  nx: Float32Array;
  ny: Float32Array;
  color: Uint8Array; // 0 grey, 1 cyan
  shape: Uint8Array;
  /** dot radius / square half-size / tick half-length / plus half-size, in px */
  size: Float32Array;
  alpha: Float32Array;
  rot: Float32Array;
  depth: Float32Array;
};

/** Candidates tried per particle: more = more even, fewer = more organic. */
const CANDIDATES = 7;
/** Typical hero aspect (w/h), so "even" is measured in screen px, not in 0..1 units. */
const ASPECT = 2.6;

/**
 * Deterministic layout. Prefix-stable: the first N particles are identical whatever
 * `count` is, so the server-rendered poster matches the live field's first frame.
 *
 * Spread is even across the whole box (no left/right weighting): every particle is the
 * best of a few random candidates, i.e. the one furthest from the particles placed so
 * far (Mitchell's best-candidate). That keeps the density flat without a grid look, and
 * any prefix of the sequence is itself evenly spread. The area around the headline is
 * dimmed by the quiet zone at draw time instead, so the layout stays uniform.
 */
export function generateLayout(count: number, seed: number): Layout {
  const r = mulberry32(seed);
  const L: Layout = {
    count,
    nx: new Float32Array(count),
    ny: new Float32Array(count),
    color: new Uint8Array(count),
    shape: new Uint8Array(count),
    size: new Float32Array(count),
    alpha: new Float32Array(count),
    rot: new Float32Array(count),
    depth: new Float32Array(count),
  };

  for (let i = 0; i < count; i++) {
    let nx = r();
    let ny = r();
    if (i > 0) {
      let bestD = -1;
      for (let c = 0; c < CANDIDATES; c++) {
        const cx = c === 0 ? nx : r();
        const cy = c === 0 ? ny : r();
        let nearest = Infinity;
        for (let j = 0; j < i; j++) {
          const dx = (L.nx[j] - cx) * ASPECT;
          const dy = L.ny[j] - cy;
          const d = dx * dx + dy * dy;
          if (d < nearest) nearest = d;
        }
        if (nearest > bestD) {
          bestD = nearest;
          nx = cx;
          ny = cy;
        }
      }
    }
    const s = r();
    const shape =
      s < 0.5 ? SHAPE.dot : s < 0.8 ? SHAPE.square : s < 0.95 ? SHAPE.tick : SHAPE.plus;

    L.nx[i] = nx;
    L.ny[i] = ny;
    L.color[i] = r() < 0.3 ? 1 : 0;
    L.shape[i] = shape;
    L.size[i] =
      shape === SHAPE.dot
        ? 1 + r()
        : shape === SHAPE.square
          ? 1.5 + r()
          : shape === SHAPE.tick
            ? 3 + 2 * r()
            : 2 + r();
    L.alpha[i] = ALPHA.min + ALPHA.span * r();
    L.rot[i] = r() * Math.PI;
    L.depth[i] = 0.4 + 0.6 * r();
  }
  return L;
}
