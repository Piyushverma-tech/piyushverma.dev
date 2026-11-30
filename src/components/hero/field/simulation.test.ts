import { describe, expect, it } from "vitest";
import { FIELD } from "./config";
import { edgeFade, type Cluster } from "./cluster";
import { FieldSimulation } from "./simulation";

const DT = 1 / 60;
const W = 1440;
const H = 800;

function run(sim: FieldSimulation, seconds: number) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) sim.step(DT);
}

describe("ambient", () => {
  it("stays finite and inside the wrap bounds", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 20);
    for (let i = 0; i < sim.n; i++) {
      expect(Number.isFinite(sim.p.x[i])).toBe(true);
      expect(sim.p.x[i]).toBeGreaterThan(-60);
      expect(sim.p.x[i]).toBeLessThan(W + 60);
      expect(sim.p.y[i]).toBeGreaterThan(-60);
      expect(sim.p.y[i]).toBeLessThan(H + 60);
    }
    expect(sim.isAtRest()).toBe(true);
  });

  it("uses hundreds of particles on desktop and fewer in lite mode", () => {
    expect(new FieldSimulation("full", W, H).n).toBeGreaterThanOrEqual(200);
    expect(new FieldSimulation("lite", 390, 700).n).toBeLessThanOrEqual(80);
  });
});

describe("cursor halo", () => {
  it("gathers particles around the pointer and keeps a soft core", () => {
    const base = new FieldSimulation("full", W, H);
    const halo = new FieldSimulation("full", W, H);
    const cx = 1000;
    const cy = 400;
    halo.setPointer(cx, cy);
    run(base, 6);
    run(halo, 6);

    const count = (sim: FieldSimulation, r: number) => {
      let c = 0;
      for (let i = 0; i < sim.n; i++)
        if (Math.hypot(sim.p.x[i] - cx, sim.p.y[i] - cy) < r) c++;
      return c;
    };
    const near = count(halo, 120);
    const ctrl = count(base, 120);
    const centre = count(halo, 14);
    console.log("halo within 120px:", near, "control:", ctrl, "within 14px:", centre);
    expect(near).toBeGreaterThan(ctrl + 3);
    expect(centre).toBeLessThanOrEqual(2);
  });

  it("releases back to ambient after the pointer leaves", () => {
    const sim = new FieldSimulation("full", W, H);
    sim.setPointer(900, 400);
    run(sim, 3);
    sim.leavePointer();
    run(sim, 1);
    expect(sim.pointer.strength).toBe(0);
    expect(sim.isActive()).toBe(false);
  });
});

/** Every node of the cluster can be reached from node 0 along its links. */
function connected(c: Cluster) {
  const nn = c.nodes.length;
  const seen = new Uint8Array(nn);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const u = stack.pop()!;
    for (let e = 0; e < c.edgeCount; e++) {
      const a = c.edges[e * 2];
      const b = c.edges[e * 2 + 1];
      const v = a === u ? b : b === u ? a : -1;
      if (v >= 0 && !seen[v]) {
        seen[v] = 1;
        stack.push(v);
      }
    }
  }
  return seen.every((v) => v === 1);
}

function minMemberGap(sim: FieldSimulation, c: Cluster) {
  let min = Infinity;
  for (let a = 0; a < c.memberCount; a++)
    for (let b = a + 1; b < c.memberCount; b++) {
      const i = c.members[a];
      const j = c.members[b];
      min = Math.min(min, Math.hypot(sim.p.x[i] - sim.p.x[j], sim.p.y[i] - sim.p.y[j]));
    }
  return min;
}

