import { FIELD } from "./config";
import type { Particles } from "./particles";
import { smoothstep } from "./rng";

const CL = FIELD.cluster;
const EN = FIELD.energy;
const SU = FIELD.surge;
const TAU = Math.PI * 2;

/**
 * A click's cluster is physics plus a computed graph, never a drawn shape.
 *
 *   members  the nearest idle particles; pulled towards the click by a radial map (dense in
 *            the middle, barely moved at the rim), never closer than `minGap` to each other
 *   feeders  free particles just outside the cluster; each is bridged to an outer member so
 *            the cluster hangs off the surrounding web instead of floating in a gap
 *   links    a tree to the middle (always connected) plus nearest-neighbour mesh, plus bridges
 *   energy   flashes free particles from the outside in, runs along the links to every node
 *            (arrival time = shortest path from the feeders), ignites the whole cluster when
 *            the last node is lit, and is fed again every `beat` while the press is held
 */
export type Cluster = {
  cx: number;
  cy: number;
  t0: number;
  /** particle index per node: members first (nearest the click first), then feeders */
  nodes: Int32Array;
  /** view of the first `memberCount` nodes */
  members: Int32Array;
  memberCount: number;
  /** member target positions relative to the click (relaxed to respect `minGap`) */
  lx: Float32Array;
  ly: Float32Array;
  /** 1 for the middle of the cluster, which runs brighter */
  core: Uint8Array;
  /** capture radius actually used: the farthest member started this far out */
  outer: number;
  /** seconds after the click at which the energy reaches each node */
  arrive: Float32Array;
  armed: Uint8Array;
  beat: Int16Array;
  /** link list as node pairs, oriented from the end the energy reaches first */
  edges: Int32Array;
  edgeCount: number;
  weight: Float32Array;
  /** arrival time at the first end, and the link's distance from the middle (0..1 and px) */
  edgeT0: Float32Array;
  edgeReach: Float32Array;
  edgeDist: Float32Array;
  /** travelling bead per link: start position along it (0..1) */
  phase: Float32Array;
  /** every node is lit at this age */
  tIgnite: number;
  ignited: boolean;
  /** radius free particles are kept out of; follows the members as they pull in */
  footprint: number;
  /** the pointer is still down: the cluster stays charged and keeps being fed */
  holding: boolean;
  released: boolean;
  /** simulation time of the release */
  tRel: number;
};

type Cand = { i: number; d: number };

/**
 * Gentle repulsion between near neighbours (inside the disc), so spacing evens out beyond
 * what the random draw gave. The hard `minGap` pass comes after.
 */
function spreadTargets(
  lx: Float32Array,
  ly: Float32Array,
  m: number,
  reach: number,
  radius: number,
) {
  for (let it = 0; it < 40; it++) {
    for (let a = 0; a < m; a++) {
      for (let b = a + 1; b < m; b++) {
        let dx = lx[b] - lx[a];
        let dy = ly[b] - ly[a];
        const d2 = dx * dx + dy * dy;
        if (d2 >= reach * reach) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-3) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = ((reach - d) * 0.5 * 0.2) / d;
        lx[a] -= dx * push;
        ly[a] -= dy * push;
        lx[b] += dx * push;
        ly[b] += dy * push;
      }
    }
    for (let a = 0; a < m; a++) {
      const r = Math.hypot(lx[a], ly[a]);
      if (r > radius) {
        lx[a] *= radius / r;
        ly[a] *= radius / r;
      }
    }
  }
}

/** Pairwise relaxation on the targets, once, so links match the layout the members settle in. */
function relaxTargets(lx: Float32Array, ly: Float32Array, m: number, gap: number) {
  const g2 = gap * gap;
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let a = 0; a < m; a++) {
      for (let b = a + 1; b < m; b++) {
        let dx = lx[b] - lx[a];
        let dy = ly[b] - ly[a];
        const d2 = dx * dx + dy * dy;
        if (d2 >= g2) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-3) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = ((gap - d) * 0.5) / d;
        lx[a] -= dx * push;
        ly[a] -= dy * push;
        lx[b] += dx * push;
        ly[b] += dy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
}

