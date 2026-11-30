import { COLOR, FIELD } from "./config";
import { edgeBump, edgeFade, edgeLit, edgeShow } from "./cluster";
import { SHAPE } from "./layout";
import type { Particles } from "./particles";
import type { FieldSimulation } from "./simulation";

const TAU = Math.PI * 2;
const CL = FIELD.cluster;
const EN = FIELD.energy;
const HA = FIELD.halo;
const PL = FIELD.pulse;

// Reused between frames so drawing allocates nothing.
let linkBucket = new Int8Array(0);
let glowBucket = new Int8Array(0);

/**
 * Everything is batched: one path per (colour, alpha bucket) instead of one draw call
 * per particle. No shadowBlur, no filters, no gradients.
 */
export function render(
  ctx: CanvasRenderingContext2D,
  sim: FieldSimulation,
  debug?: string,
) {
  ctx.clearRect(0, 0, sim.w, sim.h);
  ctx.lineWidth = 1;
  if (sim.linksEnabled) drawLinks(ctx, sim);
  drawClusterEdges(ctx, sim);
  drawParticles(ctx, sim);
  ctx.globalAlpha = 1;
  if (debug) {
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#8A8F98";
    ctx.fillText(debug, 12, sim.h - 12);
  }
}

const filled = (sh: number) => sh === SHAPE.dot || sh === SHAPE.square;

/** Appends one particle's shape to the current path, grown by its pulse and cluster charge. */
function trace(ctx: CanvasRenderingContext2D, p: Particles, i: number) {
  const x = p.x[i];
  const y = p.y[i];
  const s = p.size[i] * (1 + p.pulse[i] * PL.grow + p.boost[i] * CL.nodeGrow);
  const sh = p.shape[i];
  if (sh === SHAPE.dot) {
    ctx.moveTo(x + s, y);
    ctx.arc(x, y, s, 0, TAU);
    return;
  }
  const co = Math.cos(p.rot[i]) * s;
  const si = Math.sin(p.rot[i]) * s;
  if (sh === SHAPE.square) {
    ctx.moveTo(x - co + si, y - si - co);
    ctx.lineTo(x + co + si, y + si - co);
    ctx.lineTo(x + co - si, y + si + co);
    ctx.lineTo(x - co - si, y - si + co);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x - co, y - si);
  ctx.lineTo(x + co, y + si);
  if (sh === SHAPE.plus) {
    ctx.moveTo(x + si, y - co);
    ctx.lineTo(x - si, y + co);
  }
}

/** One fill path and one stroke path for every particle in `bucket[i] === b`. */
function drawBatch(
  ctx: CanvasRenderingContext2D,
  p: Particles,
  n: number,
  bucket: Int8Array,
  b: number,
  colors: Uint8Array | null,
  c: number,
) {
  for (let pass = 0; pass < 2; pass++) {
    const fill = pass === 0;
    let any = false;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (bucket[i] !== b || (colors && colors[i] !== c)) continue;
      if (filled(p.shape[i]) !== fill) continue;
      trace(ctx, p, i);
      any = true;
    }
    if (!any) continue;
    if (fill) ctx.fill();
    else ctx.stroke();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, sim: FieldSimulation) {
  const { p, n, w, h } = sim;
  const B = FIELD.alphaBuckets;
  const maxA = FIELD.maxAlpha;
  const fade = FIELD.edgeFade;
  const GB = PL.overlayBuckets;
  if (glowBucket.length < n) glowBucket = new Int8Array(n);

  for (let i = 0; i < n; i++) {
    const x = p.x[i];
    const y = p.y[i];
    const edge = Math.min(1, Math.max(0, Math.min(x, w - x, y, h - y) / fade));
    const q = sim.quietAt(x, y) * edge;
    const pu = p.pulse[i];
    glowBucket[i] = -1;
    const a = (p.alpha[i] + p.boost[i] + pu * PL.alpha) * q;
    p.bucket[i] = a < 0.02 ? -1 : Math.min(B - 1, Math.floor((a / maxA) * B));
    // Charged nodes get the same bright overlay a pulse does, held for as long as the
    // particle belongs to a structure.
    const charge = Math.max(pu, (p.boost[i] / CL.nodeBoost) * CL.overlayHold);
    if (charge > PL.overlayMin) {
      const g = charge * q;
      glowBucket[i] = g < 0.03 ? -1 : Math.min(GB - 1, Math.floor(g * GB));
    }
  }

  for (let c = 0; c < 2; c++) {
    const col = c === 1 ? COLOR.cyan : COLOR.grey;
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    for (let b = 0; b < B; b++) {
      ctx.globalAlpha = ((b + 1) / B) * maxA;
      drawBatch(ctx, p, n, p.bucket, b, p.color, c);
    }
  }

  // The "charge": a brighter cyan copy over particles that are pulsing right now.
  ctx.fillStyle = COLOR.pulse;
  ctx.strokeStyle = COLOR.pulse;
  for (let b = 0; b < GB; b++) {
    ctx.globalAlpha = ((b + 1) / GB) * PL.overlay;
    drawBatch(ctx, p, n, glowBucket, b, null, 0);
  }
}