describe("click: connected cluster", () => {
  it("gathers one connected network that includes the outer ring and the web around it", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 2);
    const c = sim.click(1000, 400)!;
    expect(c).not.toBeNull();
    expect(c.memberCount).toBeGreaterThanOrEqual(30);
    expect(new Set(c.members).size).toBe(c.memberCount);
    expect(connected(c)).toBe(true);
    // bridges: free particles around the cluster hang off its outer members
    const feeders = c.nodes.length - c.memberCount;
    expect(feeders).toBeGreaterThan(3);
    for (let k = c.memberCount; k < c.nodes.length; k++)
      expect(sim.p.state[c.nodes[k]]).toBe(0);
  });

  it("pulls members in without overlap, at any moment of the pull", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 2);
    const c = sim.click(1000, 400, true)!;
    const startGap = minMemberGap(sim, c);
    let worst = Infinity;
    for (let s = 0; s < 60 * 2.5; s++) {
      sim.step(DT);
      if (s > 20) worst = Math.min(worst, minMemberGap(sim, c));
    }
    console.log("start gap", startGap.toFixed(1), "worst gap while pulling", worst.toFixed(1));
    expect(worst).toBeGreaterThan(FIELD.cluster.minGap - 2.5);
    // and the cluster really is tighter than what it was gathered from
    let far = 0;
    for (let a = 0; a < c.memberCount; a++)
      far = Math.max(far, Math.hypot(sim.p.x[c.members[a]] - 1000, sim.p.y[c.members[a]] - 400));
    expect(far).toBeLessThan(c.outer * 0.95);
  });

  it("does not push the particles around it away, and nothing floats under the cluster", () => {
    const ctrl = new FieldSimulation("full", W, H);
    const sim = new FieldSimulation("full", W, H);
    run(ctrl, 2);
    run(sim, 2);
    // the cursor sits on the click: its halo must not drag strays under the cluster either
    sim.setPointer(1000, 400);
    ctrl.setPointer(1000, 400);
    run(ctrl, 0.5);
    run(sim, 0.5);
    const c = sim.click(1000, 400, true)!;
    run(sim, 3);
    run(ctrl, 3);
    const inMembers = new Set<number>(c.nodes);
    let inside = 0;
    for (let i = 0; i < sim.n; i++) {
      if (c.members.includes(i)) continue;
      const d = Math.hypot(sim.p.x[i] - c.cx, sim.p.y[i] - c.cy);
      if (d < c.footprint - 3) inside++;
    }
    expect(inside).toBe(0);
    // particles well outside the cluster never got a shove: they drift like the control
    // (the halo pulls both runs alike; only the cluster differs)
    let worst = 0;
    let checked = 0;
    for (let i = 0; i < sim.n; i++) {
      if (inMembers.has(i)) continue;
      const d0 = Math.hypot(ctrl.p.x[i] - c.cx, ctrl.p.y[i] - c.cy);
      if (d0 < c.outer + 90) continue;
      checked++;
      worst = Math.max(worst, Math.hypot(sim.p.x[i] - ctrl.p.x[i], sim.p.y[i] - ctrl.p.y[i]));
    }
    console.log("checked", checked, "outer particles, worst displacement", worst.toFixed(1));
    expect(checked).toBeGreaterThan(50);
    expect(worst).toBeLessThan(45);
  });
});

