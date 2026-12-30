import { afterEach, expect, it, vi } from "vitest";
import { heroEarth } from "../config";
import { normalizeOptions } from "../options";
import { createRenderer } from "./create-renderer";

vi.mock("./gl-kit", () => ({ createGlKit: () => ({ release() {} }) }));
vi.mock("./scene", () => ({ createScene: () => ({}) }));
vi.mock("./earth-texture", () => ({
  createEarthTextureLoader: () => ({ reupload() {}, load() {}, dispose() {} }),
}));

afterEach(() => vi.unstubAllGlobals());

it("only schedules Earth frames when both the scrolling host and pinned layer are visible", () => {
  const schedule = vi.fn(() => 17);
  const cancel = vi.fn();
  const observe = vi.fn();
  let intersect!: (entries: { isIntersecting: boolean }[]) => void;
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), { setTimeout: vi.fn(), clearTimeout: vi.fn() }),
  );
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("matchMedia", () => new EventTarget());
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal("requestAnimationFrame", schedule);
  vi.stubGlobal("cancelAnimationFrame", cancel);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof intersect) {
        intersect = callback;
      }
      observe = observe;
      disconnect() {}
    },
  );

  const canvas = Object.assign(new EventTarget(), {
    getContext: () => ({ getParameter: () => 4096 }),
    getBoundingClientRect: () => ({ width: 1440, height: 580 }),
    blur: vi.fn(),
  }) as unknown as HTMLCanvasElement;
  const host = Object.assign(new EventTarget(), { style: {} }) as HTMLElement;
  const renderer = createRenderer({
    canvas,
    pointerTarget: host,
    options: normalizeOptions(heroEarth),
    onStatus: vi.fn(),
  });
  expect(observe).toHaveBeenCalledWith(host);
  expect(schedule).toHaveBeenCalledTimes(1);
  renderer.setVisible(false);
  expect(cancel).toHaveBeenCalledWith(17);
  window.dispatchEvent(new Event("resize"));
  intersect([{ isIntersecting: true }]);
  expect(schedule).toHaveBeenCalledTimes(1);
  intersect([{ isIntersecting: false }]);
  renderer.setVisible(true);
  expect(schedule).toHaveBeenCalledTimes(1);
  intersect([{ isIntersecting: true }]);
  expect(schedule).toHaveBeenCalledTimes(2);
  renderer.dispose();
  expect(cancel).toHaveBeenCalledTimes(2);
});