function drawLinks(ctx: CanvasRenderingContext2D, sim: FieldSimulation) {
  const { p, nn, n } = sim;
  const k = sim.cfg.linkMax;
  const LB = FIELD.linkBuckets;
  const dist = FIELD.linkDist;
  const ptr = sim.pointer;
  const haloOn = sim.cfg.halo && ptr.strength > 0.01;
  if (linkBucket.length < n * k) linkBucket = new Int8Array(n * k);

  for (let i = 0; i < n; i++) {
    for (let s = 0; s < k; s++) {
      const slot = i * k + s;
      linkBucket[slot] = -1;
      const j = nn[slot];
      if (j < 0 || j >= n || p.state[i] + p.state[j] > 0) continue;
      // each pair is drawn once: skip when the other end lists us and comes first
      if (j < i) {
        let listed = false;
        for (let t = 0; t < k; t++) if (nn[j * k + t] === i) listed = true;
        if (listed) continue;
      }
      const dx = p.x[j] - p.x[i];
      const dy = p.y[j] - p.y[i];
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= dist) continue;
      const mx = p.x[i] + dx / 2;
      const my = p.y[i] + dy / 2;
      let a = (1 - d / dist) * (1 - d / dist) * FIELD.linkAlpha * sim.quietAt(mx, my);
      a *= 1 + PL.linkBoost * (p.pulse[i] + p.pulse[j]);
      // links never run behind a live cluster
      if (sim.clusters.length) a *= sim.clusterMask(mx, my);
      if (haloOn) {
        const dd = Math.sqrt((mx - ptr.x) ** 2 + (my - ptr.y) ** 2);
        if (dd < HA.outer) {
          const t = 1 - dd / HA.outer;
          a *= 1 + t * Math.sqrt(t) * ptr.strength * HA.linkBoost;
        }
      }
      linkBucket[slot] =
        a < 0.004 ? -1 : Math.min(LB - 1, Math.floor((a / FIELD.linkMaxAlpha) * LB));
    }
  }

  ctx.strokeStyle = COLOR.link;
  for (let b = 0; b < LB; b++) {
    ctx.globalAlpha = ((b + 1) / LB) * FIELD.linkMaxAlpha;
    let any = false;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      for (let s = 0; s < k; s++) {
        const slot = i * k + s;
        if (linkBucket[slot] !== b) continue;
        const j = nn[slot];
        ctx.moveTo(p.x[i], p.y[i]);
        ctx.lineTo(p.x[j], p.y[j]);
        any = true;
      }
    }
    if (any) ctx.stroke();
  }
}

