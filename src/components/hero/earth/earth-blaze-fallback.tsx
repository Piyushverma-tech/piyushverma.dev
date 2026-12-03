import { cn } from "@/lib/cn";

// Same dusk glow and limb as the live scene, as pure CSS. It is in the server HTML, so the
// hero has a background before any script runs, and it stays if WebGL is unavailable.
const BACKGROUND =
  "radial-gradient(ellipse at 32% 38%, #312034 0%, #101421 22%, #020308 52%, #000 78%)";
const LIMB_SHADOW = "-2px -2px 3px #aa7c79, -8px -8px 38px #62406166";

interface Props {
  /** Fades out once the WebGL scene is on screen. */
  visible: boolean;
  /** Same horizontal flip as the canvas, so the two cross-fade seamlessly. */
  mirror: boolean;
}

export function EarthBlazeFallback({ visible, mirror }: Props) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500",
        !visible && "opacity-0",
      )}
      style={{ background: BACKGROUND, transform: mirror ? "scaleX(-1)" : undefined }}
    >
      <div
        className="absolute rounded-full bg-black"
        style={{
          width: "180%",
          height: "220%",
          left: "-20%",
          top: "18%",
          boxShadow: LIMB_SHADOW,
          transform: "rotate(-28deg)",
        }}
      />
    </div>
  );
}
