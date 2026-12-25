import { EARTH_TEXTURE } from "./options";

/**
 * Hero scene settings. This file is the only place they can be changed, so visitors only
 * ever see the scene as configured here (there are no on-page controls).
 * Every value is clamped by the renderer, so an out-of-range number cannot break the page.
 */
export interface HeroEarthSettings {
  /** Flip the scene: planet on the left under the headline, light and nebula on the right. */
  mirror: boolean;
  /** Pointer and keyboard steer the light along the horizon; hold, then release for an aurora. */
  interactive: boolean;
  /** 0–5400. Desktop. */
  starCount: number;
  /** 0–5400. Phones and coarse pointers, where fill rate matters more. */
  liteStarCount: number;
  /** Nebula exposure, 0–3. 1 is the original artwork. */
  galaxyBrightness: number;
  /** Earth detail, 0–3. */
  surfaceBrightness: number;
  /** Sun glow, atmospheric rim and surface light, 0–3. */
  illumination: number;
  /** Aurora on release (and on hold with the keyboard). */
  auroraEnabled: boolean;
  /** Keep the aurora visible all the time. Handy while tuning, off for the real page. */
  auroraPreview: boolean;
  /** `#RGB` or `#RRGGBB`. Leave undefined to keep the original green/violet aurora. */
  auroraColor?: string;
  /** `#RGB` or `#RRGGBB`. Leave undefined to keep the original nebula colours. */
  backgroundColor?: string;
  /**
   * Cloud-free equirectangular Earth map.
   * TODO(owner): self-host it (for example /earth.jpg in public/) so the hero does not
   * depend on a third-party CDN. Without the texture the planet renders as a dark disc.
   */
  textureUrl: string;
}

export const heroEarth: HeroEarthSettings = {
  mirror: true,
  interactive: true,
  starCount: 1800,
  liteStarCount: 900,
  galaxyBrightness: 1.5,
  surfaceBrightness: 2.5,
  illumination: 1.5,
  auroraEnabled: true,
  auroraPreview: false,
  // auroraColor: "#118a66",
  // backgroundColor: "#634369",
  textureUrl: EARTH_TEXTURE,
};
