import type { CSSProperties, ReactNode } from "react";

export type Vec2 = [x: number, y: number];

/** r, g, b in 0–1. `a` is 1 when a tint override is active and 0 to keep the original palette. */
export type Color = [r: number, g: number, b: number, a: number];

export type Uniforms = Record<string, WebGLUniformLocation | null>;

/** Planet geometry in units of the canvas height (x runs 0–aspect, y runs 0–1, y down). */
export interface Geometry {
  center: Vec2;
  radius: number;
  /** Limits of the angle the light can travel to along the limb, in radians. */
  low: number;
  high: number;
  /** Resting angle of the light. */
  rest: number;
}

export interface EarthBlazeProps {
  /** A pinned backdrop can be fully faded while its canvas still intersects. */
  visible?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Overlaid above the canvas. Ignores the pointer unless a child opts in. */
  children?: ReactNode;
  /** Deterministic star field. Clamped to 0–5400. */
  starCount?: number;
  /** Nebula exposure, 0–3. Default 1 preserves the original artwork. */
  galaxyBrightness?: number;
  /** Earth exposure, 0–3. */
  surfaceBrightness?: number;
  /** Optional #RGB or #RRGGBB override. Omit to retain the original aurora palette. */
  auroraColor?: string;
  /** Optional #RGB or #RRGGBB override for the nebula. */
  backgroundColor?: string;
  /** Sun glow, atmospheric rim and Earth illumination, 0–3. Default 1. */
  illumination?: number;
  /** Keep auroral curtains visible while composing a scene. Default false. */
  auroraPreview?: boolean;
  auroraEnabled?: boolean;
  interactive?: boolean;
  /** Host the cloud-free equirectangular texture yourself, or use NASA's default. */
  textureUrl?: string;
  /** Omit to follow the operating system preference. */
  reducedMotion?: boolean;
  /**
   * Flip the scene horizontally: planet on the left, light on the right. Pointer and arrow
   * keys follow the flip, and the globe is kept correctly handed (continents not reversed).
   */
  mirror?: boolean;
  /**
   * CSS selector of an ancestor that receives pointer input instead of the canvas. Use it
   * when page content sits on top of the canvas and would otherwise swallow the pointer.
   */
  pointerHostSelector?: string;
  /** Accessible name of the canvas. */
  label?: string;
}

/** `EarthBlazeProps` after clamping and colour parsing, as the renderer consumes it. */
export interface RendererOptions {
  starCount: number;
  galaxyBrightness: number;
  surfaceBrightness: number;
  illumination: number;
  auroraColor: Color;
  backgroundColor: Color;
  auroraPreview: boolean;
  auroraEnabled: boolean;
  interactive: boolean;
  mirror: boolean;
  textureUrl: string;
  /** `undefined` follows the operating system preference. */
  reducedMotion: boolean | undefined;
}

/** `pending`: nothing drawn yet. `ready`: WebGL is on screen. `fallback`: no WebGL or context lost. */
export type RendererStatus = "pending" | "ready" | "fallback";

export interface RendererHandle {
  setVisible(visible: boolean): void;
  update(next: RendererOptions): void;
  dispose(): void;
}

export interface CreateRendererArgs {
  canvas: HTMLCanvasElement;
  /** Element that receives pointer events. The canvas itself unless content covers it. */
  pointerTarget: HTMLElement;
  options: RendererOptions;
  onStatus: (status: RendererStatus) => void;
}

/** Everything that animates, plus the loop and context flags that gate drawing. */
export interface SceneState {
  angle: number;
  target: number;
  reveal: number;
  targetReveal: number;
  charge: number;
  holding: boolean;
  /** Seconds since a released solar pulse started, or -1 when none is running. */
  pulse: number;
  pulseAngle: number;
  clock: number;
  drift: Vec2;
  targetDrift: Vec2;
  /** GPU resources exist and a frame can be drawn. */
  ready: boolean;
  /** Pending requestAnimationFrame id, 0 when none. */
  frame: number;
  /** Timestamp of the last drawn frame, 0 after a pause. */
  last: number;
  /** The WebGL context is lost. */
  lost: boolean;
}
