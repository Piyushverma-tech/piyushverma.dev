import { finite } from "./math";
import type { Color, RendererOptions } from "./types";

/** NASA Blue Marble, January 2004, cloud-free topography (equirectangular). */
export const EARTH_TEXTURE = "/earth.jpg";

export const MAX_STARS = 5400;

/** `#RGB` or `#RRGGBB` to a tint colour. Anything else means "no tint" (alpha 0). */
export function parseHexColor(value?: string): Color {
  if (!value || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return [0, 0, 0, 0];
  const hex =
    value.length === 4
      ? value
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : value.slice(1);
  return [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
    1,
  ];
}

export interface OptionInput {
  starCount: number;
  galaxyBrightness: number;
  surfaceBrightness: number;
  illumination: number;
  auroraColor?: string;
  backgroundColor?: string;
  auroraPreview: boolean;
  auroraEnabled: boolean;
  interactive: boolean;
  mirror: boolean;
  textureUrl: string;
  reducedMotion?: boolean;
}

/** Clamp every tunable to its safe range so a typo in the config cannot break the scene. */
export function normalizeOptions(input: OptionInput): RendererOptions {
  return {
    starCount: Math.round(finite(input.starCount, 1800, MAX_STARS)),
    galaxyBrightness: finite(input.galaxyBrightness, 1, 3),
    surfaceBrightness: finite(input.surfaceBrightness, 1, 3),
    illumination: finite(input.illumination, 1, 3),
    auroraColor: parseHexColor(input.auroraColor),
    backgroundColor: parseHexColor(input.backgroundColor),
    auroraPreview: input.auroraPreview,
    auroraEnabled: input.auroraEnabled,
    interactive: input.interactive,
    mirror: input.mirror,
    textureUrl: input.textureUrl,
    reducedMotion: input.reducedMotion,
  };
}