/**
 * `count` points in the unit disc with even spacing and no pattern (Mitchell's best
 * candidate: each point is the one of a few random candidates farthest from all so far).
 */
function blueNoiseDisc(count: number, rng: () => number, xs: Float32Array, ys: Float32Array) {
  const TRIES = 14;
  for (let i = 0; i < count; i++) {
    let bx = 0;
    let by = 0;
    let best = -1;
    for (let t = 0; t < TRIES; t++) {
      const r = Math.sqrt(rng());
      const a = rng() * TAU;
      const x = r * Math.cos(a);
      const y = r * Math.sin(a);
      let d = Infinity;
      for (let j = 0; j < i; j++) d = Math.min(d, (x - xs[j]) ** 2 + (y - ys[j]) ** 2);
      if (i === 0 || d > best) {
        best = d;
        bx = x;
        by = y;
      }
    }
    xs[i] = bx;
    ys[i] = by;
  }
}

/** Minimum-total-cost assignment of n rows to n columns (Hungarian algorithm, O(n^3)). */
function assignMinCost(cost: Float64Array, n: number): Int32Array {
  const u = new Float64Array(n + 1);
  const v = new Float64Array(n + 1);
  const way = new Int32Array(n + 1);
  const match = new Int32Array(n + 1); // column -> row (1-based, 0 = free)
  for (let i = 1; i <= n; i++) {
    match[0] = i;
    let j0 = 0;
    const minv = new Float64Array(n + 1).fill(Infinity);
    const used = new Uint8Array(n + 1);
    do {
      used[j0] = 1;
      const i0 = match[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[(i0 - 1) * n + (j - 1)] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[match[j]] += delta;
          v[j] -= delta;
        } else minv[j] -= delta;
      }
      j0 = j1;
    } while (match[j0] !== 0);
    do {
      const j1 = way[j0];
      match[j0] = match[j1];
      j0 = j1;
    } while (j0);
  }
  const rowToCol = new Int32Array(n);
  for (let j = 1; j <= n; j++) rowToCol[match[j] - 1] = j - 1;
  return rowToCol;
}

/**
 * The nearest idle particles around the click become the cluster. Returns null when the
 * click lands in empty space (nothing is captured, nothing is drawn).
 */