// Per-link scratch, reused every frame. Each link has its own opacity (it draws on, lights
// up as the energy runs along it, goes out after release), so links are bucketed into a few
// alpha levels and still batch into a handful of paths.
const LEVELS = 8;
const MAX_EDGES = 512;
const edgeLevel = new Int8Array(MAX_EDGES);
const edgeQuiet = new Int8Array(MAX_EDGES); // 0 full, 1 half, -1 hidden (behind the text)
const edgeLen = new Float32Array(MAX_EDGES);
const edgeLitNow = new Float32Array(MAX_EDGES);
const edgeHead = new Float32Array(MAX_EDGES); // comet head, 0..1+ along the link, -1 = none
const TAIL_ALPHA = [0.3, 0.6, 1] as const;

/**
 * The cluster's links. Every link exists from the moment of the click at a faint opacity;
 * the energy then runs along it as a comet (bright head, fading tail) from the end it
 * reaches first, and the link stays lit behind it. Beads keep streaming inwards while the
 * press is held. After release the links go out from the middle, flaring as the surge
 * passes. Brightness and width only: no glow, no gradients.
 */
function drawClusterEdges(ctx: CanvasRenderingContext2D, sim: FieldSimulation) {
  const { p } = sim;
  const BD = EN.bead;
  for (let c = 0; c < sim.clusters.length; c++) {
    const cl = sim.clusters[c];
    const age = sim.time - cl.t0;
    const rel = cl.released ? sim.time - cl.tRel : 0;
    const edges = Math.min(cl.edgeCount, MAX_EDGES);
    let anyLine = false;
    let anyComet = false;
    for (let e = 0; e < edges; e++) {
      const bi = cl.edges[e * 2 + 1];
      const i = cl.nodes[cl.edges[e * 2]];
      const j = cl.nodes[bi];
      const dx = p.x[j] - p.x[i];
      const dy = p.y[j] - p.y[i];
      const len = Math.max(1, Math.hypot(dx, dy));
      if (len > CL.maxLink) {
        // a node wrapped to the opposite edge: skip the link rather than draw it across the field
        edgeLevel[e] = -1;
        edgeHead[e] = -1;
        edgeQuiet[e] = -1;
        edgeLitNow[e] = 0;
        edgeLen[e] = len;
        continue;
      }
      const q = sim.quietAt((p.x[i] + p.x[j]) / 2, (p.y[i] + p.y[j]) / 2);
      const lit = edgeLit(cl, e, age, len);
      edgeLen[e] = len;
      edgeLitNow[e] = lit;
      edgeQuiet[e] = q > 0.75 ? 0 : q > 0.45 ? 1 : -1;
      let a =
        edgeShow(cl, e, age) *
        (EN.edgeFaint + (EN.edgeLit - EN.edgeFaint) * lit) *
        cl.weight[e] *
        q;
      // a bridge that has been stretched thin by drift fades instead of dragging across
      if (bi >= cl.memberCount)
        a *= Math.min(1, Math.max(0, 1 - (len - CL.bridgeMax * 0.75) / (CL.bridgeMax * 0.5)));
      let head = -1;
      if (cl.released) {
        a *= edgeFade(cl, e, rel) * (1 + edgeBump(cl, e, rel));
      } else {
        const u = ((age - cl.edgeT0[e]) * EN.speed) / len;
        if (u > 0 && u < 1 + EN.tail / len) {
          head = u;
          anyComet = true;
        }
      }
      edgeHead[e] = head;
      edgeLevel[e] =
        a < 0.03 ? -1 : Math.min(LEVELS - 1, Math.floor(Math.min(1, a) * LEVELS));
      if (edgeLevel[e] >= 0) anyLine = true;
    }

    if (anyLine) {
      ctx.strokeStyle = COLOR.pulse;
      for (let level = 0; level < LEVELS; level++) {
        ctx.globalAlpha = (level + 0.5) / LEVELS;
        let drew = false;
        ctx.beginPath();
        for (let e = 0; e < edges; e++) {
          if (edgeLevel[e] !== level) continue;
          const i = cl.nodes[cl.edges[e * 2]];
          const j = cl.nodes[cl.edges[e * 2 + 1]];
          ctx.moveTo(p.x[i], p.y[i]);
          ctx.lineTo(p.x[j], p.y[j]);
          drew = true;
        }
        if (drew) ctx.stroke();
      }
    }

    // comets: three tail segments of rising brightness, then the head
    if (anyComet) {
      ctx.strokeStyle = COLOR.charge;
      ctx.fillStyle = COLOR.charge;
      ctx.lineWidth = EN.width;
      for (let qb = 0; qb < 2; qb++) {
        for (let seg = 0; seg < 3; seg++) {
          ctx.globalAlpha = TAIL_ALPHA[seg] * (qb ? 0.5 : 1);
          let drew = false;
          ctx.beginPath();
          for (let e = 0; e < edges; e++) {
            if (edgeHead[e] < 0 || edgeQuiet[e] !== qb) continue;
            const i = cl.nodes[cl.edges[e * 2]];
            const j = cl.nodes[cl.edges[e * 2 + 1]];
            const len = edgeLen[e];
            const uh = Math.min(1, edgeHead[e]);
            const ut = Math.max(0, edgeHead[e] - EN.tail / len);
            if (uh <= ut) continue;
            const u0 = ut + ((uh - ut) * seg) / 3;
            const u1 = ut + ((uh - ut) * (seg + 1)) / 3;
            const dx = p.x[j] - p.x[i];
            const dy = p.y[j] - p.y[i];
            ctx.moveTo(p.x[i] + dx * u0, p.y[i] + dy * u0);
            ctx.lineTo(p.x[i] + dx * u1, p.y[i] + dy * u1);
            drew = true;
          }
          if (drew) ctx.stroke();
        }
        ctx.globalAlpha = qb ? 0.5 : 1;
        let drew = false;
        ctx.beginPath();
        for (let e = 0; e < edges; e++) {
          if (edgeHead[e] < 0 || edgeHead[e] > 1 || edgeQuiet[e] !== qb) continue;
          const i = cl.nodes[cl.edges[e * 2]];
          const j = cl.nodes[cl.edges[e * 2 + 1]];
          const hx = p.x[i] + (p.x[j] - p.x[i]) * edgeHead[e];
          const hy = p.y[i] + (p.y[j] - p.y[i]) * edgeHead[e];
          ctx.moveTo(hx + EN.headSize, hy);
          ctx.arc(hx, hy, EN.headSize, 0, TAU);
          drew = true;
        }
        if (drew) ctx.fill();
      }
      ctx.lineWidth = 1;
    }

    // beads keep streaming inwards while the cluster is held
    if (!cl.released && cl.ignited) {
      ctx.fillStyle = COLOR.charge;
      for (let qb = 0; qb < 2; qb++) {
        ctx.globalAlpha = BD.alpha * (qb ? 0.5 : 1);
        let drew = false;
        ctx.beginPath();
        for (let e = 0; e < edges; e++) {
          if (edgeLitNow[e] < 0.9 || edgeQuiet[e] !== qb) continue;
          const i = cl.nodes[cl.edges[e * 2]];
          const j = cl.nodes[cl.edges[e * 2 + 1]];
          let u = (cl.phase[e] + (age * BD.speed) / edgeLen[e]) % 1;
          if (u < 0) u += 1;
          const bx = p.x[i] + (p.x[j] - p.x[i]) * u;
          const by = p.y[i] + (p.y[j] - p.y[i]) * u;
          ctx.moveTo(bx + BD.size, by);
          ctx.arc(bx, by, BD.size, 0, TAU);
          drew = true;
        }
        if (drew) ctx.fill();
      }
    }
  }
}
