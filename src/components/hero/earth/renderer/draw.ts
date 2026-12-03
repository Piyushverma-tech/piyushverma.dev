import type { Geometry, RendererOptions, SceneState, Uniforms } from "../types";
import { STAR_POINTS } from "./stars";
import type { Scene } from "./scene";

interface FrameArgs {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  scene: Scene;
  state: SceneState;
  geometry: Geometry;
  options: RendererOptions;
  still: boolean;
}

/** Uniforms shared by the planet and star programs. */
function setSharedUniforms(
  gl: WebGLRenderingContext,
  u: Uniforms,
  {
    canvas,
    state,
    geometry,
    still,
  }: Pick<FrameArgs, "canvas" | "state" | "geometry" | "still">,
) {
  gl.uniform2f(u.resolution, canvas.width, canvas.height);
  gl.uniform2f(u.center, ...geometry.center);
  gl.uniform1f(u.radius, geometry.radius);
  gl.uniform1f(u.angle, state.angle);
  gl.uniform1f(u.clock, still ? 0 : state.clock);
  gl.uniform1f(u.charge, state.charge);
  gl.uniform1f(u.pulse, still ? -1 : state.pulse);
  gl.uniform1f(u.still, still ? 1 : 0);
  gl.uniform1f(u.pulseAngle, state.pulseAngle);
  gl.uniform2f(u.drift, still ? 0 : state.drift[0], still ? 0 : state.drift[1]);
}

/** Draw one frame: planet, nebula and aurora first, then the stars added on top. */
export function drawFrame(args: FrameArgs) {
  const { gl, canvas, scene, state, geometry, options } = args;
  const u = scene.earthUniforms;

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(scene.starTail);

  gl.useProgram(scene.earthProgram);
  gl.bindBuffer(gl.ARRAY_BUFFER, scene.quad);
  gl.enableVertexAttribArray(scene.earthPosition);
  gl.vertexAttribPointer(scene.earthPosition, 2, gl.FLOAT, false, 0, 0);
  setSharedUniforms(gl, u, args);
  gl.uniform1f(u.reveal, state.reveal);
  gl.uniform1f(u.viewAngle, geometry.rest);
  gl.uniform1f(u.galaxyBrightness, options.galaxyBrightness);
  gl.uniform1f(u.surfaceBrightness, options.surfaceBrightness);
  gl.uniform4f(u.auroraColor, ...options.auroraColor);
  gl.uniform4f(u.backgroundColor, ...options.backgroundColor);
  gl.uniform1f(u.illumination, options.illumination);
  gl.uniform1f(u.auroraPreview, options.auroraPreview && options.auroraEnabled ? 1 : 0);
  gl.uniform1f(u.globeFlip, options.mirror ? 1 : 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, scene.earth);
  gl.uniform1i(u.earth, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, scene.cosmos);
  gl.uniform1i(u.cosmos, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.useProgram(scene.starProgram);
  setSharedUniforms(gl, scene.starUniforms, args);
  gl.bindBuffer(gl.ARRAY_BUFFER, scene.starBuffer);
  gl.enableVertexAttribArray(scene.starPosition);
  gl.enableVertexAttribArray(scene.starTail);
  // x, y, size, identity | tail index: 5 floats = 20 bytes per point.
  gl.vertexAttribPointer(scene.starPosition, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(scene.starTail, 1, gl.FLOAT, false, 20, 16);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.drawArrays(gl.POINTS, 0, options.starCount * STAR_POINTS);
  gl.disable(gl.BLEND);
}
