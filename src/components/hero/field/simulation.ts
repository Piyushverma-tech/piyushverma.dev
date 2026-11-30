import { createNoise3D, type NoiseFunction3D } from "simplex-noise";
import {
  FIELD,
  FIELD_SEED,
  MODES,
  particleCount,
  type LiveMode,
  type ModeConfig,
} from "./config";
import { captureCluster, releaseCluster, stepCluster, type Cluster } from "./cluster";
import { SpatialGrid, nearestNeighbours } from "./grid";
import { generateLayout } from "./layout";
import { createParticles, type Particles } from "./particles";
import { mulberry32, smoothstep } from "./rng";

export type Rect = { x: number; y: number; w: number; h: number };
/** The charge spreading back to every particle after a release. */
export type Surge = { x: number; y: number; t0: number };
export type Pointer = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  strength: number;
  inside: boolean;
};

const FL = FIELD.flow;
const HA = FIELD.halo;
const CL = FIELD.cluster;
const EN = FIELD.energy;
const SU = FIELD.surge;
const PL = FIELD.pulse;

/**
 * The whole behaviour of the field, with no DOM access: fully deterministic, so it can
 * be unit-tested in Node. `engine.ts` drives it from requestAnimationFrame and
 * `render.ts` draws it.
 */
export class FieldSimulation {
  readonly mode: LiveMode;
  readonly cfg: ModeConfig;
  w = 0;
  h = 0;
  time = 0;
  frame = 0;
  /** Particles currently simulated and drawn (shrinks under adaptive quality). */
  n = 0;
  linksEnabled = true;
  p!: Particles;
  grid: SpatialGrid;
  nn = new Int32Array(0);
  nnD = new Float32Array(0);
  pointer: Pointer = { x: 0, y: 0, tx: 0, ty: 0, strength: 0, inside: false };
  surges: Surge[] = [];
  clusters: Cluster[] = [];
  quiet: Rect[] = [];
  /** Simulation time of the last user event (click, release, pointer entering). */
  lastEvent = 0;

  private noise: NoiseFunction3D = createNoise3D(mulberry32(FIELD_SEED ^ 0x9e37));
  private rng = mulberry32(FIELD_SEED + 7);
  // Separate streams, so adding pulses or patterns never changes the other behaviours.
  private pulseRng = mulberry32(FIELD_SEED + 101);
  private clusterRng = mulberry32(FIELD_SEED + 211);

  constructor(mode: LiveMode, w: number, h: number) {
    this.mode = mode;
    this.cfg = MODES[mode];
    this.grid = new SpatialGrid(FIELD.linkDist, 1);
    this.resize(w, h);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    const total = particleCount(this.mode, w, h);
    this.rng = mulberry32(FIELD_SEED + 7);
    this.pulseRng = mulberry32(FIELD_SEED + 101);
    this.p = createParticles(generateLayout(total, FIELD_SEED), total, w, h, this.rng);
    this.n = total;
    this.grid.resize(w, h, total);
    this.nn = new Int32Array(total * this.cfg.linkMax).fill(-1);
    this.nnD = new Float32Array(total * this.cfg.linkMax);
    this.surges.length = 0;
    this.clusters.length = 0;
    this.refreshNeighbours();
  }

  setQuiet(rects: Rect[]) {
    this.quiet = rects;
  }

  setPointer(x: number, y: number) {
    const ptr = this.pointer;
    ptr.tx = x;
    ptr.ty = y;
    if (!ptr.inside) {
      this.lastEvent = this.time;
      if (ptr.strength < 0.01) {
        ptr.x = x;
        ptr.y = y;
      }
    }
    ptr.inside = true;
  }

  leavePointer() {
    this.pointer.inside = false;
  }

  /**
   * A click gathers the nearest idle particles into a connected cluster. The energy then
   * flows in from the web around it and lights it up. With `hold` the cluster stays charged
   * (and keeps being fed) until `endPress`; without it, it releases once it has ignited.
   * Returns null when the click lands in empty space.
   */
  click(x: number, y: number, hold = false): Cluster | null {
    this.lastEvent = this.time;
    let live = 0;
    for (let i = 0; i < this.clusters.length; i++) if (!this.clusters[i].released) live++;
    if (live >= FIELD.maxClusters) {
      const oldest = this.clusters.find((c) => !c.released);
      if (oldest) this.release(oldest);
    }
    const c = captureCluster(
      this.p,
      this.n,
      x,
      y,
      this.w,
      this.h,
      this.time,
      this.cfg.clusterMax,
      hold,
      this.clusterRng,
    );
    if (!c) return null;
    this.clusters.push(c);

    // Free particles in a ring around the cluster flash from the outside in, so the
    // energy visibly arrives from the web, and the bridges pick it up from there.
    const { p, n } = this;
    for (let i = 0; i < n; i++) {
      if (p.state[i] !== 0) continue;
      const d = Math.hypot(p.x[i] - c.cx, p.y[i] - c.cy);
      if (d <= c.outer || d >= c.outer + EN.ring) continue;
      let feeder = false;
      for (let k = c.memberCount; k < c.nodes.length; k++) if (c.nodes[k] === i) feeder = true;
      if (feeder) continue;
      const at = this.time + EN.sweep * (1 - (d - c.outer) / EN.ring);
      if (p.pulseAt[i] > at) p.pulseAt[i] = at;
    }
    return c;
  }

