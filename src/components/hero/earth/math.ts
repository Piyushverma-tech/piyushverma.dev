export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

/** Clamp to 0–max, falling back when the input is NaN or infinite. */
export const finite = (n: number, fallback: number, max: number) =>
  clamp(Number.isFinite(n) ? n : fallback, 0, max);