describe("click: shape does not depend on what earlier clicks left behind", () => {
  /** [distance from the click to the nearest member, spacing unevenness, elongation] */
  function shape(sim: FieldSimulation, c: Cluster) {
    const { p } = sim;
    const m = c.memberCount;
    let hole = Infinity;
    let mx = 0;
    let my = 0;
    for (let a = 0; a < m; a++) {
      const i = c.members[a];
      hole = Math.min(hole, Math.hypot(p.x[i] - c.cx, p.y[i] - c.cy));
      mx += p.x[i];
      my += p.y[i];
    }
    mx /= m;
    my /= m;
    const nn: number[] = [];
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (let a = 0; a < m; a++) {
      let d = Infinity;
      for (let b = 0; b < m; b++) {
        if (b === a) continue;
        d = Math.min(d, Math.hypot(p.x[c.members[a]] - p.x[c.members[b]], p.y[c.members[a]] - p.y[c.members[b]]));
      }
      nn.push(d);
      const dx = p.x[c.members[a]] - mx;
      const dy = p.y[c.members[a]] - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    const mean = nn.reduce((a, b) => a + b, 0) / m;
    const sd = Math.sqrt(nn.reduce((a, b) => a + (b - mean) ** 2, 0) / m);
    const tr = sxx + syy;
    const d = Math.sqrt(Math.max(0, (tr * tr) / 4 - (sxx * syy - sxy * sxy)));
    return { hole, cv: sd / mean, ecc: Math.sqrt((tr / 2 + d) / Math.max(1e-6, tr / 2 - d)) };
  }

  it("later clicks form the same round, evenly spaced cluster as the first", () => {
    // the first click sees an evenly spread field; every later one sees what the earlier
    // clusters left behind (holes where particles were taken, clumps where they came back)
    const sim = new FieldSimulation("full", 1897, 800);
    run(sim, 3);
    const spots: [number, number][] = [[1500, 330], [1380, 400], [1560, 300], [1450, 420], [1330, 330], [1520, 380]];
    for (const [x, y] of spots) {
      const c = sim.click(x, y)!;
      expect(c).not.toBeNull();
      run(sim, c.tIgnite + 0.25);
      const s = shape(sim, c);
      expect(s.hole).toBeLessThan(45); // no hollow middle (the old layout reached 83px)
      expect(s.ecc).toBeLessThan(1.5); // round (the old layout reached 2.0)
      expect(s.cv).toBeLessThan(0.35); // evenly spaced (the old layout reached 0.64)
      run(sim, 3.4);
    }
  }, 30000);
});

describe("click: near the edges of the field", () => {
  // top/bottom/left/right edges and corners (the top strip sits under the nav)
  const spots: [number, number][] = [
    [600, 4], [300, 30], [900, 20], [600, H - 4], [300, H - 30], [900, H - 20],
    [4, 270], [30, 120], [W - 4, 270], [W - 30, 400], [10, 10], [W - 10, H - 10],
  ];

  it("keeps the cluster a round disc inside the field instead of a lopsided half", () => {
    let ecc = 0;
    for (const [x, y] of spots) {
      const sim = new FieldSimulation("full", W, H);
      run(sim, 2);
      const c = sim.click(x, y, true)!;
      expect(c).not.toBeNull();
      // no bridge starts at a particle near the edge: it would wrap and drag its link across
      for (let k = c.memberCount; k < c.nodes.length; k++) {
        const j = c.nodes[k];
        expect(sim.p.x[j]).toBeGreaterThanOrEqual(FIELD.cluster.feederEdge);
        expect(sim.p.x[j]).toBeLessThanOrEqual(W - FIELD.cluster.feederEdge);
        expect(sim.p.y[j]).toBeGreaterThanOrEqual(FIELD.cluster.feederEdge);
        expect(sim.p.y[j]).toBeLessThanOrEqual(H - FIELD.cluster.feederEdge);
      }
      run(sim, 1.6);
      let mx = 0;
      let my = 0;
      for (let a = 0; a < c.memberCount; a++) {
        mx += sim.p.x[c.members[a]];
        my += sim.p.y[c.members[a]];
      }
      mx /= c.memberCount;
      my /= c.memberCount;
      let sxx = 0;
      let syy = 0;
      let sxy = 0;
      for (let a = 0; a < c.memberCount; a++) {
        const dx = sim.p.x[c.members[a]] - mx;
        const dy = sim.p.y[c.members[a]] - my;
        sxx += dx * dx;
        syy += dy * dy;
        sxy += dx * dy;
      }
      const tr = sxx + syy;
      const d = Math.sqrt(Math.max(0, (tr * tr) / 4 - (sxx * syy - sxy * sxy)));
      ecc += Math.sqrt((tr / 2 + d) / Math.max(1e-6, tr / 2 - d));
      // the centre was pulled in from the edge, the whole cluster is in the field
      expect(c.cx).toBeGreaterThanOrEqual(FIELD.cluster.edgePad - 0.01);
      expect(c.cx).toBeLessThanOrEqual(W - FIELD.cluster.edgePad + 0.01);
      expect(c.cy).toBeGreaterThanOrEqual(FIELD.cluster.edgePad - 0.01);
      expect(c.cy).toBeLessThanOrEqual(H - FIELD.cluster.edgePad + 0.01);
      expect(c.memberCount).toBeGreaterThanOrEqual(12);
    }
    ecc /= spots.length;
    console.log("mean eccentricity of edge clusters", ecc.toFixed(2));
    expect(ecc).toBeLessThan(1.3); // was ~1.5 (max 2.1) before the centre was kept off the edge
  });

  it("never stretches a link across the field, live or while it fades after release", () => {
    for (const [x, y] of spots) {
      for (const hold of [true, false]) {
        const sim = new FieldSimulation("full", W, H);
        run(sim, 2);
        const c = sim.click(x, y, hold)!;
        let worst = 0;
        for (let s = 0; s < 60 * 6; s++) {
          sim.step(DT);
          if (hold && s === 60 * 2.5) sim.endPress(c);
          if (!sim.clusters.includes(c)) continue;
          for (let e = 0; e < c.edgeCount; e++) {
            if (c.released && edgeFade(c, e, sim.time - c.tRel) < 0.05) continue; // already out
            const i = c.nodes[c.edges[e * 2]];
            const j = c.nodes[c.edges[e * 2 + 1]];
            worst = Math.max(worst, Math.hypot(sim.p.x[i] - sim.p.x[j], sim.p.y[i] - sim.p.y[j]));
          }
        }
        expect(worst).toBeLessThan(FIELD.cluster.maxLink);
      }
    }
  }, 30000);
});

describe("click: energy", () => {
  it("arrives from the outside in and ignites the whole cluster", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 2);
    const c = sim.click(1000, 400, true)!;
    // feeders are reached first; the middle last
    let feederMax = 0;
    for (let k = c.memberCount; k < c.nodes.length; k++)
      feederMax = Math.max(feederMax, c.arrive[k]);
    let core = 0;
    let coreN = 0;
    let rim = 0;
    let rimN = 0;
    for (let a = 0; a < c.memberCount; a++) {
      if (c.core[a]) {
        core += c.arrive[a];
        coreN++;
      } else if (a > c.memberCount * 0.7) {
        rim += c.arrive[a];
        rimN++;
      }
    }
    expect(c.arrive[c.memberCount]).toBeLessThanOrEqual(feederMax);
    expect(core / coreN).toBeGreaterThan(rim / rimN);
    expect(c.tIgnite).toBeGreaterThan(feederMax);
    expect(c.tIgnite).toBeLessThan(2);

    run(sim, c.tIgnite + 0.4);
    expect(c.ignited).toBe(true);
    let lit = 0;
    for (let a = 0; a < c.memberCount; a++)
      if (sim.p.boost[c.members[a]] > FIELD.cluster.nodeBoost * 0.8) lit++;
    expect(lit).toBe(c.memberCount);
    // lit members are the only boosted particles
    let boosted = 0;
    for (let i = 0; i < sim.n; i++) if (sim.p.boost[i] > 0.05) boosted++;
    expect(boosted).toBe(c.memberCount);
  });

  it("stays charged while the press is held, and lets go shortly after it ends", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 2);
    const c = sim.click(1000, 400, true)!;
    run(sim, c.tIgnite + FIELD.energy.settle + 1);
    expect(c.released).toBe(false);
    expect(sim.clusters.length).toBe(1);
    sim.endPress(c);
    run(sim, 0.1);
    expect(c.released).toBe(true);
    // a press that is never let go still releases by itself
    const long = new FieldSimulation("full", W, H);
    run(long, 2);
    const c2 = long.click(1000, 400, true)!;
    run(long, c2.tIgnite + FIELD.energy.maxHold + 0.3);
    expect(c2.released).toBe(true);
  });

  it("on release the charge reaches every particle, then everything is at rest within 3.5s", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    sim.click(1000, 400);
    const peak = new Float32Array(sim.n);
    let restAt = -1;
    for (let s = 0; s < 60 * 5; s++) {
      sim.step(DT);
      for (let i = 0; i < sim.n; i++) peak[i] = Math.max(peak[i], sim.p.pulse[i]);
      if (restAt < 0 && sim.surges.length === 0 && sim.isAtRest()) restAt = s * DT;
    }
    let reached = 0;
    for (let i = 0; i < sim.n; i++) if (peak[i] >= FIELD.surge.far * 0.9) reached++;
    console.log("reached by the released charge:", reached, "/", sim.n, "rest at", restAt.toFixed(2));
    expect(reached).toBe(sim.n);
    expect(restAt).toBeGreaterThan(0);
    expect(restAt).toBeLessThanOrEqual(3.5);
    for (let i = 0; i < sim.n; i++) expect(sim.p.boost[i]).toBeLessThan(0.03);
  });

  it("caps concurrent clusters", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 1);
    sim.click(400, 300, true);
    sim.click(900, 300, true);
    sim.click(1200, 500, true);
    const live = sim.clusters.filter((c) => !c.released).length;
    expect(live).toBeLessThanOrEqual(2);
  });

  it("lite mode builds smaller clusters", () => {
    const sim = new FieldSimulation("lite", 390, 700);
    run(sim, 1);
    sim.click(200, 300);
    expect(sim.clusters[0]?.memberCount ?? 0).toBeLessThanOrEqual(16);
  });
});

