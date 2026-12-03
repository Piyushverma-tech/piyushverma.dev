import type { Uniforms } from "../types";

/** Small WebGL helpers that remember what they allocated so it can be freed in one call. */
export interface GlKit {
  compileProgram(vertex: string, fragment: string): WebGLProgram;
  createBuffer(): WebGLBuffer;
  createTexture(): WebGLTexture;
  uniformLocations(program: WebGLProgram, names: string[]): Uniforms;
  /** Use `program` with the buffer bound to its 2-component `attribute`. */
  bindQuad(program: WebGLProgram, attribute: number, buffer: WebGLBuffer): void;
  /** Linear filtering, clamped edges: the only mode that works for any texture size in WebGL1. */
  setTextureDefaults(): void;
  /** Delete every tracked resource. */
  release(): void;
  /** Drop the handles without deleting: a lost context has already freed them. */
  forget(): void;
}

function required<T>(resource: T | null): T {
  if (!resource) throw new Error("WebGL allocation failed");
  return resource;
}

export function createGlKit(gl: WebGLRenderingContext): GlKit {
  const resources: Array<() => void> = [];

  function compile(type: number, source: string) {
    const shader = required(gl.createShader(type));
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      throw new Error("Shader compilation failed");
    }
    return shader;
  }

  return {
    compileProgram(vertex, fragment) {
      const shaders: WebGLShader[] = [];
      const program = required(gl.createProgram());
      resources.push(() => gl.deleteProgram(program));
      try {
        shaders.push(compile(gl.VERTEX_SHADER, vertex));
        shaders.push(compile(gl.FRAGMENT_SHADER, fragment));
        for (const shader of shaders) gl.attachShader(program, shader);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw new Error("Shader linking failed");
        return program;
      } finally {
        shaders.forEach((shader) => gl.deleteShader(shader));
      }
    },
    createBuffer() {
      const buffer = required(gl.createBuffer());
      resources.push(() => gl.deleteBuffer(buffer));
      return buffer;
    },
    createTexture() {
      const texture = required(gl.createTexture());
      resources.push(() => gl.deleteTexture(texture));
      return texture;
    },
    uniformLocations(program, names) {
      return Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(program, k)]));
    },
    bindQuad(program, attribute, buffer) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    },
    setTextureDefaults() {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    },
    release() {
      while (resources.length) resources.pop()!();
    },
    forget() {
      resources.length = 0;
    },
  };
}

export { required };
