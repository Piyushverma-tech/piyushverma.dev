import type { GlKit } from "./gl-kit";
import { required } from "./gl-kit";
import { resetEarthTexture } from "./scene";

/** Textures above this are downscaled first: plenty for a hero, and safe on phones. */
const MAX_TEXTURE_EDGE = 4096;

export interface EarthTextureLoader {
  load(url: string): void;
  /** Upload the already-downloaded image again (after a context restore). */
  reupload(): void;
  dispose(): void;
}

interface Args {
  gl: WebGLRenderingContext;
  kit: GlKit;
  canvas: HTMLCanvasElement;
  /** Current surface texture, or undefined while there is no live context. */
  getTexture: () => WebGLTexture | undefined;
  /** A new image is on the GPU: redraw. */
  onUploaded: () => void;
  /** The texture finished loading, or failed for good. */
  onSettled: () => void;
}

/** Downloads the Earth map and puts it on the GPU. Progress shows in `data-texture`. */
export function createEarthTextureLoader({
  gl,
  kit,
  canvas,
  getTexture,
  onUploaded,
  onSettled,
}: Args): EarthTextureLoader {
  let image: HTMLImageElement | null = null;

  function clear() {
    if (image) {
      image.onload = null;
      image.onerror = null;
    }
    image = null;
  }

  function upload(earthImage: HTMLImageElement) {
    const texture = getTexture();
    if (!texture) return;
    try {
      let source: TexImageSource = earthImage;
      const limit = Math.min(
        gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
        MAX_TEXTURE_EDGE,
      );
      if (Math.max(earthImage.width, earthImage.height) > limit) {
        const small = document.createElement("canvas");
        const ratio = limit / Math.max(earthImage.width, earthImage.height);
        small.width = Math.max(1, Math.round(earthImage.width * ratio));
        small.height = Math.max(1, Math.round(earthImage.height * ratio));
        required(small.getContext("2d")).drawImage(
          earthImage,
          0,
          0,
          small.width,
          small.height,
        );
        source = small;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      canvas.dataset.texture = "ready";
    } catch {
      resetEarthTexture(gl, kit, texture);
      canvas.dataset.texture = "unavailable";
    }
    onUploaded();
  }

  return {
    load(url) {
      clear();
      const texture = getTexture();
      if (texture) resetEarthTexture(gl, kit, texture);
      canvas.dataset.texture = "loading";
      if (!url) {
        canvas.dataset.texture = "unavailable";
        onSettled();
        return;
      }
      const pending = new Image();
      image = pending;
      pending.crossOrigin = "anonymous";
      pending.onload = () => {
        if (image !== pending) return;
        upload(pending);
        onSettled();
      };
      pending.onerror = () => {
        if (image !== pending) return;
        canvas.dataset.texture = "unavailable";
        onSettled();
      };
      pending.src = url;
    },
    reupload() {
      if (image?.complete && image.naturalWidth) upload(image);
    },
    dispose: clear,
  };
}
