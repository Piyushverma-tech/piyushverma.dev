import { clamp } from "../math";
import type { Geometry } from "../types";

/**
 * The light's angle always lives in (-2π, 0]: the visible limb is the upper half of the
 * disc. A very narrow canvas pushes the lower limit past -π, where atan2 wraps to positive
 * and would invert the clamp range.
 */
const unwrap = (angle: number) => (angle > 0 ? angle - Math.PI * 2 : angle);

/**
 * Where the planet sits for a canvas of the given width/height ratio. A huge disc whose
 * limb crosses the frame from the lower left to the upper right, so the horizon reads as a
 * gentle curve. Everything is in canvas-height units, y down.
 */
export function computeGeometry(aspect: number): Geometry {
  const p = [0.15 * aspect, 0.91];
  const q = [0.88 * aspect, 0.015];
  const vx = q[0] - p[0];
  const vy = q[1] - p[1];
  const length = Math.hypot(vx, vy);
  const radius = Math.max(1.4, aspect);
  const offset = Math.sqrt(radius * radius - (length * length) / 4);
  const center: Geometry["center"] = [
    (p[0] + q[0]) / 2 - (vy / length) * offset,
    (p[1] + q[1]) / 2 + (vx / length) * offset,
  ];
  const low = unwrap(Math.atan2(p[1] - center[1], p[0] - center[0]) + 0.035);
  const high = unwrap(Math.atan2(q[1] - center[1], q[0] - center[0]) - 0.035);
  const restingY = 0.4 - center[1];
  const rest = Math.atan2(restingY, -Math.sqrt(radius * radius - restingY * restingY));
  return { center, radius, low, high, rest };
}

/**
 * Keep the light where it was relative to the new resting angle when the canvas is resized,
 * and inside the new limits.
 */
export function carryAngle(
  angle: number,
  previous: Geometry | undefined,
  next: Geometry,
) {
  const shifted = previous ? angle + (next.rest - previous.rest) : next.rest;
  return clamp(shifted, next.low, next.high);
}

/** Backing-store scale: capped for cost, and for the GPU's renderbuffer limit. */
export function pickPixelRatio(
  box: { width: number; height: number },
  deviceRatio: number,
  maxRenderbuffer: number,
) {
  return Math.min(
    deviceRatio || 1,
    2,
    Math.sqrt(3_000_000 / (box.width * box.height)),
    maxRenderbuffer / box.width,
    maxRenderbuffer / box.height,
  );
}
