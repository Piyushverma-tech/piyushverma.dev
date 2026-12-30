"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { EarthBlazeFallback } from "./earth-blaze-fallback";
import { EarthBlazeInstructions } from "./earth-blaze-instructions";
import { EARTH_TEXTURE, normalizeOptions } from "./options";
import type { EarthBlazeProps, RendererHandle, RendererStatus } from "./types";

/**
 * A cloud-free Earth horizon under a star field. Give the container a height, or use its
 * 16:10 ratio. The WebGL renderer is a separate chunk that loads once the browser is idle;
 * until then (and without WebGL) a CSS version of the scene shows.
 */
export function EarthBlaze({
  visible = true,
  className,
  style,
  children,
  starCount = 2000,
  galaxyBrightness = 2,
  surfaceBrightness = 2,
  auroraColor,
  backgroundColor,
  illumination = 2,
  auroraPreview = false,
  auroraEnabled = true,
  interactive = true,
  textureUrl = EARTH_TEXTURE,
  reducedMotion,
  mirror = false,
  pointerHostSelector,
  label = "Earth Blaze: sunlight over Europe beneath a field of stars",
}: EarthBlazeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<RendererHandle | null>(null);
  const instructionsId = useId();
  const [status, setStatus] = useState<RendererStatus>("pending");

  const options = useMemo(
    () =>
      normalizeOptions({
        starCount,
        galaxyBrightness,
        surfaceBrightness,
        illumination,
        auroraColor,
        backgroundColor,
        auroraPreview,
        auroraEnabled,
        interactive,
        mirror,
        textureUrl,
        reducedMotion,
      }),
    [
      starCount,
      galaxyBrightness,
      surfaceBrightness,
      illumination,
      auroraColor,
      backgroundColor,
      auroraPreview,
      auroraEnabled,
      interactive,
      mirror,
      textureUrl,
      reducedMotion,
    ],
  );
  const latest = useRef(options);

  useLayoutEffect(() => {
    rendererRef.current?.setVisible(visible);
  }, [visible]);

  // Keep GPU resources across fades, but release them on unmount or host changes.
  useEffect(() => {
    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, [pointerHostSelector]);

  // A deep link may never need the renderer.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible || rendererRef.current) return;
    const pointerTarget =
      (pointerHostSelector ? canvas.closest<HTMLElement>(pointerHostSelector) : null) ??
      canvas;
    let cancelled = false;

    const start = () => {
      import("./renderer/create-renderer").then(({ createRenderer }) => {
        if (cancelled) return;
        rendererRef.current = createRenderer({
          canvas,
          pointerTarget,
          options: latest.current,
          onStatus: setStatus,
        });
      });
    };
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 1200 })
        : window.setTimeout(start, 200);

    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function")
        window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [pointerHostSelector, visible]);

  // Push changed settings into the live renderer (or remember them until it exists).
  useEffect(() => {
    latest.current = options;
    rendererRef.current?.update(options);
  }, [options]);

  const ready = status === "ready";

  return (
    <div
      data-earth-blaze=""
      className={cn(
        "relative isolate aspect-[16/10] w-full overflow-hidden bg-black",
        className,
      )}
      style={style}
    >
      {/* Only fade the opaque canvas. Fading both layers exposes black midway. */}
      <EarthBlazeFallback mirror={mirror} />
      <canvas
        ref={canvasRef}
        data-status={status}
        role="img"
        aria-label={label}
        aria-describedby={interactive ? instructionsId : undefined}
        // Only a tab stop once there is something to steer.
        tabIndex={visible && interactive && ready ? 0 : -1}
        className={cn(
          "focus-visible:outline-accent absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-500 focus-visible:outline-2 focus-visible:-outline-offset-4",
          ready && "opacity-100",
        )}
        style={{
          touchAction: interactive ? "pan-y" : "auto",
          transform: mirror ? "scaleX(-1)" : undefined,
        }}
      />
      {interactive && (
        <EarthBlazeInstructions id={instructionsId} auroraEnabled={auroraEnabled} />
      )}
      {children && (
        <div className="pointer-events-none absolute inset-0 z-10">{children}</div>
      )}
    </div>
  );
}
