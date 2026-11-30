/**
 * Every tunable for the hero field lives here (CLAUDE.md §6).
 * Distances are CSS px, times are seconds, accelerations px/s².
 */

export type FieldMode = "full" | "lite" | "static";
export type LiveMode = Exclude<FieldMode, "static">;

/** Same seed on server (poster) and client (engine) => identical starting layout. */
export const FIELD_SEED = 0x2f6a1d;
export const POSTER_COUNT = 120;

/** Resting particles: tiny grey and muted cyan. No glow, no gradients. */
export const COLOR = {
  grey: "#A8AEB8",
  cyan: "#62B7C9",
  link: "#66D3EB",
  /** brief "charge" highlight drawn over a pulsing particle */
  pulse: "#9BE7F7",
  /** a structure's travelling beads: lighter than anything at rest, still the same cyan */
  charge: "#E4F8FD",
} as const;

/** Resting alpha range. Shared by the layout, the server poster and the tests. */
export const ALPHA = { min: 0.2, span: 0.3 } as const;

export const FIELD = {
  // Rendering
  alphaBuckets: 8,
  maxAlpha: 0.8,
  linkBuckets: 6,
  linkMaxAlpha: 0.4,
  wrapMargin: 24,
  edgeFade: 40,

  // Connections between neighbours
  linkDist: 170,
  linkAlpha: 0.16,

  // Quiet zone: particles near the headline/CTAs are dimmed
  quietMin: 0.3,
  quietFalloff: 100,

  // Ambient drift (simplex flow field)
  flow: { scale: 0.0016, timeScale: 0.06, speed: 9, relax: 1.4 },

  // Cursor halo: magnetic attraction in the outer band, soft repulsion in the core,
  // plus a swirl with a random direction per particle so they keep swapping places
  halo: {
    outer: 200,
    core: 94,
    attract: 110,
    repel: 300,
    swirl: 90,
    rampIn: 0.35,
    rampOut: 0.5,
    linkBoost: 1,
  },

  // Random "charge" pulses while floating: a particle flashes, its links light up, and
  // sometimes the pulse hops to a linked neighbour. Brightness and size only, no glow.
  pulse: {
    gapMin: 5, // seconds between a particle's pulses
    gapMax: 20,
    peakMin: 0.7, // intensity at the instant of the pulse (0..1)
    decay: 0.9, // seconds (exponential)
    alpha: 0.45, // extra particle alpha at intensity 1
    grow: 0.6, // extra size at intensity 1 (x0.8)
    overlay: 0.9, // alpha of the bright overlay at intensity 1
    overlayBuckets: 4,
    overlayMin: 0.12, // below this intensity the overlay is skipped
    linkBoost: 1.8, // link alpha multiplier per unit of endpoint intensity
    chain: 0.35, // chance a pulse hops to a linked neighbour
    chainDelay: 0.16,
  },

  // A click gathers the nearest idle particles into one connected cluster.
  // each node is pulled towards the click by a radial map (dense in the middle, barely moved
  // at the rim), nodes keep `minGap` between them, and links are computed from where the
  // nodes end up (a tree to the middle plus nearest-neighbour mesh, plus bridges from the
  // outer ring to free particles around it so the cluster is part of the web, not an island).
  cluster: {
    reach: 180, // capture radius: the nearest idle particles inside it join
    // A cluster is a whole disc: its centre is kept this far from the field edge (it can sit up
    // to this much off the click) and its radius never reaches past the edge, so clicks near
    // an edge still make a round cluster instead of a lopsided half of one.
    edgePad: 120,
    maxLink: 280, // a link stretched longer than this (a node wrapped to the other edge) is not drawn
    releaseRoom: 70, // on release, members are only kicked towards an edge as far as there is room
    minMembers: 5,
    // targets: an even blue-noise disc (never the members' own directions), members matched to
    // slots by least total travel
    nodeSpace: 17.5, // radius of the target disc is at least sqrt(members) * this
    radiusShare: 0.8, // ...and 80% of the capture radius, so the rim stays near the web around it
    maxRadius: 125,
    spread: 48, // neighbours closer than this push each other apart a little before the hard minGap
    density: 0.5, // > 1: the middle is denser than the rim
    minGap: 35, // members never sit closer than this (a charged node is ~10px across)
    follow: 28, // spring towards the node (critically damped with `damping`)
    damping: 10.6,
    rampIn: 0.3,
    // free particles are kept out of the cluster's footprint instead of drifting under it
    exclude: { margin: 1, push: 70, fade: 32 },
    // links
    meshMax: 30, // nearest-neighbour mesh edges longer than this are skipped
    meshPerNode: 2,
    bridgeMax: 150, // outer ring -> free particle
    feederEdge: 90, // ...never one this close to the field edge: it would wrap and drag its link across
    feeders: 14, // at most this many bridges
    edgeOn: 0.05, // links draw on from the middle outwards
    edgeStagger: 0.3,
    // brightness
    nodeBoost: 0.3, // extra brightness of a lit node (also drives size and the overlay)
    coreBoost: 1.25, // the middle runs brighter than the rim
    coreShare: 0.3,
    boostIn: 0.12, // seconds: how fast a node lights once the energy reaches it
    overlayHold: 0.85,
    nodeGrow: 0.3,
    releaseKick: 40,
    fade: 0.9, // how long the links take to go out after release
  },
  // The energy: free particles around the cluster flash from the outside in, the energy
  // runs along the links to every node (a comet per link), the whole cluster ignites when
  // the last node is lit, then keeps being fed while the press is held.
  energy: {
    sweep: 0.5, // seconds the inward ring of flashes takes to reach the cluster
    ring: 170, // thickness of that ring beyond the cluster
    speed: 560, // px/s along links
    hop: 0.03, // extra seconds per link, so a hop reads as a step
    settle: 0.5, // hold after ignition for a click that was already released
    maxHold: 4.5, // a held press lets go by itself after this
    beat: 0.9, // while held: nodes re-pulse in this rhythm (outer first)
    beatAmp: 0.55,
    tail: 52, // comet tail, px
    headSize: 2,
    width: 2,
    edgeFaint: 0.2, // a link before energy has run along it
    edgeLit: 0.85, // after
    litIn: 0.18,
    bead: { speed: 110, size: 1.4, alpha: 0.9 },
  },
  // On release the charge spreads back to every particle: a front runs out from the
  // click and each particle it passes pulses, brighter near the cluster than far away.
  surge: { speed: 950, far: 0.48, decay: 420, bump: 0.9, bumpWidth: 0.1 },
  maxClusters: 2,

  // Time constants
  boostDecay: 0.32,
  freeRamp: 1.0,

  // Adaptive quality: average step+draw time over `window` frames
  quality: { window: 60, workMs: 8, shrink: 0.75 },
} as const;

