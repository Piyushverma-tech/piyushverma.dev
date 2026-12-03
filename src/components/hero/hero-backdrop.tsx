import { HeroEarth } from "./earth/hero-earth";

// The bottom of the scene fades out so it never bleeds into "Selected work".
const FADE_BOTTOM = "linear-gradient(to bottom, #000 62%, transparent 100%)";

/**
 * Hero background. Server component: the CSS fallback inside `HeroEarth` is plain HTML, so
 * LCP is the headline, never the canvas. The WebGL scene loads when the browser is idle and
 * cross-fades in. Settings live in `earth/config.ts`. Not `aria-hidden`: the canvas is
 * keyboard-steerable and carries its own accessible name.
 */
export function HeroBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10"
      style={{ maskImage: FADE_BOTTOM, WebkitMaskImage: FADE_BOTTOM }}
    >
      <HeroEarth />
    </div>
  );
}
