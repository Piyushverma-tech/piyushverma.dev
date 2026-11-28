import { describe, expect, it } from "vitest";
import { FIELD } from "./config";
import { PATTERNS } from "./pattern";
import { FieldSimulation, TIMELINE } from "./simulation";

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

describe("click: ripple, cluster, dissolve", () => {
  it("settles members onto their nodes, then returns to rest", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 2);
    sim.click(1000, 400);
    expect(sim.clusters.length).toBe(1);
    const c = sim.clusters[0];
    expect(c.members.length).toBeGreaterThanOrEqual(30);
    expect(new Set(c.members).size).toBe(c.members.length);

    run(sim, 1.4);
    // every member is within a few px of its (rotated) node
    const th = c.omega * (sim.time - c.t0);
    let worst = 0;
    for (let a = 0; a < c.members.length; a++) {
      const i = c.members[a];
      const tx = c.cx + Math.cos(th) * c.lx[a] - Math.sin(th) * c.ly[a];
      const ty = c.cy + Math.sin(th) * c.lx[a] + Math.cos(th) * c.ly[a];
      worst = Math.max(worst, Math.hypot(sim.p.x[i] - tx, sim.p.y[i] - ty));
    }
    expect(worst).toBeLessThan(6);

    // never "stuck": must be fully at rest within 3.5s of the click
    let restAt = -1;
    for (let t = 1.4; t <= 5; t += DT) {
      sim.step(DT);
      if (restAt < 0 && t > TIMELINE.release && sim.isAtRest()) restAt = t;
    }
    console.log("at rest after click:", restAt.toFixed(2), "s");
    expect(restAt).toBeGreaterThan(0);
    expect(restAt).toBeLessThanOrEqual(3.5);
  });

  it("caps concurrent clusters", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 1);
    sim.click(400, 300);
    sim.click(900, 300);
    sim.click(1200, 500);
    const live = sim.clusters.filter((c) => !c.released).length;
    expect(live).toBeLessThanOrEqual(2);
  });

  it("lite mode builds smaller clusters", () => {
    const sim = new FieldSimulation("lite", 390, 700);
    run(sim, 1);
    sim.click(200, 300);
    expect(sim.clusters[0]?.members.length ?? 0).toBeLessThanOrEqual(16);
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

describe("cluster patterns", () => {
  const clickKind = (sim: FieldSimulation, x: number, y: number) => {
    sim.click(x, y);
    return sim.clusters[sim.clusters.length - 1];
  };

  it("deals a different kind every click, and every kind before any repeats", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    const kinds: string[] = [];
    for (let k = 0; k < PATTERNS.length * 3; k++) {
      kinds.push(clickKind(sim, 700, 400).kind);
      run(sim, 4);
    }
    for (let k = 1; k < kinds.length; k++) expect(kinds[k]).not.toBe(kinds[k - 1]);
    for (let b = 0; b < 3; b++) {
      const bag = kinds.slice(b * PATTERNS.length, (b + 1) * PATTERNS.length);
      expect(new Set(bag).size).toBe(PATTERNS.length);
    }
  });

  it("builds a different structure on every click, even in the same place", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    const seen = new Set<string>();
    for (let k = 0; k < 12; k++) {
      const c = clickKind(sim, 700, 400);
      const sig = [c.kind, c.members.length, c.edgeCount, c.lx[0].toFixed(1)].join("|");
      expect(seen.has(sig)).toBe(false);
      seen.add(sig);
      run(sim, 4);
    }
  });

  it("turns slowly about the click point while it is held", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    const c = clickKind(sim, 700, 400);
    expect(Math.abs(c.omega)).toBeGreaterThan(0.1);
    expect(Math.abs(c.omega)).toBeLessThan(0.4);
    // the outermost member
    let far = 0;
    for (let a = 1; a < c.members.length; a++)
      if (Math.hypot(c.lx[a], c.ly[a]) > Math.hypot(c.lx[far], c.ly[far])) far = a;
    const i = c.members[far];
    const angle = () => Math.atan2(sim.p.y[i] - c.cy, sim.p.x[i] - c.cx);
    run(sim, 1.2);
    const a0 = angle();
    run(sim, 0.5);
    let d = angle() - a0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    expect(d / 0.5).toBeCloseTo(c.omega, 1);
  });

  it("looks charged while held and is back to ambient brightness afterwards", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    const c = clickKind(sim, 700, 400);
    run(sim, TIMELINE.release - 0.2);
    let lit = 0;
    for (let a = 0; a < c.members.length; a++)
      if (sim.p.boost[c.members[a]] > FIELD.cluster.nodeBoost * 0.45) lit++;
    expect(lit).toBeGreaterThan(c.members.length * 0.9);

    run(sim, 3.5);
    for (let i = 0; i < sim.n; i++) expect(sim.p.boost[i]).toBeLessThan(0.03);
    expect(sim.isAtRest()).toBe(true);
  });

  it("only particles in a structure are charged", () => {
    const sim = new FieldSimulation("full", W, H);
    run(sim, 3);
    sim.click(700, 400);
    run(sim, 1.5);
    let lit = 0;
    for (let i = 0; i < sim.n; i++) if (sim.p.boost[i] > 0.05) lit++;
    expect(lit).toBe(sim.clusters[0].members.length);
  });
});
