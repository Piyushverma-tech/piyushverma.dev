import { clamp } from "../math";
import type { Geometry, SceneState } from "../types";

/** Key presses move the light this far along the limb, in radians. */
export const KEY_STEP = 0.022;

export function createState(): SceneState {
  return {
    angle: 0,
    target: 0,
    reveal: 0,
    targetReveal: 0,
    charge: 0,
    holding: false,
    pulse: -1,
    pulseAngle: 0,
    clock: 0,
    drift: [0, 0],
    targetDrift: [0, 0],
    ready: false,
    frame: 0,
    last: 0,
    lost: false,
  };
}

/**
 * Point the light at a spot on the canvas. `u` and `v` are 0–1 across the visible canvas,
 * already un-mirrored into the renderer's own frame by `pointerToScene`.
 */
export function aimLight(
  state: SceneState,
  geometry: Geometry,
  u: number,
  v: number,
  aspect: number,
) {
  const x = u * aspect - geometry.center[0];
  const y = v - geometry.center[1];
  let angle = Math.atan2(y, x);
  if (angle > 0) angle -= Math.PI * 2;
  state.target = clamp(angle, geometry.low, geometry.high);
  const distance = Math.hypot(x, y) - geometry.radius;
  state.targetReveal =
    Math.exp(-Math.pow((angle - geometry.rest) / 0.15, 2)) *
    Math.exp(-Math.pow((distance + 0.015) / 0.12, 2));
  state.targetDrift = [u - 0.5, v - 0.5];
}

/** True while the light, exposure or charge are still settling and a frame is worth drawing. */
export function isAnimating(state: SceneState) {
  return (
    Math.abs(state.target - state.angle) > 0.0001 ||
    Math.abs(state.targetReveal - state.reveal) > 0.001 ||
    state.holding ||
    state.charge >= 0.001 ||
    state.pulse >= 0
  );
}

/** Advance the easing by one frame. `still` (reduced motion) snaps instead of easing. */
export function stepState(state: SceneState, now: number, still: boolean) {
  const dt = Math.min((now - (state.last || now - 16)) / 1000, 0.05);
  state.last = now;
  state.clock += dt;
  const movement = still ? 1 : 1 - Math.exp(-dt / 0.24);
  const exposure = still
    ? 1
    : 1 - Math.exp(-dt / (state.targetReveal > state.reveal ? 0.8 : 0.48));
  state.angle += (state.target - state.angle) * movement;
  state.reveal += (state.targetReveal - state.reveal) * exposure;
  state.charge +=
    ((state.holding ? 1 : 0) - state.charge) *
    (still ? 1 : 1 - Math.exp(-dt / (state.holding ? 0.68 : 0.5)));
  state.drift[0] += (state.targetDrift[0] - state.drift[0]) * movement * 0.5;
  state.drift[1] += (state.targetDrift[1] - state.drift[1]) * movement * 0.5;
  if (state.pulse >= 0) {
    state.pulse += dt;
    if (state.pulse > 5) state.pulse = -1;
  }
}
