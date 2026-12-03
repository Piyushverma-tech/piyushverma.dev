/** Points drawn per star: the star itself plus a tail that smears out while the light is held. */
export const STAR_POINTS = 7;
/** Floats per point: x, y, size, identity, tail index. */
const FLOATS_PER_POINT = 5;

/**
 * Deterministic star field (a fixed LCG seed, so every visit and the server agree).
 * Layout per point: [x, y, size, identity, tail], x and y in 0–1.
 */
export function buildStarData(count: number): Float32Array {
  let seed = 428731;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const data = new Float32Array(count * STAR_POINTS * FLOATS_PER_POINT);
  let at = 0;
  for (let i = 0; i < count; i++) {
    const x = random();
    const y = random();
    const size = 1 + Math.pow(random(), 2.4) * 2.6;
    const identity = random();
    for (let tail = 0; tail < STAR_POINTS; tail++) {
      data.set([x, y, size, identity, tail], at);
      at += FLOATS_PER_POINT;
    }
  }
  return data;
}
