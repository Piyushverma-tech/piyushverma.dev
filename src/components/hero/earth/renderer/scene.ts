import type { Uniforms } from "../types";
import { required, type GlKit } from "./gl-kit";
import { FULLSCREEN_VERTEX } from "./shaders/common";
import { EARTH_FRAGMENT } from "./shaders/earth";
import { NEBULA_FRAGMENT } from "./shaders/nebula";
import { STAR_FRAGMENT, STAR_VERTEX } from "./shaders/stars";
import { buildStarData } from "./stars";

/** Resolution of the baked nebula. It is sampled, never redrawn. */
const NEBULA_WIDTH = 1536;
const NEBULA_HEIGHT = 1024;

const EARTH_UNIFORMS = [
  "resolution",
  "center",
  "radius",
  "angle",
  "reveal",
  "viewAngle",
  "earth",
  "cosmos",
  "clock",
  "charge",
  "pulse",
  "pulseAngle",
  "still",
  "drift",
  "galaxyBrightness",
  "surfaceBrightness",
  "auroraColor",
  "backgroundColor",
  "illumination",
  "auroraPreview",
  "globeFlip",
];
const STAR_UNIFORMS = [
  "resolution",
  "center",
  "radius",
  "angle",
  "clock",
  "charge",
  "pulse",
  "pulseAngle",
  "still",
  "drift",
];

/** GPU resources of one context. Rebuilt from scratch after a context restore. */
export interface Scene {
  earthProgram: WebGLProgram;
  earthPosition: number;
  earthUniforms: Uniforms;
  starProgram: WebGLProgram;
  starPosition: number;
  starTail: number;
  starUniforms: Uniforms;
  quad: WebGLBuffer;
  starBuffer: WebGLBuffer;
  /** Earth surface texture (unit 0). */
  earth: WebGLTexture;
  /** Baked nebula (unit 1). */
  cosmos: WebGLTexture;
}

/** A 1x1 deep-blue pixel, so the planet is a dark disc until the real texture arrives. */
export function resetEarthTexture(
  gl: WebGLRenderingContext,
  kit: GlKit,
  texture: WebGLTexture,
) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGB,
    1,
    1,
    0,
    gl.RGB,
    gl.UNSIGNED_BYTE,
    new Uint8Array([5, 9, 16]),
  );
  kit.setTextureDefaults();
}

/** Bake the nebula once into a texture, so the animation only samples it. */
function bakeNebula(gl: WebGLRenderingContext, kit: GlKit, quad: WebGLBuffer) {
  const nebula = kit.compileProgram(FULLSCREEN_VERTEX, NEBULA_FRAGMENT);
  const cosmos = kit.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, cosmos);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    NEBULA_WIDTH,
    NEBULA_HEIGHT,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  kit.setTextureDefaults();
  const framebuffer = required(gl.createFramebuffer());
  try {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      cosmos,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error("Incomplete framebuffer");
    kit.bindQuad(nebula, gl.getAttribLocation(nebula, "position"), quad);
    gl.viewport(0, 0, NEBULA_WIDTH, NEBULA_HEIGHT);
    gl.uniform2f(
      gl.getUniformLocation(nebula, "resolution"),
      NEBULA_WIDTH,
      NEBULA_HEIGHT,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(framebuffer);
  }
  return cosmos;
}

export function uploadStars(
  gl: WebGLRenderingContext,
  starBuffer: WebGLBuffer,
  count: number,
) {
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, buildStarData(count), gl.STATIC_DRAW);
}

/** Compile both programs, bake the nebula and allocate every buffer and texture. */
export function createScene(
  gl: WebGLRenderingContext,
  kit: GlKit,
  starCount: number,
): Scene {
  const earthProgram = kit.compileProgram(FULLSCREEN_VERTEX, EARTH_FRAGMENT);
  const earthUniforms = kit.uniformLocations(earthProgram, EARTH_UNIFORMS);
  const quad = kit.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  // One oversized triangle covers the viewport.
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );

  const cosmos = bakeNebula(gl, kit, quad);
  const earth = kit.createTexture();
  resetEarthTexture(gl, kit, earth);

  const starProgram = kit.compileProgram(STAR_VERTEX, STAR_FRAGMENT);
  const starBuffer = kit.createBuffer();
  uploadStars(gl, starBuffer, starCount);

  return {
    earthProgram,
    earthPosition: gl.getAttribLocation(earthProgram, "position"),
    earthUniforms,
    starProgram,
    starPosition: gl.getAttribLocation(starProgram, "star"),
    starTail: gl.getAttribLocation(starProgram, "tail"),
    starUniforms: kit.uniformLocations(starProgram, STAR_UNIFORMS),
    quad,
    starBuffer,
    earth,
    cosmos,
  };
}
