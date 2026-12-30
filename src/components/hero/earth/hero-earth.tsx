"use client";

import { EarthBlaze } from "./earth-blaze";
import { heroEarth } from "./config";
import { useLiteMode } from "./use-lite-mode";

/**
 * The hero background: `EarthBlaze` configured from `config.ts`. Pointer input is read from
 * the hero section (`data-field-host`) because the headline sits on top of the canvas.
 */
export function HeroEarth({ visible }: { visible: boolean }) {
  const lite = useLiteMode();
  const { liteStarCount, starCount, ...scene } = heroEarth;
  return (
    <EarthBlaze
      {...scene}
      visible={visible}
      starCount={lite ? liteStarCount : starCount}
      pointerHostSelector="[data-field-host]"
      label="Earth's horizon at dusk beneath a field of stars. Move the pointer to guide the light."
      className="absolute inset-0 aspect-auto h-full"
    />
  );
}
