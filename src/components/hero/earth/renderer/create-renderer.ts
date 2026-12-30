import type {
  CreateRendererArgs,
  Geometry,
  RendererHandle,
  RendererOptions,
} from "../types";
import { createState, isAnimating, stepState } from "./animation";
import { drawFrame } from "./draw";
import { createEarthTextureLoader } from "./earth-texture";
import { carryAngle, computeGeometry, pickPixelRatio } from "./geometry";
import { createGlKit } from "./gl-kit";
import { bindInput } from "./input";
import { createListeners } from "./listeners";
import { createScene, uploadStars, type Scene } from "./scene";

/** Show the scene even if the Earth map is slow, rather than hold the fallback forever. */
const TEXTURE_WAIT_MS = 2500;

const NO_RENDERER: RendererHandle = { update() {}, setVisible() {}, dispose() {} };

/**
 * Owns the WebGL context and the render loop: pauses offscreen and in background tabs,
 * survives context loss, and draws a single still frame under reduced motion.
 */
export function createRenderer({
  canvas,
  pointerTarget,
  options: initial,
  onStatus,
}: CreateRendererArgs): RendererHandle {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) {
    onStatus("fallback");
    return NO_RENDERER;
  }

  const kit = createGlKit(gl);
  const listeners = createListeners();
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const state = createState();
  let options: RendererOptions = initial;
  let scene: Scene | undefined;
  let geometry: Geometry | undefined;
  let visible = true;
  let intersecting = true;
  let enabled = true;
  let disposed = false;
  let drawn = false;
  let textureSettled = false;
  let announced = false;

  const still = () => options.reducedMotion ?? media.matches;

  /** Tell the page the canvas is worth showing, once a frame is drawn and the map has landed. */
  function announce() {
    if (announced || disposed || state.lost || !drawn || !textureSettled) return;
    announced = true;
    onStatus("ready");
  }

  function drop(status: "fallback") {
    announced = false;
    drawn = false;
    if (!disposed) onStatus(status);
  }

  function stop() {
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.last = 0;
  }

  function requestFrame() {
    if (
      !state.frame &&
      !disposed &&
      visible &&
      !document.hidden &&
      !state.lost &&
      state.ready &&
      geometry
    ) {
      state.frame = requestAnimationFrame(draw);
    }
  }

  const texture = createEarthTextureLoader({
    gl,
    kit,
    canvas,
    getTexture: () => (state.ready && !state.lost ? scene?.earth : undefined),
    onUploaded: requestFrame,
    onSettled() {
      textureSettled = true;
      announce();
    },
  });
  const settleTimer = window.setTimeout(() => {
    textureSettled = true;
    announce();
  }, TEXTURE_WAIT_MS);

  const input = bindInput({
    canvas,
    target: pointerTarget,
    state,
    listeners,
    getOptions: () => options,
    getGeometry: () => geometry,
    isVisible: () => visible,
    isStill: still,
    requestFrame,
  });

  function setup() {
    kit.release();
    state.ready = false;
    scene = createScene(gl!, kit, options.starCount);
    state.ready = true;
    texture.reupload();
  }

  function resize() {
    if (state.lost || disposed) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) {
      stop();
      return;
    }
    const ratio = pickPixelRatio(
      box,
      devicePixelRatio,
      gl!.getParameter(gl!.MAX_RENDERBUFFER_SIZE) as number,
    );
    canvas.width = Math.max(1, Math.round(box.width * ratio));
    canvas.height = Math.max(1, Math.round(box.height * ratio));
    const next = computeGeometry(box.width / box.height);
    state.angle = carryAngle(state.angle, geometry, next);
    state.target = carryAngle(state.target, geometry, next);
    geometry = next;
    requestFrame();
  }

  function draw(now: number) {
    state.frame = 0;
    if (disposed || state.lost || !visible || document.hidden || !geometry || !scene)
      return;
    const isStill = still();
    // Idle: nothing is moving, so draw at roughly half rate to save power.
    if (!isAnimating(state) && state.last && now - state.last < 32 && !isStill) {
      requestFrame();
      return;
    }
    stepState(state, now, isStill);
    drawFrame({ gl: gl!, canvas, scene, state, geometry, options, still: isStill });
    drawn = true;
    announce();
    if (!isStill) requestFrame();
  }

  function fail() {
    state.ready = false;
    stop();
    kit.release();
    scene = undefined;
    drop("fallback");
  }

  listeners.on(media, "change", () => {
    state.pulse = -1;
    state.last = 0;
    requestFrame();
  });
  listeners.on(document, "visibilitychange", () => {
    if (document.hidden) {
      state.holding = false;
      stop();
    } else requestFrame();
  });
  listeners.on(canvas, "webglcontextlost", (event: Event) => {
    event.preventDefault();
    state.lost = true;
    state.ready = false;
    state.holding = false;
    state.charge = 0;
    state.pulse = -1;
    stop();
    // Context loss has already released these GPU handles.
    kit.forget();
    drop("fallback");
  });
  listeners.on(canvas, "webglcontextrestored", () => {
    state.lost = false;
    try {
      setup();
      resize();
    } catch {
      fail();
    }
  });
  listeners.on(window, "resize", resize);

  const resizeObserver = new ResizeObserver(resize);
  function syncVisibility() {
    const next = intersecting && enabled;
    if (next === visible) return;
    visible = next;
    if (visible) return requestFrame();
    stop();
    input.rest();
    state.charge = 0;
    state.pulse = -1;
    canvas.blur();
  }
  const intersection = new IntersectionObserver((entries) => {
    intersecting = entries.at(-1)?.isIntersecting ?? false;
    syncVisibility();
  });
  resizeObserver.observe(canvas);
  intersection.observe(pointerTarget);

  try {
    setup();
    resize();
    texture.load(options.textureUrl);
    input.sync();
  } catch {
    fail();
  }

  return {
    setVisible(value) {
      enabled = value;
      syncVisibility();
    },
    update(next) {
      const previous = options;
      options = next;
      if (!options.interactive || !options.auroraEnabled) {
        state.holding = false;
        state.charge = 0;
        state.pulse = -1;
      }
      if (!options.interactive) input.rest();
      if (previous.reducedMotion !== options.reducedMotion) state.pulse = -1;
      if (
        previous.starCount !== options.starCount &&
        scene &&
        state.ready &&
        !state.lost
      ) {
        uploadStars(gl, scene.starBuffer, options.starCount);
      }
      if (previous.textureUrl !== options.textureUrl) texture.load(options.textureUrl);
      input.sync();
      state.last = 0;
      requestFrame();
    },
    dispose() {
      disposed = true;
      stop();
      window.clearTimeout(settleTimer);
      resizeObserver.disconnect();
      intersection.disconnect();
      listeners.clear();
      input.dispose();
      texture.dispose();
      kit.release();
    },
  };
}
