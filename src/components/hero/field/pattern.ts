/**
 * Structures a click can build. Each generator returns nodes plus the edges between them
 * (a graph, not a picture), and every one is computed, not drawn: a grown tree, a
 * logarithmic spiral, Vogel's sunflower, a Lissajous ribbon, a Maurer rose, a Delaunay
 * lens, a Penrose patch. Counts, proportions, orientation and mirroring are randomised on
 * every call, so even the same kind never looks the same twice, and `simulation.ts`
 * deals the kinds from a shuffled bag so consecutive clicks always differ in kind too.
 *
 * Pure and deterministic given the rng. Allocates freely: it runs once per click, never
 * per frame.
 */

export const PATTERNS = [
  "dendrite", // an irregular branching tree
  "spiral", // golden logarithmic spiral arms, cross-braced
  "phyllotaxis", // Vogel's sunflower, Fibonacci parastichies
  "lissajous", // a woven Lissajous ribbon, small-integer frequency ratios
  "lens", // Delaunay facets over a lens, Prim backbone, edges fade with distance
  "penrose", // five-fold quasi-crystal rhombi
] as const;

export type PatternKind = (typeof PATTERNS)[number];

export type Pattern = {
  /** Node positions relative to the click, px. Largest distance from the centre ~ radius. */
  x: Float32Array;
  y: Float32Array;
  /** Pairs of node indices. */
  edges: Int32Array;
  edgeCount: number;
  /** 0..1 per edge: relative brightness (backbones strong, facets faint). */
  weight: Float32Array;
  /** Edges per node. */
  degree: Uint8Array;
};

type Draft = { x: number[]; y: number[]; e: number[]; w: number[] };
type Rng = () => number;

const TAU = Math.PI * 2;
const PHI = (1 + Math.sqrt(5)) / 2;

/** How wide each kind runs for the same node count, so they all read at one scale. */
const REACH: Record<PatternKind, number> = {
  dendrite: 1.25,
  spiral: 1.1,
  phyllotaxis: 1,
  lissajous: 1.15,
  lens: 1.3,
  penrose: 1,
};

/**
 * `m` is the node budget; a kind may return a few fewer (Penrose keeps whole symmetric
 * shells, so its five-fold symmetry is never cut through).
 */
export function generatePattern(
  kind: PatternKind,
  m: number,
  spacing: number,
  rng: Rng,
): Pattern {
  const d =
    kind === "dendrite"
      ? dendrite(m, rng)
      : kind === "spiral"
        ? spiral(m, rng)
        : kind === "phyllotaxis"
          ? phyllotaxis(m, rng)
          : kind === "lissajous"
            ? lissajous(m, rng)
            : kind === "lens"
              ? lens(m, rng)
              : penrose(m, rng);
  const n = d.x.length;
  return finish(d, spacing * Math.sqrt(n / Math.PI) * REACH[kind], rng);
}

/** Centre on the centroid, random orientation and mirroring, scale to the wanted radius. */
function finish(d: Draft, radius: number, rng: Rng): Pattern {
  const m = d.x.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < m; i++) {
    mx += d.x[i];
    my += d.y[i];
  }
  mx /= m;
  my /= m;
  const flip = rng() < 0.5 ? -1 : 1;
  const th = rng() * TAU;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const xs = new Float32Array(m);
  const ys = new Float32Array(m);
  let far = 1e-6;
  for (let i = 0; i < m; i++) {
    const x = (d.x[i] - mx) * flip;
    const y = d.y[i] - my;
    xs[i] = x * c - y * s;
    ys[i] = x * s + y * c;
    far = Math.max(far, Math.hypot(xs[i], ys[i]));
  }
  const k = radius / far;
  for (let i = 0; i < m; i++) {
    xs[i] *= k;
    ys[i] *= k;
  }
  const edges = Int32Array.from(d.e);
  const degree = new Uint8Array(m);
  for (let e = 0; e < edges.length; e++) degree[edges[e]]++;
  return {
    x: xs,
    y: ys,
    edges,
    edgeCount: edges.length / 2,
    weight: Float32Array.from(d.w),
    degree,
  };
}