  /** The pointer came up: an already-ignited cluster lets go after its short settle. */
  endPress(c: Cluster | null) {
    if (c) c.holding = false;
  }

  private release(c: Cluster) {
    if (c.released) return;
    releaseCluster(c, this.p, this.rng, this.time, this.w, this.h);
    this.lastEvent = this.time;
    this.surges.push({ x: c.cx, y: c.cy, t0: this.time });
    if (this.surges.length > 3) this.surges.shift();
  }

  /**
   * 1 outside every live cluster, 0 inside its footprint. Ambient links behind a cluster
   * and the cursor halo's pull both fade out with it, so nothing floats under the cluster.
   */
  clusterMask(x: number, y: number): number {
    let m = 1;
    for (let i = 0; i < this.clusters.length; i++) {
      const c = this.clusters[i];
      if (c.released) continue;
      const d = Math.hypot(x - c.cx, y - c.cy);
      const v = smoothstep(c.footprint - 6, c.footprint + CL.exclude.fade, d);
      if (v < m) m = v;
    }
    return m;
  }

  /** A particle flashes; sometimes the pulse hops to a linked neighbour. */
  private firePulse(i: number, t: number) {
    const { p, n, nn } = this;
    const r = this.pulseRng;
    p.pulse[i] = PL.peakMin + (1 - PL.peakMin) * r();
    p.pulseAt[i] = t + PL.gapMin + (PL.gapMax - PL.gapMin) * r();
    if (!this.linksEnabled || r() >= PL.chain) return;
    const k = this.cfg.linkMax;
    const j = nn[i * k + Math.floor(r() * k)];
    if (j < 0 || j >= n || p.pulse[j] > 0.15) return;
    const at = t + PL.chainDelay * (0.7 + 0.6 * r());
    if (p.pulseAt[j] > at) p.pulseAt[j] = at;
  }

  /** Adaptive quality: fewer particles, no ambient links. Never scales back up. */
  degrade() {
    for (const c of this.clusters) releaseCluster(c, this.p, this.rng, this.time, this.w, this.h);
    this.n = Math.max(24, Math.floor(this.n * FIELD.quality.shrink));
    this.linksEnabled = false;
  }

  /** 1 = full brightness, lower close to the headline and CTAs. */
  quietAt(x: number, y: number): number {
    let m = 1;
    for (let i = 0; i < this.quiet.length; i++) {
      const r = this.quiet[i];
      const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
      const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
      const d = Math.sqrt(dx * dx + dy * dy);
      const v =
        FIELD.quietMin + (1 - FIELD.quietMin) * smoothstep(0, FIELD.quietFalloff, d);
      if (v < m) m = v;
    }
    return m;
  }

  /** True while anything beyond idle drift is going on (drives 60fps vs 30fps). */
  isActive() {
    return (
      this.pointer.inside ||
      this.pointer.strength > 0.02 ||
      this.surges.length > 0 ||
      this.clusters.length > 0
    );
  }

  /** The invariant: nothing persists. Used by tests and the dev assertion. */
  isAtRest() {
    if (this.clusters.length || this.surges.length) return false;
    const p = this.p;
    for (let i = 0; i < this.n; i++) {
      if (p.state[i] !== 0 || p.free[i] < 1 || p.boost[i] > 0.02)
        return false;
    }
    return true;
  }