export function captureCluster(
  p: Particles,
  n: number,
  clickX: number,
  clickY: number,
  w: number,
  h: number,
  time: number,
  maxMembers: number,
  hold: boolean,
  rng: () => number,
): Cluster | null {
  // Keep the whole disc inside the field: centre pulled in from the edges, radius capped by
  // the nearest edge. Only when that leaves too few particles (a tiny field) is the radius
  // opened up again, accepting a lopsided cluster over none.
  const pad = Math.min(CL.edgePad, w / 2, h / 2);
  const cx = Math.min(w - pad, Math.max(pad, clickX));
  const cy = Math.min(h - pad, Math.max(pad, clickY));
  const fit = Math.min(cx, w - cx, cy, h - cy) + 12;
  let cand: Cand[] = [];
  for (const reach of [Math.min(CL.reach, fit), CL.reach]) {
    const r2 = reach * reach;
    cand = [];
    for (let i = 0; i < n; i++) {
      if (p.state[i] !== 0) continue;
      const dx = p.x[i] - cx;
      const dy = p.y[i] - cy;
      const d = dx * dx + dy * dy;
      if (d < r2) cand.push({ i, d });
    }
    if (cand.length >= CL.minMembers) break;
  }
  if (cand.length < CL.minMembers) return null;
  cand.sort((a, b) => a.d - b.d);
  const m = Math.min(
    cand.length,
    Math.max(CL.minMembers, Math.round(maxMembers * (0.85 + 0.15 * rng()))),
  );
  const outer = Math.max(1, Math.sqrt(cand[m - 1].d));

  // Targets: an even blue-noise disc, denser in the middle, NOT the members' own directions.
  // Keeping each member's direction would hand the cluster whatever the field looks like at
  // that spot (holes, clumps, a hollow middle once earlier clicks have bunched particles up).
  // Members are then matched to slots by least total travel and ordered from the middle out.
  const ux0 = new Float32Array(m);
  const uy0 = new Float32Array(m);
  blueNoiseDisc(m, rng, ux0, uy0);
  const radius = Math.min(CL.maxRadius, Math.max(Math.sqrt(m) * CL.nodeSpace, outer * CL.radiusShare));
  const tx = new Float32Array(m);
  const ty = new Float32Array(m);
  for (let j = 0; j < m; j++) {
    const rho = Math.hypot(ux0[j], uy0[j]);
    const a = Math.atan2(uy0[j], ux0[j]);
    const r = radius * Math.pow(rho, 2 * CL.density);
    tx[j] = Math.cos(a) * r;
    ty[j] = Math.sin(a) * r;
  }
  spreadTargets(tx, ty, m, CL.spread, radius);
  const cost = new Float64Array(m * m);
  for (let k = 0; k < m; k++) {
    const i = cand[k].i;
    for (let j = 0; j < m; j++)
      cost[k * m + j] = (p.x[i] - cx - tx[j]) ** 2 + (p.y[i] - cy - ty[j]) ** 2;
  }
  const slot = assignMinCost(cost, m);
  const order = Array.from({ length: m }, (_, k) => k).sort(
    (a, b) => Math.hypot(tx[slot[a]], ty[slot[a]]) - Math.hypot(tx[slot[b]], ty[slot[b]]),
  );
  const lx = new Float32Array(m);
  const ly = new Float32Array(m);
  const sorted: Cand[] = [];
  for (let k = 0; k < m; k++) {
    sorted.push(cand[order[k]]);
    lx[k] = tx[slot[order[k]]];
    ly[k] = ty[slot[order[k]]];
  }
  for (let k = 0; k < m; k++) cand[k] = sorted[k];
  relaxTargets(lx, ly, m, CL.minGap);

  // Mark the members first: feeders must come from the particles that were NOT captured.
  for (let k = 0; k < m; k++) p.state[cand[k].i] = 1;

  // --- links: tree to the middle (always connected), then nearest-neighbour mesh ---
  const adj = new Uint8Array(m * m);
  const eA: number[] = [];
  const eB: number[] = [];
  const eW: number[] = [];
  const add = (a: number, b: number, w: number) => {
    if (a === b || adj[a * m + b]) return;
    adj[a * m + b] = 1;
    adj[b * m + a] = 1;
    eA.push(a);
    eB.push(b);
    eW.push(w);
  };
  const dist2 = (a: number, b: number) =>
    (lx[a] - lx[b]) * (lx[a] - lx[b]) + (ly[a] - ly[b]) * (ly[a] - ly[b]);
  for (let k = 1; k < m; k++) {
    let best = 0;
    let bd = Infinity;
    for (let j = 0; j < k; j++) {
      const d = dist2(k, j);
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    add(best, k, 1);
  }
  const mesh2 = CL.meshMax * CL.meshMax;
  for (let k = 0; k < m; k++) {
    for (let t = 0; t < CL.meshPerNode; t++) {
      let best = -1;
      let bd = mesh2;
      for (let j = 0; j < m; j++) {
        if (j === k || adj[k * m + j]) continue;
        const d = dist2(k, j);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      if (best >= 0) add(k, best, 0.55);
    }
  }

  // --- bridges: outer members reach out to free particles beyond the rim ---
  const feeders: number[] = [];
  const bridged: number[] = []; // member slots that already have a bridge
  const taken = new Set<number>();
  const bridge2 = CL.bridgeMax * CL.bridgeMax;
  const spread2 = 46 * 46; // two bridges never start next to each other
  for (let k = m - 1; k >= Math.floor(m * 0.45) && feeders.length < CL.feeders; k--) {
    if (bridged.some((b) => dist2(k, b) < spread2)) continue;
    const tx = cx + lx[k];
    const ty = cy + ly[k];
    const out2 = lx[k] * lx[k] + ly[k] * ly[k];
    let best = -1;
    let bd = bridge2;
    for (let j = 0; j < n; j++) {
      if (p.state[j] !== 0 || taken.has(j)) continue;
      if (
        p.x[j] < CL.feederEdge ||
        p.x[j] > w - CL.feederEdge ||
        p.y[j] < CL.feederEdge ||
        p.y[j] > h - CL.feederEdge
      )
        continue;
      const dx = p.x[j] - tx;
      const dy = p.y[j] - ty;
      const d = dx * dx + dy * dy;
      if (d >= bd) continue;
      // only particles further out than the node, so a bridge never cuts back through the cluster
      if ((p.x[j] - cx) * lx[k] + (p.y[j] - cy) * ly[k] < out2) continue;
      bd = d;
      best = j;
    }
    if (best < 0) continue;
    taken.add(best);
    feeders.push(best);
    bridged.push(k);
    eA.push(k);
    eB.push(m + feeders.length - 1);
    eW.push(0.85);
  }

  const nn = m + feeders.length;
  const nodes = new Int32Array(nn);
  for (let k = 0; k < m; k++) nodes[k] = cand[k].i;
  for (let f = 0; f < feeders.length; f++) nodes[m + f] = feeders[f];

  // --- energy: arrival time of every node = shortest path from the sources ---
  const nodeX = (k: number) => (k < m ? cx + lx[k] : p.x[nodes[k]]);
  const nodeY = (k: number) => (k < m ? cy + ly[k] : p.y[nodes[k]]);
  const INF = 1e9;
  const arrive = new Float32Array(nn).fill(INF);
  if (feeders.length) {
    for (let f = 0; f < feeders.length; f++) {
      const j = feeders[f];
      const d = Math.hypot(p.x[j] - cx, p.y[j] - cy);
      const u = Math.min(1, Math.max(0, (d - outer) / EN.ring));
      arrive[m + f] = EN.sweep * (1 - u) + 0.04;
    }
  } else {
    // nothing free around (a tiny field): the outermost members are the sources
    for (let k = Math.max(0, m - 4); k < m; k++) arrive[k] = EN.sweep * 0.6;
  }
  const E = eA.length;
  const done = new Uint8Array(nn);
  for (let round = 0; round < nn; round++) {
    let u = -1;
    let best = INF;
    for (let k = 0; k < nn; k++) {
      if (!done[k] && arrive[k] < best) {
        best = arrive[k];
        u = k;
      }
    }
    if (u < 0) break;
    done[u] = 1;
    for (let e = 0; e < E; e++) {
      const v = eA[e] === u ? eB[e] : eB[e] === u ? eA[e] : -1;
      if (v < 0 || done[v]) continue;
      const len = Math.hypot(nodeX(u) - nodeX(v), nodeY(u) - nodeY(v));
      const t = arrive[u] + len / EN.speed + EN.hop;
      if (t < arrive[v]) arrive[v] = t;
    }
  }
  let tIgnite = 0;
  for (let k = 0; k < m; k++) tIgnite = Math.max(tIgnite, arrive[k] < INF ? arrive[k] : 0);
  tIgnite += 0.05;

  // Orient every link from the end the energy reaches first, so comets and beads run inwards.
  const edges = new Int32Array(E * 2);
  const weight = new Float32Array(E);
  const edgeT0 = new Float32Array(E);
  const edgeReach = new Float32Array(E);
  const edgeDist = new Float32Array(E);
  const phase = new Float32Array(E);
  let far = 1;
  for (let k = 0; k < m; k++) far = Math.max(far, Math.hypot(lx[k], ly[k]));
  for (let e = 0; e < E; e++) {
    let a = eA[e];
    let b = eB[e];
    if (arrive[a] > arrive[b]) [a, b] = [b, a];
    edges[e * 2] = a;
    edges[e * 2 + 1] = b;
    weight[e] = eW[e];
    edgeT0[e] = arrive[a] < INF ? arrive[a] : 0;
    const mx = (nodeX(a) + nodeX(b)) / 2 - cx;
    const my = (nodeY(a) + nodeY(b)) / 2 - cy;
    edgeDist[e] = Math.hypot(mx, my);
    edgeReach[e] = Math.min(1, edgeDist[e] / far);
    phase[e] = rng();
  }

  // Ambient pulses stay out of the story until the energy has been through.
  for (let k = 0; k < nn; k++) {
    const i = nodes[k];
    p.pulseAt[i] = Math.max(p.pulseAt[i], time + (k < m ? tIgnite : arrive[k]) + 1.5);
  }

  const core = new Uint8Array(m);
  const coreCount = Math.max(3, Math.round(m * CL.coreShare));
  for (let k = 0; k < Math.min(m, coreCount); k++) core[k] = 1;

  return {
    cx,
    cy,
    t0: time,
    nodes,
    members: nodes.subarray(0, m),
    memberCount: m,
    lx,
    ly,
    core,
    outer,
    arrive,
    armed: new Uint8Array(nn),
    beat: new Int16Array(nn),
    edges,
    edgeCount: E,
    weight,
    edgeT0,
    edgeReach,
    edgeDist,
    phase,
    tIgnite,
    ignited: false,
    footprint: outer + CL.exclude.margin,
    holding: hold,
    released: false,
    tRel: 0,
  };
}

/** Members never sit closer than `minGap`: two passes of pairwise position correction. */
function separate(c: Cluster, p: Particles) {
  const g = CL.minGap;
  const g2 = g * g;
  const m = c.memberCount;
  const ms = c.members;
  for (let pass = 0; pass < 2; pass++) {
    for (let a = 0; a < m; a++) {
      const ia = ms[a];
      for (let b = a + 1; b < m; b++) {
        const ib = ms[b];
        let dx = p.x[ib] - p.x[ia];
        let dy = p.y[ib] - p.y[ia];
        const d2 = dx * dx + dy * dy;
        if (d2 >= g2) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-3) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = ((g - d) * 0.5 * 0.75) / d;
        p.x[ia] -= dx * push;
        p.y[ia] -= dy * push;
        p.x[ib] += dx * push;
        p.y[ib] += dy * push;
      }
    }
  }
}

/**
 * Each member is driven to its target by a critically damped spring (so it glides in
 * without overshoot), then positions are corrected so nothing overlaps. Nodes light up
 * the moment the energy reaches them; when the last one is lit the whole cluster ignites.
 */
export function stepCluster(c: Cluster, p: Particles, age: number, dt: number) {
  const m = c.memberCount;
  const nn = c.nodes.length;
  const form = smoothstep(0, CL.rampIn, age);
  const boostK = 1 - Math.exp(-dt / CL.boostIn);

  for (let a = 0; a < m; a++) {
    const i = c.members[a];
    const ax = CL.follow * form * (c.cx + c.lx[a] - p.x[i]) - CL.damping * p.vx[i];
    const ay = CL.follow * form * (c.cy + c.ly[a] - p.y[i]) - CL.damping * p.vy[i];
    p.vx[i] += ax * dt;
    p.vy[i] += ay * dt;
    p.x[i] += p.vx[i] * dt;
    p.y[i] += p.vy[i] * dt;
    p.rot[i] += p.spin[i] * dt;
  }
  separate(c, p);

  // the footprint follows the members in, so the gap between cluster and web stays small
  let reach = 0;
  for (let a = 0; a < m; a++) {
    const i = c.members[a];
    reach = Math.max(reach, Math.hypot(p.x[i] - c.cx, p.y[i] - c.cy));
  }
  c.footprint = reach + CL.minGap * 0.5 + CL.exclude.margin;

  // energy arriving at a node: a full pulse, and from then on it stays lit
  for (let k = 0; k < nn; k++) {
    const i = c.nodes[k];
    if (!c.armed[k] && age >= c.arrive[k]) {
      c.armed[k] = 1;
      p.pulse[i] = 1;
    } else if (c.armed[k] && c.holding && c.ignited) {
      // while the press is held the cluster keeps being fed: outer nodes first, then inwards
      const n = Math.floor((age - c.arrive[k]) / EN.beat);
      if (n > c.beat[k]) {
        c.beat[k] = n;
        p.pulse[i] = Math.max(p.pulse[i], EN.beatAmp);
      }
    }
  }
  if (!c.ignited && age >= c.tIgnite) {
    c.ignited = true;
    for (let a = 0; a < m; a++) p.pulse[c.members[a]] = 1;
  }
  for (let a = 0; a < m; a++) {
    const i = c.members[a];
    const lit = c.armed[a] ? CL.nodeBoost * (c.core[a] ? CL.coreBoost : 1) : 0;
    p.boost[i] += (lit - p.boost[i]) * boostK;
  }
}

/** Members go back to drifting with a kick outwards and a full pulse: the charge is let go. */
export function releaseCluster(
  c: Cluster,
  p: Particles,
  rng: () => number,
  time: number,
  w: number,
  h: number,
) {
  if (c.released) return;
  c.released = true;
  c.tRel = time;
  for (let a = 0; a < c.memberCount; a++) {
    const i = c.members[a];
    p.state[i] = 0;
    p.free[i] = 0;
    p.pulse[i] = 1;
    const dx = p.x[i] - c.cx;
    const dy = p.y[i] - c.cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    // the kick fades out towards a field edge: a member thrown across the edge would wrap to
    // the other side while its links are still fading, drawing a line right across the field
    const M = FIELD.wrapMargin;
    let room = Infinity;
    if (ux > 1e-3) room = Math.min(room, (w + M - p.x[i]) / ux);
    else if (ux < -1e-3) room = Math.min(room, (p.x[i] + M) / -ux);
    if (uy > 1e-3) room = Math.min(room, (h + M - p.y[i]) / uy);
    else if (uy < -1e-3) room = Math.min(room, (p.y[i] + M) / -uy);
    const k = Math.min(1, Math.max(0, room - 8) / CL.releaseRoom);
    p.vx[i] += (ux * CL.releaseKick + (rng() - 0.5) * 24) * k;
    p.vy[i] += (uy * CL.releaseKick + (rng() - 0.5) * 24) * k;
  }
}

/** 0..1: a link draws on from the middle outwards as the cluster forms. */
export function edgeShow(c: Cluster, e: number, age: number): number {
  const on = CL.edgeOn + CL.edgeStagger * c.edgeReach[e];
  return smoothstep(on, on + 0.25, age);
}

/** 0..1: the comet has finished running along this link (`len` = its length now). */
export function edgeLit(c: Cluster, e: number, age: number, len: number): number {
  const end = c.edgeT0[e] + len / EN.speed;
  return smoothstep(end, end + EN.litIn, age);
}

/** After release the links go out from the middle first, following the surge. */
export function edgeFade(c: Cluster, e: number, relAge: number): number {
  const at = c.edgeDist[e] / SU.speed + 0.05;
  return 1 - smoothstep(at, at + 0.3, relAge);
}

/** ...and are brightest right as the surge passes them. */
export function edgeBump(c: Cluster, e: number, relAge: number): number {
  const x = (relAge - c.edgeDist[e] / SU.speed) / SU.bumpWidth;
  return SU.bump * Math.exp(-x * x);
}