export type ModeConfig = {
  density: number; // px² per particle
  min: number;
  max: number;
  dprCap: number;
  idleFps: number;
  halo: boolean;
  clusterMax: number;
  linkEvery: number; // recompute neighbour lists every Nth frame
  linkMax: number; // max ambient links per particle
};

export const MODES: Record<LiveMode, ModeConfig> = {
  full: {
    density: 1500,
    min: 140,
    max: 420,
    dprCap: 2,
    idleFps: 30,
    halo: true,
    clusterMax: 56,
    linkEvery: 1,
    linkMax: 2,
  },
  lite: {
    density: 9000,
    min: 60,
    max: 80,
    dprCap: 1.5,
    idleFps: 30,
    halo: false,
    clusterMax: 16,
    linkEvery: 3,
    linkMax: 1,
  },
};

export function particleCount(mode: LiveMode, w: number, h: number): number {
  const c = MODES[mode];
  return Math.max(c.min, Math.min(c.max, Math.round((w * h) / c.density)));
}

export function dprFor(mode: LiveMode, cssWidth: number, deviceDpr: number): number {
  const cap = cssWidth > 2560 ? Math.min(MODES[mode].dprCap, 1.5) : MODES[mode].dprCap;
  return Math.max(1, Math.min(deviceDpr, cap));
}