  step(dt: number) {
    const { p, n } = this;
    const t = (this.time += dt);
    this.frame++;
    this.updatePointer(dt);

    // Cluster members follow their own forces and are released on schedule.
    for (let c = 0; c < this.clusters.length; c++) {
      const cl = this.clusters[c];
      if (cl.released) continue;
      const age = t - cl.t0;
      const lit = age - cl.tIgnite;
      // an un-pressed click lets go shortly after ignition; a held press after `maxHold`
      if (cl.ignited && ((!cl.holding && lit >= EN.settle) || lit >= EN.maxHold))
        this.release(cl);
      else stepCluster(cl, p, age, dt);
    }

    const w = this.w;
    const h = this.h;
    const M = FIELD.wrapMargin;
    const ptr = this.pointer;
    const haloOn = this.cfg.halo && ptr.strength > 0.01;
    const R2 = HA.outer * HA.outer;
    const boostK = Math.exp(-dt / FIELD.boostDecay);
    const pulseK = Math.exp(-dt / PL.decay);
    const nS = this.surges.length;
    const nC = this.clusters.length;

    for (let i = 0; i < n; i++) {
      // Pulses run for everyone, captured or not: ambient life, not an "event".
      p.pulse[i] *= pulseK;
      if (t >= p.pulseAt[i]) this.firePulse(i, t);
      // The released charge: a front runs out from the click and every particle it passes
      // pulses, brighter near the cluster than far away. It only lights, it never pushes.
      for (let s = 0; s < nS; s++) {
        const sg = this.surges[s];
        const r1 = SU.speed * (t - sg.t0);
        const d = Math.hypot(p.x[i] - sg.x, p.y[i] - sg.y);
        if (d > r1 - SU.speed * dt && d <= r1) {
          const a = SU.far + (1 - SU.far) * Math.exp(-d / SU.decay);
          if (a > p.pulse[i]) p.pulse[i] = a;
        }
      }
      if (p.state[i] === 1) continue;
      p.boost[i] *= boostK;
      if (p.free[i] < 1) p.free[i] = Math.min(1, p.free[i] + dt / FIELD.freeRamp);

      const x = p.x[i];
      const y = p.y[i];
      const depth = p.depth[i];

      // Ambient drift: each particle relaxes towards the local flow velocity.
      const fx =
        this.noise(x * FL.scale, y * FL.scale, t * FL.timeScale) * FL.speed * depth;
      const fy =
        this.noise(x * FL.scale + 37.1, y * FL.scale + 11.7, t * FL.timeScale + 5.3) *
        FL.speed *
        depth;
      const relax = FL.relax * (0.2 + 0.8 * p.free[i]);
      let ax = (fx - p.vx[i]) * relax;
      let ay = (fy - p.vy[i]) * relax;

      // Cursor halo: attraction from the outer band, soft repulsion in the core, swirl.
      if (haloOn) {
        const dx = ptr.x - x;
        const dy = ptr.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 1) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const s = ptr.strength * (nC ? this.clusterMask(x, y) : 1);
          const outer = 1 - d / HA.outer;
          let f = HA.attract * outer * Math.sqrt(outer) * s;
          if (d < HA.core) {
            const c = 1 - d / HA.core;
            f -= HA.repel * c * c * s;
          }
          const swirl = HA.swirl * outer * smoothstep(0, 30, d) * s * p.orbit[i];
          ax += nx * f - ny * swirl;
          ay += ny * f + nx * swirl;
        }
      }

      // Free particles are kept out of a live cluster's footprint, so none drifts in and
      // ends up under it. Only a gentle outward nudge, and only at the boundary.
      let ex = 0;
      let ey = 0;
      for (let c = 0; c < nC; c++) {
        const cl = this.clusters[c];
        if (cl.released) continue;
        const dx = x - cl.cx;
        const dy = y - cl.cy;
        const fp = cl.footprint;
        if (dx * dx + dy * dy >= fp * fp) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / d;
        const uy = dy / d;
        const vin = p.vx[i] * ux + p.vy[i] * uy;
        if (vin < 0) {
          p.vx[i] -= vin * ux;
          p.vy[i] -= vin * uy;
        }
        const mv = Math.min(fp - d, CL.exclude.push * dt);
        ex += ux * mv;
        ey += uy * mv;
      }

      p.vx[i] += ax * dt;
      p.vy[i] += ay * dt;
      let nx2 = x + p.vx[i] * dt + ex;
      let ny2 = y + p.vy[i] * dt + ey;
      if (nx2 < -M) nx2 += w + 2 * M;
      else if (nx2 > w + M) nx2 -= w + 2 * M;
      if (ny2 < -M) ny2 += h + 2 * M;
      else if (ny2 > h + M) ny2 -= h + 2 * M;
      p.x[i] = nx2;
      p.y[i] = ny2;
      p.rot[i] += p.spin[i] * dt;
    }

    // Drop finished events.
    const surgeEnd = Math.hypot(w, h) + 40;
    for (let r = this.surges.length - 1; r >= 0; r--) {
      if (SU.speed * (t - this.surges[r].t0) > surgeEnd) this.surges.splice(r, 1);
    }
    for (let c = this.clusters.length - 1; c >= 0; c--) {
      const cl = this.clusters[c];
      if (cl.released && t - cl.tRel >= CL.fade) this.clusters.splice(c, 1);
    }

    if (this.linksEnabled && this.frame % this.cfg.linkEvery === 0)
      this.refreshNeighbours();
  }

  private updatePointer(dt: number) {
    const ptr = this.pointer;
    const target = ptr.inside && this.cfg.halo ? 1 : 0;
    const rate = target > ptr.strength ? 1 / HA.rampIn : 1 / HA.rampOut;
    if (ptr.strength < target) ptr.strength = Math.min(target, ptr.strength + rate * dt);
    else ptr.strength = Math.max(target, ptr.strength - rate * dt);
    const k = 1 - Math.exp(-14 * dt);
    ptr.x += (ptr.tx - ptr.x) * k;
    ptr.y += (ptr.ty - ptr.y) * k;
  }

  private refreshNeighbours() {
    const { p, n } = this;
    this.grid.rebuild(p.x, p.y, n);
    nearestNeighbours(
      this.grid,
      p.x,
      p.y,
      n,
      FIELD.linkDist,
      this.cfg.linkMax,
      this.nn,
      this.nnD,
    );
  }
}

/** Convenience for tests: the click timeline in one place. */
export const TIMELINE = {
  sweep: EN.sweep,
  settle: EN.settle,
  maxHold: EN.maxHold,
  fade: CL.fade,
  surgeSpeed: SU.speed,
} as const;