describe("charge pulses", () => {
  it("fire at random while floating, then decay back to nothing", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 8);
    let lit = 0;
    let maxLit = 0;
    for (let s = 0; s < 60 * 10; s++) {
      sim.step(DT);
      lit = 0;
      for (let i = 0; i < sim.n; i++) if (sim.p.pulse[i] > 0.12) lit++;
      maxLit = Math.max(maxLit, lit);
    }
    // alive, but never more than a small share of the field at once
    expect(maxLit).toBeGreaterThan(0);
    expect(maxLit).toBeLessThan(sim.n * 0.25);
    for (let i = 0; i < sim.n; i++) {
      expect(sim.p.pulse[i]).toBeGreaterThanOrEqual(0);
      expect(sim.p.pulse[i]).toBeLessThanOrEqual(1);
    }
  });

  it("are not synchronised: pulse times are spread across particles", () => {
    const sim = new FieldSimulation("full", W, H);
    const times = Array.from(sim.p.pulseAt.slice(0, sim.n)).sort((a, b) => a - b);
    expect(
      times[Math.floor(times.length * 0.9)] - times[Math.floor(times.length * 0.1)],
    ).toBeGreaterThan(FIELD.pulse.gapMax * 0.4);
  });

  it("do not count as activity: the field still reaches rest", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 20);
    expect(sim.isAtRest()).toBe(true);
  });
});
