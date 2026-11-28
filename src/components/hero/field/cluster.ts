import { FIELD } from "./config";
import { generatePattern, type PatternKind } from "./pattern";
import type { Particles } from "./particles";
import { smoothstep } from "./rng";

const CL = FIELD.cluster;

/** Total lifetime of a cluster including the edge fade-out. */
export const CLUSTER_LIFETIME = CL.converge + CL.hold + CL.fade;
export const RELEASE_AT = CL.converge + CL.hold;

export type Cluster = {
  cx: number;
  cy: number;
  t0: number;
  kind: PatternKind;
  /** member slot = pattern node: members[slot] is the particle sitting on that node */
  members: Int32Array;
  /** node positions relative to the click at t0 (already oriented) */
  lx: Float32Array;
  ly: Float32Array;
  /** radians per second; the whole structure turns slowly about the click point */
  omega: number;
  /** 0..1 per member: better connected nodes run brighter */
  charge: Float32Array;
  /** 0..1 per member: distance from the centre, as a fraction of the structure's reach */
  reach: Float32Array;
  /** edge list as member-slot pairs */
  edges: Int32Array;
  edgeCount: number;
  /** per edge: relative brightness, and how far out (0..1) it sits, for the staggered build */
  weight: Float32Array;
  edgeReach: Float32Array;
  /** travelling bead per edge: start position along the edge (0..1) and direction (+1/-1) */
  phase: Float32Array;
  dir: Int8Array;
  released: boolean;
};

/**
 * The nearest idle particles around the click become a freshly generated structure.
 * Each particle takes the node closest to where it already is (greedy matching), so
 * they travel as little as possible and nothing crosses over on the way in.
 */
export function captureCluster(
  p: Particles,
  n: number,
  cx: number,
  cy: number,
  time: number,
  maxMembers: number,
  spacing: number,
  kind: PatternKind,
  rng: () => number,
): Cluster | null {
  const r2 = CL.captureRadius * CL.captureRadius;
  const cand: { i: number; d: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (p.state[i] !== 0) continue;
    const dx = p.x[i] - cx;
    const dy = p.y[i] - cy;
    const d = dx * dx + dy * dy;
    if (d < r2) cand.push({ i, d });
  }
  if (cand.length < CL.minMembers) return null;
  cand.sort((a, b) => a.d - b.d);
  const want = Math.max(CL.minMembers, Math.round(maxMembers * (0.8 + 0.2 * rng())));
  const pat = generatePattern(
    kind,
    Math.min(want, cand.length),
    spacing * (0.92 + 0.16 * rng()),
    rng,
  );
  // a kind may build slightly fewer nodes than the budget (whole symmetric shells)
  const m = pat.x.length;
  if (m < CL.minMembers) return null;

  // Greedy matching, shortest particle -> node distance first.
  const pairs: { a: number; b: number; d: number }[] = [];
  for (let a = 0; a < m; a++) {
    const i = cand[a].i;
    for (let b = 0; b < m; b++) {
      const dx = cx + pat.x[b] - p.x[i];
      const dy = cy + pat.y[b] - p.y[i];
      pairs.push({ a, b, d: dx * dx + dy * dy });
    }
  }
  pairs.sort((u, v) => u.d - v.d);
  const members = new Int32Array(m).fill(-1);
  const taken = new Uint8Array(m);
  let left = m;
  for (let k = 0; k < pairs.length && left > 0; k++) {
    const { a, b } = pairs[k];
    if (taken[a] || members[b] >= 0) continue;
    taken[a] = 1;
    members[b] = cand[a].i;
    left--;
  }

  const charge = new Float32Array(m);
  let maxDeg = 1;
  for (let a = 0; a < m; a++) maxDeg = Math.max(maxDeg, pat.degree[a]);
  for (let a = 0; a < m; a++) charge[a] = pat.degree[a] / maxDeg;

  const phase = new Float32Array(pat.edgeCount);
  const dir = new Int8Array(pat.edgeCount);
  for (let e = 0; e < pat.edgeCount; e++) {
    phase[e] = rng();
    dir[e] = rng() < 0.5 ? 1 : -1;
  }

  for (let a = 0; a < m; a++) p.state[members[a]] = 1;

  // The structure builds and the charge runs outward from the middle.
  let far = 1;
  for (let a = 0; a < m; a++) far = Math.max(far, Math.hypot(pat.x[a], pat.y[a]));
  const reach = new Float32Array(m);
  for (let a = 0; a < m; a++) {
    reach[a] = Math.hypot(pat.x[a], pat.y[a]) / far;
    p.pulseAt[members[a]] = time + CL.waveStart + CL.waveSpan * reach[a] + rng() * 0.06;
  }
  const edgeReach = new Float32Array(pat.edgeCount);
  for (let e = 0; e < pat.edgeCount; e++)
    edgeReach[e] = (reach[pat.edges[e * 2]] + reach[pat.edges[e * 2 + 1]]) / 2;

  return {
    cx,
    cy,
    t0: time,
    kind,
    members,
    lx: pat.x,
    ly: pat.y,
    omega: (CL.spin.min + CL.spin.span * rng()) * (rng() < 0.5 ? -1 : 1),
    charge,
    reach,
    edges: pat.edges,
    edgeCount: pat.edgeCount,
    weight: pat.weight,
    edgeReach,
    phase,
    dir,
    released: false,
  };
}