const draft = (): Draft => ({ x: [], y: [], e: [], w: [] });
const link = (d: Draft, a: number, b: number, w = 1) => {
  d.e.push(a, b);
  d.w.push(w);
};
const dist = (d: Draft, a: number, b: number) =>
  Math.hypot(d.x[a] - d.x[b], d.y[a] - d.y[b]);
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Best-candidate sampling: each point is the one furthest from those already placed. */
function scatter(m: number, tries: number, sample: () => [number, number]): Draft {
  const d = draft();
  for (let i = 0; i < m; i++) {
    let bx = 0;
    let by = 0;
    let best = -1;
    for (let t = 0; t < tries; t++) {
      const [x, y] = sample();
      let near = Infinity;
      for (let j = 0; j < i; j++)
        near = Math.min(near, (d.x[j] - x) ** 2 + (d.y[j] - y) ** 2);
      if (near > best) {
        best = near;
        bx = x;
        by = y;
      }
    }
    d.x.push(bx);
    d.y.push(by);
  }
  return d;
}

function medianNearest(d: Draft): number {
  const m = d.x.length;
  const nn: number[] = [];
  for (let a = 0; a < m; a++) {
    let best = Infinity;
    for (let b = 0; b < m; b++) if (b !== a) best = Math.min(best, dist(d, a, b));
    nn.push(best);
  }
  nn.sort((p, q) => p - q);
  return nn[Math.floor(nn.length / 2)] || 1;
}

/** Prim: the shortest set of edges that joins every point. Returns [a, b] pairs. */
function prim(d: Draft): [number, number][] {
  const m = d.x.length;
  const inTree = new Uint8Array(m);
  const best = new Float64Array(m).fill(Infinity);
  const from = new Int32Array(m).fill(-1);
  const out: [number, number][] = [];
  best[0] = 0;
  for (let step = 0; step < m; step++) {
    let u = -1;
    for (let i = 0; i < m; i++) if (!inTree[i] && (u < 0 || best[i] < best[u])) u = i;
    inTree[u] = 1;
    if (from[u] >= 0) out.push([from[u], u]);
    for (let v = 0; v < m; v++) {
      if (inTree[v]) continue;
      const dd = dist(d, u, v);
      if (dd < best[v]) {
        best[v] = dd;
        from[v] = u;
      }
    }
  }
  return out;
}

