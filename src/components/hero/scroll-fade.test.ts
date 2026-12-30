import { describe, expect, it } from "vitest";
import { backdropOpacity, fadeDistance } from "./scroll-fade";

describe("Home backdrop", () => {
  it("fades out when the Work heading reaches mid-screen", () => {
    const distance = fadeDistance(740, 900, 580);
    expect(distance).toBe(290);
    expect(backdropOpacity(-10, distance)).toBe(1);
    expect(backdropOpacity(145, distance)).toBe(0.5);
    expect(backdropOpacity(290, distance)).toBe(0);
    expect(backdropOpacity(900, distance)).toBe(0);
    expect(backdropOpacity(289, distance)).toBeGreaterThan(0);
  });

  it("finishes within the hero and preserves the opening frame on tall screens", () => {
    expect(fadeDistance(740, 300, 580)).toBe(580);
    expect(fadeDistance(740, 1600, 580)).toBe(145);
    expect(backdropOpacity(0, 0)).toBe(1);
  });
});
