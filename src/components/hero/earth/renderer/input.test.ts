import { describe, expect, it } from "vitest";
import { aimLight, createState } from "./animation";
import { computeGeometry } from "./geometry";
import { keyDirection, pointerToScene } from "./input";

const box = { left: 100, top: 50, width: 1000, height: 400 };

describe("pointerToScene", () => {
  it("maps the pointer to 0–1 across the canvas", () => {
    expect(pointerToScene(600, 250, box, false)).toEqual({ u: 0.5, v: 0.5 });
    expect(pointerToScene(100, 50, box, false)).toEqual({ u: 0, v: 0 });
  });

  it("reverses only the horizontal axis when the canvas is mirrored", () => {
    expect(pointerToScene(100, 50, box, true)).toEqual({ u: 1, v: 0 });
    expect(pointerToScene(1100, 450, box, true)).toEqual({ u: 0, v: 1 });
    expect(pointerToScene(300, 250, box, true).v).toBe(0.5);
  });
});

describe("keyDirection", () => {
  it("is the original mapping when not mirrored", () => {
    expect(keyDirection("ArrowRight", false)).toBe(1);
    expect(keyDirection("ArrowLeft", false)).toBe(-1);
  });

  it("swaps left and right but not up and down when mirrored", () => {
    expect(keyDirection("ArrowRight", true)).toBe(-1);
    expect(keyDirection("ArrowLeft", true)).toBe(1);
    expect(keyDirection("ArrowUp", true)).toBe(1);
    expect(keyDirection("ArrowDown", true)).toBe(-1);
  });

  it("ignores other keys", () => {
    expect(keyDirection("a", true)).toBe(0);
    expect(keyDirection("Enter", false)).toBe(0);
  });
});

describe("mirrored aiming", () => {
  it("lights the mirror-image spot: a pointer at x on a mirrored canvas equals the pointer at width-x on a plain one", () => {
    const geometry = computeGeometry(box.width / box.height);
    for (const [x, y] of [
      [300, 150],
      [650, 220],
      [900, 400],
      [120, 90],
    ]) {
      const mirrored = createState();
      const plain = createState();
      const a = pointerToScene(x, y, box, true);
      const b = pointerToScene(box.left * 2 + box.width - x, y, box, false);
      aimLight(mirrored, geometry, a.u, a.v, box.width / box.height);
      aimLight(plain, geometry, b.u, b.v, box.width / box.height);
      expect(mirrored.target).toBeCloseTo(plain.target, 10);
      expect(mirrored.targetReveal).toBeCloseTo(plain.targetReveal, 10);
      expect(mirrored.targetDrift[0]).toBeCloseTo(plain.targetDrift[0], 10);
    }
  });

  it("keeps the target inside the limb limits", () => {
    const geometry = computeGeometry(2.5);
    const state = createState();
    aimLight(state, geometry, 0, 1, 2.5);
    expect(state.target).toBeGreaterThanOrEqual(geometry.low);
    aimLight(state, geometry, 1, 0, 2.5);
    expect(state.target).toBeLessThanOrEqual(geometry.high);
  });
});