/**
 * Each member is driven to its node by a critically damped spring. The nodes themselves
 * turn about the click point, and the spring's damping is measured against the node's own
 * velocity, so members ride the rotation instead of trailing behind it.
 */
export function stepCluster(c: Cluster, p: Particles, age: number, dt: number) {
  const m = c.members.length;
  const th = c.omega * age;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const boostK = 1 - Math.exp(-dt / 0.25);
  const form = smoothstep(0.2, 0.6, age);

  for (let a = 0; a < m; a++) {
    const i = c.members[a];
    const lx = c.lx[a];
    const ly = c.ly[a];
    // the middle starts first and the build sweeps outwards, so it grows rather than pops
    const delay = CL.buildStagger * c.reach[a];
    const ramp = smoothstep(delay, delay + 0.2, age);
    const tx = c.cx + cs * lx - sn * ly;
    const ty = c.cy + sn * lx + cs * ly;
    // node velocity = omega x r
    const nvx = -c.omega * (sn * lx + cs * ly) * ramp;
    const nvy = c.omega * (cs * lx - sn * ly) * ramp;
    const ax = CL.follow * ramp * (tx - p.x[i]) - CL.damping * (p.vx[i] - nvx);
    const ay = CL.follow * ramp * (ty - p.y[i]) - CL.damping * (p.vy[i] - nvy);
    p.vx[i] += ax * dt;
    p.vy[i] += ay * dt;
    p.x[i] += p.vx[i] * dt;
    p.y[i] += p.vy[i] * dt;
    const boostTarget = CL.nodeBoost * (0.55 + 0.45 * c.charge[a]) * form;
    p.boost[i] += (boostTarget - p.boost[i]) * boostK;
    p.rot[i] += p.spin[i] * dt;
  }
}

/** Members go back to drifting: a small outward kick, independent motion ramps back. */
export function releaseCluster(c: Cluster, p: Particles, rng: () => number) {
  if (c.released) return;
  c.released = true;
  for (let a = 0; a < c.members.length; a++) {
    const i = c.members[a];
    p.state[i] = 0;
    p.free[i] = 0;
    const dx = p.x[i] - c.cx;
    const dy = p.y[i] - c.cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    p.vx[i] += (dx / d) * CL.releaseKick + (rng() - 0.5) * 20;
    p.vy[i] += (dy / d) * CL.releaseKick + (rng() - 0.5) * 20;
  }
}

/**
 * Opacity 0..1 of one edge: it draws on from the middle outwards (inner edges first) and
 * fades the other way when the structure dissolves (outer edges first).
 */
export function clusterEdgeAlpha(age: number, reach: number): number {
  const on = CL.edgeIn + CL.edgeStagger * reach;
  const off = RELEASE_AT + CL.fadeStagger * (1 - reach);
  return (
    smoothstep(on, on + 0.3, age) *
    (1 - smoothstep(off, Math.min(CLUSTER_LIFETIME, off + 0.25), age))
  );
}