/** Bowyer-Watson Delaunay triangulation. Returns unique edges as [a, b] pairs. */
function delaunay(xs: number[], ys: number[]): [number, number][] {
  const n = xs.length;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, xs[i]);
    maxX = Math.max(maxX, xs[i]);
    minY = Math.min(minY, ys[i]);
    maxY = Math.max(maxY, ys[i]);
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-6) * 20;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const vx = [...xs, cx - span, cx, cx + span];
  const vy = [...ys, cy - span, cy + span, cy - span];
  type Tri = { a: number; b: number; c: number; ox: number; oy: number; r2: number };
  const make = (a: number, b: number, c: number): Tri => {
    const ax = vx[a],
      ay = vy[a],
      bx = vx[b],
      by = vy[b],
      qx = vx[c],
      qy = vy[c];
    const dd = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by)) || 1e-12;
    const a2 = ax * ax + ay * ay,
      b2 = bx * bx + by * by,
      c2 = qx * qx + qy * qy;
    const ox = (a2 * (by - qy) + b2 * (qy - ay) + c2 * (ay - by)) / dd;
    const oy = (a2 * (qx - bx) + b2 * (ax - qx) + c2 * (bx - ax)) / dd;
    return { a, b, c, ox, oy, r2: (ax - ox) ** 2 + (ay - oy) ** 2 };
  };
  let tris: Tri[] = [make(n, n + 1, n + 2)];
  for (let p = 0; p < n; p++) {
    const bad: Tri[] = [];
    const keep: Tri[] = [];
    for (const t of tris)
      ((xs[p] - t.ox) ** 2 + (ys[p] - t.oy) ** 2 < t.r2 ? bad : keep).push(t);
    const count = new Map<string, [number, number, number]>();
    for (const t of bad) {
      for (const [u, v] of [
        [t.a, t.b],
        [t.b, t.c],
        [t.c, t.a],
      ]) {
        const key = u < v ? `${u}-${v}` : `${v}-${u}`;
        const seen = count.get(key);
        count.set(key, [u, v, (seen ? seen[2] : 0) + 1]);
      }
    }
    for (const [u, v, k] of count.values()) if (k === 1) keep.push(make(u, v, p));
    tris = keep;
  }
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const t of tris) {
    if (t.a >= n || t.b >= n || t.c >= n) continue;
    for (const [u, v] of [
      [t.a, t.b],
      [t.b, t.c],
      [t.c, t.a],
    ]) {
      const key = u < v ? `${u}-${v}` : `${v}-${u}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push([u, v]);
      }
    }
  }
  return out;
}

/**
 * Tree grown breadth-first from a root, so every branch advances at the same pace.
 * Few roots give a lopsided tree; many give a radial one.
 */
function dendrite(m: number, rng: Rng): Draft {
  const d = draft();
  d.x.push(0);
  d.y.push(0);
  type Tip = { node: number; ang: number; depth: number };
  const queue: Tip[] = [];
  const roots = Math.min(m - 1, 2 + Math.floor(rng() * 5));
  const base = rng() * TAU;
  const even = roots >= 5;
  for (let r = 0; r < roots; r++) {
    const a = even ? base + (TAU * r) / roots + (rng() - 0.5) * 0.25 : base + rng() * TAU;
    queue.push({ node: 0, ang: a, depth: 0 });
  }
  const jitter = even ? 0.14 : 0.3;
  const spread = 0.5 + 0.3 * rng();
  const fork = even ? 0.4 : 0.42;
  const forkFrom = even ? 2 : 1;
  const sep2 = 0.55 * 0.55;
  while (d.x.length < m && queue.length) {
    const tip = queue.shift()!;
    let placed = false;
    let ang = tip.ang;
    for (let tryN = 0; tryN < 5 && !placed; tryN++) {
      ang = tip.ang + (rng() - 0.5) * 2 * jitter * (1 + tryN * 0.8);
      const x = d.x[tip.node] + Math.cos(ang);
      const y = d.y[tip.node] + Math.sin(ang);
      let clear = true;
      for (let j = 0; j < d.x.length && clear; j++) {
        if (j !== tip.node && (d.x[j] - x) ** 2 + (d.y[j] - y) ** 2 < sep2) clear = false;
      }
      if (clear) {
        d.x.push(x);
        d.y.push(y);
        placed = true;
      }
    }
    if (!placed) continue;
    const node = d.x.length - 1;
    link(d, tip.node, node);
    if (tip.depth + 1 >= forkFrom && rng() < fork) {
      queue.push({ node, ang: ang - spread, depth: tip.depth + 1 });
      queue.push({ node, ang: ang + spread, depth: tip.depth + 1 });
    } else {
      queue.push({ node, ang, depth: tip.depth + 1 });
    }
  }
  return d;
}

/**
 * Logarithmic spiral arms, r = r0 * e^(b*theta) with b = 2*ln(phi)/pi, the golden spiral
 * (the radius grows by phi every quarter turn). Nodes sit at equal arc length, and every
 * third node is braced to the next arm.
 */
function spiral(m: number, rng: Rng): Draft {
  const arms = m >= 16 && rng() < 0.5 ? 3 : 2;
  const b = (2 * Math.log(PHI)) / Math.PI;
  const r0 = 0.15;
  const d = draft();
  d.x.push(0);
  d.y.push(0);
  const per: number[] = [];
  for (let a = 0; a < arms; a++)
    per.push(Math.floor((m - 1) / arms) + (a < (m - 1) % arms ? 1 : 0));
  const slot: number[][] = [];
  for (let a = 0; a < arms; a++) slot.push([]);
  const most = Math.max(...per);
  for (let i = 0; i < most; i++) {
    for (let a = 0; a < arms; a++) {
      if (i >= per[a]) continue;
      // arc length of a log spiral is proportional to r, so equal arc steps = equal r steps
      const t = (i + 1) / per[a];
      const r = r0 + (1 - r0) * t;
      const ang = (TAU * a) / arms + Math.log(r / r0) / b;
      d.x.push(r * Math.cos(ang));
      d.y.push(r * Math.sin(ang));
      const id = d.x.length - 1;
      link(d, i === 0 ? 0 : slot[a][i - 1], id);
      slot[a].push(id);
    }
  }
  for (let a = 0; a < (arms === 2 ? 1 : arms); a++) {
    const o = (a + 1) % arms;
    for (let i = 2; i < Math.min(per[a], per[o]); i += 3)
      link(d, slot[a][i], slot[o][i], 0.55);
  }
  return d;
}

/**
 * Vogel's model: node i sits at radius c*sqrt(i) and angle i*137.508 deg (the golden
 * angle). Joining each node to the ones a Fibonacci number of steps along traces the two
 * families of interlocking spirals (parastichies) a sunflower head shows.
 */
function phyllotaxis(m: number, rng: Rng): Draft {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const d = draft();
  for (let i = 0; i < m; i++) {
    const r = Math.sqrt(i + 0.5);
    d.x.push(r * Math.cos(i * golden));
    d.y.push(r * Math.sin(i * golden));
  }
  let pair: [number, number];
  if (m >= 34) pair = rng() < 0.5 ? [8, 13] : [5, 8];
  else if (m >= 18) pair = [5, 8];
  else if (m >= 10) pair = [3, 5];
  else pair = [2, 3];
  for (let i = 0; i < m; i++) {
    if (i + pair[0] < m) link(d, i, i + pair[0], 1);
    if (i + pair[1] < m) link(d, i, i + pair[1], 0.65);
  }
  return d;
}

/** Equal-arc-length samples of a closed parametric curve over t in [0, 2*pi). */
function sampleClosed(
  fn: (t: number) => [number, number],
  n: number,
  offset = 0,
): [number, number][] {
  const N = 720;
  const px: number[] = [];
  const py: number[] = [];
  const cum: number[] = [0];
  for (let k = 0; k <= N; k++) {
    const [x, y] = fn((TAU * k) / N);
    px.push(x);
    py.push(y);
    if (k > 0) cum.push(cum[k - 1] + Math.hypot(x - px[k - 1], y - py[k - 1]));
  }
  const total = cum[N];
  const out: [number, number][] = [];
  let k = 0;
  for (let j = 0; j < n; j++) {
    const target = (total * (j + offset)) / n;
    while (k < N - 1 && cum[k + 1] < target) k++;
    const span = cum[k + 1] - cum[k] || 1;
    const f = (target - cum[k]) / span;
    out.push([px[k] + (px[k + 1] - px[k]) * f, py[k] + (py[k + 1] - py[k]) * f]);
  }
  return out;
}

/**
 * Lissajous figure: x = sin(a*t + delta), y = sin(b*t) with a small-integer frequency
 * ratio (3:2 or 4:3). Nodes are spaced by arc length along the closed curve; where the
 * curve crosses itself it reads as a woven oscilloscope trace.
 */
function lissajous(m: number, rng: Rng): Draft {
  const ratios: [number, number][] =
    m >= 40
      ? [
          [3, 2],
          [4, 3],
          [5, 4],
        ]
      : [
          [3, 2],
          [4, 3],
        ];
  const [a, b] = ratios[Math.floor(rng() * ratios.length)];
  const delta = Math.PI * (0.35 + 0.3 * rng());
  const curve = (t: number): [number, number] => [
    Math.sin(a * t + delta),
    Math.sin(b * t),
  ];
  // where the curve crosses itself, two strands can land a node each right on top of one
  // another: slide the starting point along and keep the offset that spreads them best
  let best: [number, number][] = [];
  let bestGap = -1;
  for (let o = 0; o < 8; o++) {
    const pts = sampleClosed(curve, m, o / 8);
    let gap = Infinity;
    for (let i = 0; i < m; i++)
      for (let j = i + 1; j < m; j++)
        gap = Math.min(gap, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
    if (gap > bestGap) {
      bestGap = gap;
      best = pts;
    }
  }
  const d = draft();
  for (const [x, y] of best) {
    d.x.push(x);
    d.y.push(y);
  }
  for (let i = 0; i < m; i++) link(d, i, (i + 1) % m, 1);
  return d;
}

/**
 * A faceted lens: even points in an almond (denser towards the middle), a Delaunay
 * triangulation with the long hull edges culled, and facet opacity falling away from the
 * centre. A Prim minimum spanning tree runs through it as a brighter backbone.
 */
function lens(m: number, rng: Rng): Draft {
  const squash = 0.55 + 0.3 * rng();
  const d = scatter(m, 7, () => {
    const r = Math.pow(rng(), 0.85);
    const a = rng() * TAU;
    return [r * Math.cos(a), r * Math.sin(a) * squash];
  });
  let reach = 1e-6;
  for (let i = 0; i < m; i++) reach = Math.max(reach, Math.hypot(d.x[i], d.y[i]));
  const fade = (a: number, b: number) =>
    1 - smooth(0.2, 1, Math.hypot((d.x[a] + d.x[b]) / 2, (d.y[a] + d.y[b]) / 2) / reach);
  const cap = 2.3 * medianNearest(d);
  const have = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const [a, b] of prim(d)) {
    have.add(key(a, b));
    link(d, a, b, 0.5 + 0.5 * fade(a, b));
  }
  for (const [a, b] of delaunay(d.x, d.y)) {
    if (have.has(key(a, b)) || dist(d, a, b) > cap) continue;
    link(d, a, b, 0.1 + 0.5 * fade(a, b));
  }
  return d;
}

/**
 * Penrose P3 rhombus tiling by Robinson-triangle subdivision (golden-ratio splits). The
 * centre is the five-fold "sun" vertex. Vertices are kept in whole radial shells, so the
 * patch keeps its five-fold symmetry, and edges are the rhombus sides between them.
 */
function penrose(m: number, rng: Rng): Draft {
  type C = [number, number];
  type Tri = [number, C, C, C];
  const at = (a: C, b: C, f: number): C => [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
  ];
  const polar = (a: number): C => [Math.cos(a), Math.sin(a)];
  let tris: Tri[] = [];
  for (let i = 0; i < 10; i++) {
    let B = polar(((2 * i - 1) * Math.PI) / 10);
    let Cc = polar(((2 * i + 1) * Math.PI) / 10);
    if (i % 2 === 0) [B, Cc] = [Cc, B];
    tris.push([0, [0, 0], B, Cc]);
  }
  for (let it = 0; it < 5; it++) {
    const next: Tri[] = [];
    for (const [color, A, B, Cc] of tris) {
      if (color === 0) {
        const P = at(A, B, 1 / PHI);
        next.push([0, Cc, P, B], [1, P, Cc, A]);
      } else {
        const Q = at(B, A, 1 / PHI);
        const R = at(B, Cc, 1 / PHI);
        next.push([1, R, Cc, A], [1, Q, R, B], [0, R, Q, A]);
      }
    }
    tris = next;
  }
  const ids = new Map<string, number>();
  const px: number[] = [];
  const py: number[] = [];
  const id = (p: C) => {
    const k = `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`;
    let v = ids.get(k);
    if (v === undefined) {
      v = px.length;
      ids.set(k, v);
      px.push(p[0]);
      py.push(p[1]);
    }
    return v;
  };
  const segs = new Set<string>();
  const segList: [number, number][] = [];
  const seg = (a: C, b: C) => {
    const u = id(a);
    const v = id(b);
    const k = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (u !== v && !segs.has(k)) {
      segs.add(k);
      segList.push([u, v]);
    }
  };
  for (const [, A, B, Cc] of tris) {
    seg(Cc, A);
    seg(A, B);
  }
  // whole shells by radius, nearest first, as many as fit in the budget
  const order = px
    .map((_, i) => i)
    .sort((p, q) => Math.hypot(px[p], py[p]) - Math.hypot(px[q], py[q]));
  const chosen: number[] = [];
  let i = 0;
  while (i < order.length) {
    const r = Math.hypot(px[order[i]], py[order[i]]);
    let j = i;
    while (j < order.length && Math.hypot(px[order[j]], py[order[j]]) - r < 1e-4) j++;
    if (chosen.length + (j - i) > m) {
      if (chosen.length < m * 0.7) {
        const rest = order
          .slice(i, j)
          .sort((p, q) => Math.atan2(py[p], px[p]) - Math.atan2(py[q], px[q]));
        for (const v of rest) if (chosen.length < m) chosen.push(v);
      }
      break;
    }
    for (let k = i; k < j; k++) chosen.push(order[k]);
    i = j;
  }
  void rng;
  const d = draft();
  const remap = new Map<number, number>();
  chosen.forEach((v, n) => {
    remap.set(v, n);
    d.x.push(px[v]);
    d.y.push(py[v]);
  });
  for (const [u, v] of segList) {
    const a = remap.get(u);
    const b = remap.get(v);
    if (a !== undefined && b !== undefined) link(d, a, b, 1);
  }
  return d;
}
