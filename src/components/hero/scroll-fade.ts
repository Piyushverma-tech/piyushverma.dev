/** Keep a useful fade on tall displays where Work already starts above the midpoint. */
export function fadeDistance(headingY: number, viewport: number, heroHeight: number) {
  return Math.min(heroHeight, Math.max(heroHeight * 0.45, headingY - viewport / 2));
}

export function backdropOpacity(scroll: number, distance: number) {
  if (scroll <= 0) return 1;
  if (scroll >= distance) return 0;
  const t = scroll / distance;
  return 1 - t * t * (3 - 2 * t);
}
