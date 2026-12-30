import { clamp } from "../math";
import type { Geometry, RendererOptions, SceneState } from "../types";
import { KEY_STEP, aimLight } from "./animation";
import type { Listeners } from "./listeners";

const HANDLED_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  " ",
  "Enter",
  "Escape",
  "Home",
];
/** Pressing these must keep working normally, so they never start a hold. */
const INTERACTIVE = "a, button, input, [data-no-field]";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pointer position as 0–1 across the canvas. When the canvas is mirrored the renderer still
 * works in its own un-mirrored frame, so the horizontal axis is reversed here.
 */
export function pointerToScene(
  clientX: number,
  clientY: number,
  box: Box,
  mirror: boolean,
) {
  const x = (clientX - box.left) / box.width;
  return { u: mirror ? 1 - x : x, v: (clientY - box.top) / box.height };
}

/** +1 moves the light up the limb, -1 down it. Left and right swap when the scene is mirrored. */
export function keyDirection(key: string, mirror: boolean): -1 | 0 | 1 {
  if (key === "ArrowUp") return 1;
  if (key === "ArrowDown") return -1;
  if (key === "ArrowRight") return mirror ? -1 : 1;
  if (key === "ArrowLeft") return mirror ? 1 : -1;
  return 0;
}

interface InputArgs {
  canvas: HTMLCanvasElement;
  /** Receives pointer events: the canvas, or an ancestor when content covers the canvas. */
  target: HTMLElement;
  state: SceneState;
  listeners: Listeners;
  getOptions: () => RendererOptions;
  getGeometry: () => Geometry | undefined;
  isVisible: () => boolean;
  isStill: () => boolean;
  requestFrame: () => void;
}

export interface InputControls {
  /** Send the light back to its resting position and drop any hold. */
  rest(): void;
  /** Re-apply settings that depend on the options (touch scrolling). */
  sync(): void;
  dispose(): void;
}

export function bindInput(args: InputArgs): InputControls {
  const {
    canvas,
    target,
    state,
    listeners,
    getOptions,
    getGeometry,
    isStill,
    requestFrame,
  } = args;
  const savedTouchAction = target.style.touchAction;

  const active = () =>
    args.isVisible() && getOptions().interactive && getGeometry() !== undefined;
  // The pointer currently pressing. While set, a canvas blur is the browser moving focus as
  // part of that same press, not the user leaving, so it must not drop the hold.
  let pressedPointer: number | null = null;

  function aim(event: PointerEvent) {
    const geometry = getGeometry();
    if (!geometry) return;
    const box = canvas.getBoundingClientRect();
    const { u, v } = pointerToScene(
      event.clientX,
      event.clientY,
      box,
      getOptions().mirror,
    );
    aimLight(state, geometry, u, v, box.width / box.height);
    requestFrame();
  }

  /** A held press that has charged long enough releases as a solar pulse (aurora). */
  function release(celebrate = true) {
    if (
      state.holding &&
      state.charge > 0.42 &&
      celebrate &&
      !isStill() &&
      getOptions().auroraEnabled
    ) {
      state.pulse = 0;
      state.pulseAngle = state.angle;
    }
    state.holding = false;
    requestFrame();
  }

  function rest() {
    if (pressedPointer !== null && target.hasPointerCapture(pressedPointer))
      target.releasePointerCapture(pressedPointer);
    pressedPointer = null;
    release(false);
    state.target = getGeometry()?.rest ?? 0;
    state.targetReveal = 0;
    state.targetDrift = [0, 0];
    requestFrame();
  }

  function onPointer(type: string, handler: (event: PointerEvent) => void) {
    listeners.on<PointerEvent>(target, type, (event) => {
      if (active()) handler(event);
    });
  }

  onPointer("pointermove", (e) => {
    if (e.isPrimary) aim(e);
  });
  onPointer("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (
      e.target instanceof Element &&
      e.target !== canvas &&
      e.target.closest(INTERACTIVE)
    )
      return;
    pressedPointer = e.pointerId;
    target.setPointerCapture(e.pointerId);
    // Only when the canvas is the target: otherwise the browser moves focus right back.
    if (target === canvas) canvas.focus({ preventScroll: true });
    state.holding = getOptions().auroraEnabled;
    aim(e);
    state.pulseAngle = state.target;
  });
  onPointer("pointerup", (e) => {
    if (!e.isPrimary) return;
    pressedPointer = null;
    release();
    if (target.hasPointerCapture(e.pointerId)) target.releasePointerCapture(e.pointerId);
    if (e.pointerType !== "mouse") state.targetReveal = 0;
  });
  onPointer("pointercancel", () => {
    pressedPointer = null;
    rest();
  });
  onPointer("lostpointercapture", () => {
    pressedPointer = null;
    release(false);
  });
  onPointer("pointerleave", (e) => {
    if (e.pointerType !== "touch" && !target.hasPointerCapture(e.pointerId)) rest();
  });

  listeners.on<KeyboardEvent>(canvas, "keydown", (e) => {
    const geometry = getGeometry();
    const options = getOptions();
    if (!active() || !geometry || !HANDLED_KEYS.includes(e.key)) return;
    e.preventDefault();
    const direction = keyDirection(e.key, options.mirror);
    if (direction)
      state.target = clamp(
        state.target + direction * KEY_STEP,
        geometry.low,
        geometry.high,
      );
    if (e.key === " ") state.targetReveal = 1;
    if (e.key === "Enter" && options.auroraEnabled) {
      state.holding = true;
      state.pulseAngle = state.angle;
    }
    if (e.key === "Escape" || e.key === "Home") {
      state.pulse = -1;
      rest();
    }
    requestFrame();
  });
  listeners.on<KeyboardEvent>(canvas, "keyup", (e) => {
    if (e.key === "Enter") release();
    if (e.key === " ") {
      state.targetReveal = 0;
      requestFrame();
    }
  });
  listeners.on(canvas, "blur", () => {
    if (pressedPointer === null) rest();
  });
  listeners.on(window, "blur", rest);

  return {
    rest,
    sync() {
      // The canvas sets its own touch-action. An ancestor must let horizontal drags through
      // to us while still scrolling the page vertically.
      if (target !== canvas)
        target.style.touchAction = getOptions().interactive ? "pan-y" : savedTouchAction;
    },
    dispose() {
      if (target !== canvas) target.style.touchAction = savedTouchAction;
    },
  };
}
