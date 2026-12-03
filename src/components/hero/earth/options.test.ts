import { describe, expect, it } from "vitest";
import { MAX_STARS, normalizeOptions, parseHexColor, type OptionInput } from "./options";

const base: OptionInput = {
  starCount: 1800,
  galaxyBrightness: 1,
  surfaceBrightness: 1,
  illumination: 1,
  auroraPreview: false,
  auroraEnabled: true,
  interactive: true,
  mirror: true,
  textureUrl: "/earth.jpg",
};

describe("parseHexColor", () => {
  it("parses #RRGGBB and #RGB into 0–1 channels with alpha 1", () => {
    expect(parseHexColor("#ff8000")).toEqual([1, 128 / 255, 0, 1]);
    expect(parseHexColor("#0f0")).toEqual([0, 1, 0, 1]);
  });

  it("means no tint (alpha 0) for missing or invalid input", () => {
    for (const bad of [undefined, "", "red", "#12", "#12345", "#gggggg"]) {
      expect(parseHexColor(bad)).toEqual([0, 0, 0, 0]);
    }
  });
});

describe("normalizeOptions", () => {
  it("clamps out-of-range numbers instead of trusting the config", () => {
    const out = normalizeOptions({
      ...base,
      starCount: 99_999,
      galaxyBrightness: 12,
      surfaceBrightness: -4,
      illumination: 3.5,
    });
    expect(out.starCount).toBe(MAX_STARS);
    expect(out.galaxyBrightness).toBe(3);
    expect(out.surfaceBrightness).toBe(0);
    expect(out.illumination).toBe(3);
  });

  it("falls back to the defaults for NaN and rounds the star count", () => {
    const out = normalizeOptions({ ...base, starCount: NaN, illumination: Infinity });
    expect(out.starCount).toBe(1800);
    expect(out.illumination).toBe(1);
    expect(normalizeOptions({ ...base, starCount: 900.6 }).starCount).toBe(901);
  });

  it("passes flags and the texture through untouched", () => {
    const out = normalizeOptions({ ...base, auroraColor: "#118a66" });
    expect(out).toMatchObject({
      mirror: true,
      interactive: true,
      textureUrl: "/earth.jpg",
    });
    expect(out.auroraColor[3]).toBe(1);
    expect(out.backgroundColor).toEqual([0, 0, 0, 0]);
  });
});
