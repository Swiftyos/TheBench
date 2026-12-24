import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ACTION, ACTIONS, PART, PARTS, PICO_PINS, SIGNAL, SIGNALS, type PartId } from "../src/bench/catalogue";
import { check, decide, gpio, memory, powerBudget, wiring, type Readings } from "../src/bench/engine";
import { firmware, signalsOf } from "../src/bench/firmware";
import { AA, build, loadKernel, PICO, toSTL, type Kernel } from "../src/bench/geometry";
import { decodeSpec, encodeSpec, sanitize, togglePart, type Spec } from "../src/bench/spec";

// Repeatable random builds.
function dice(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function randomSpec(seed: number): Spec {
  const r = dice(seed), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const parts = PARTS.filter(() => r() < 0.4).map((p) => p.id);
  const signals = SIGNALS.filter((s) => parts.includes(s.id.split(".")[0] as PartId));
  const actions = ACTIONS.filter((a) => parts.includes(a.id.split(".")[0] as PartId));
  const cond = () => { const s = pick(signals); return { if: s.id, op: r() < 0.5 ? "above" : "below", at: Math.round(s.min + r() * (s.max - s.min)) }; };
  const rules = !actions.length ? [] : Array.from({ length: Math.floor(r() * 6) }, () => {
    const a = pick(actions), to = Math.round(a.min + r() * (a.max - a.min));
    return signals.length && r() < 0.8 ? { ...cond(), and: r() < 0.3 ? cond() : undefined, do: a.id, to, hold: r() < 0.3 ? 2 : 0, follow: r() < 0.25 } : { if: "always", do: a.id, to };
  });
  return sanitize({ v: 1, name: "Build " + seed, form: pick(["box", "desk"]), power: pick(["usb", "battery"]), parts, rules, look: { corner: 2 + r() * 10, wall: 1.6 + r() * 2, room: r() * 20, label: r() < 0.7 ? "HELLO " + seed : "" } });
}
const everything = sanitize({ name: "Everything", parts: PARTS.map((p) => p.id), rules: [] });

describe("catalogue", () => {
  it("gives every signal its own pin, and every PWM frequency its own slice", () => {
    const used = new Map<number, string>();
    for (const p of PARTS) for (const w of p.wires) {
      const n = gpio(w);
      if (n == null || n === 4 || n === 5) continue; // shared I2C bus
      expect(used.get(n), `GP${n}`).toBeUndefined();
      used.set(n, p.id);
      expect(PICO_PINS).toContain(`GP${n}`);
    }
    const slices = new Map<number, string>();
    for (const [n, id] of used) if (["lamp", "buzzer", "servo", "wheels"].includes(id)) {
      const s = (n >> 1) % 8;
      expect(slices.get(s) ?? id).toBe(id);
      slices.set(s, id);
    }
  });
  it("matches the official Pico header numbering", () => {
    expect([["GP2", 4], ["GP4", 6], ["GP12", 16], ["GP16", 21], ["GP26", 31], ["GP28", 34], ["3V3", 36], ["VSYS", 39], ["VBUS", 40]].every(([n, i]) => PICO_PINS[(i as number) - 1] === n)).toBe(true);
    expect(PICO_PINS).toHaveLength(40);
  });
});

describe("recipes", () => {
  it("survives nonsense", () => {
    for (const bad of [null, 7, "x", [], { parts: "servo" }, { rules: [{ if: "__proto__", do: "constructor" }, null], look: 3 }, { parts: ["laser", "__proto__"], name: { a: 1 } }]) expect(sanitize(bad).v).toBe(1);
    expect(sanitize({ parts: ["laser"] }).parts).toEqual([]);
  });
  it("clamps values and adds parts that rules need", () => {
    const s = sanitize({ rules: [{ if: "distance.cm", op: "below", at: -50, do: "servo.angle", to: 9000 }] });
    expect(s.parts).toEqual(["distance", "servo"]);
    expect(s.rules[0]).toMatchObject({ at: 2, to: 180 });
  });
  it("removes a part's rules with the part", () => {
    const s = sanitize({ rules: [{ if: "button.pressed", op: "above", do: "buzzer.beep", to: 900 }] });
    expect(togglePart(s, "buzzer").rules).toEqual([]);
  });
  it("round-trips through a link and rejects junk", () => {
    for (let i = 1; i < 60; i++) { const s = randomSpec(i); expect(decodeSpec(encodeSpec(s))).toEqual(s); }
    expect(encodeSpec(everything).length).toBeLessThan(1000);
    for (const bad of ["", "!!", "AAAA", "x".repeat(9000)]) expect(decodeSpec(bad)).toBeNull();
  });
});

describe("engineering", () => {
  it("warns about hungry, blind and pointless builds", () => {
    const titles = (s: unknown) => check(sanitize(s)).map((c) => c.title);
    expect(titles({ parts: ["servo"] })).toContain("It doesn't do anything yet");
    expect(titles({ parts: ["wheels"], rules: [{ if: "always", do: "wheels.forward", to: 50 }] })).toContain("Drives blind");
    expect(titles({ parts: ["servo", "button"], rules: [{ if: "button.pressed", op: "above", do: "servo.angle", to: 50 }] })).toContain("Use a phone charger");
  });
  it("never powers motors from the Pico's 3.3 V pin", () => {
    for (const id of ["servo", "pump", "wheels", "lights"] as PartId[]) for (const power of ["usb", "battery"])
      expect(wiring(sanitize({ parts: [id], power })).filter((w) => w.part === id && /RED|VM|VIN|5V/.test(w.pin)).every((w) => w.to !== "3V3")).toBe(true);
  });
  it("lets a dial dim a light", () => {
    const s = sanitize({ rules: [{ if: "knob.level", op: "above", at: 0, do: "lights.amber", to: 80, follow: true }, { if: "button.pressed", op: "above", do: "buzzer.beep", to: 900, follow: true }] });
    expect(s.rules.map((r) => !!r.follow)).toEqual([true, false]);
    expect([0, 50, 100].map((v) => decide(s.rules, { "knob.level": v }, memory(), 0).lights?.value)).toEqual([0, 40, 80]);
  });
  it("stops a rover that loses its distance sensor", () => {
    const s = sanitize({ rules: [{ if: "always", do: "wheels.forward", to: 60 }, { if: "distance.cm", op: "below", at: 20, do: "wheels.turn", to: 50 }] });
    const at = (cm: number | null) => decide(s.rules, { "distance.cm": cm }, memory(), 0).wheels;
    expect([at(100)?.verb, at(10)?.verb, at(null)]).toEqual(["forward", "turn", undefined]);
  });
  it("adds up power", () => { expect(powerBudget(sanitize({ parts: [] }))).toMatchObject({ average: 30, peak: 95 }); });
});

describe("case", () => {
  let kernel: Kernel;
  beforeAll(async () => {
    kernel = await loadKernel();
  });
  const specs = [everything, togglePart(everything, "wheels"), ...Array.from({ length: 80 }, (_, i) => randomSpec(i + 1))];

  it("is one closed solid per piece, with every hole inside the panel", () => {
    for (const s of specs) {
      const b = build(kernel, s);
      expect(b.watertight, s.name).toBe(true);
      for (const p of b.pieces) {
        const stl = toSTL(p), v = new DataView(stl.buffer), edges = new Map<string, number>(), ids = new Map<string, number>();
        // Independent check on the exported file: every directed edge is matched by its reverse, and all triangles connect.
        const parent: number[] = [], find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
        let low = Infinity;
        for (let i = 0; i < v.getUint32(80, true); i++) {
          const t = [0, 1, 2].map((k) => {
            const xyz = [0, 1, 2].map((a) => v.getFloat32(84 + i * 50 + 12 + k * 12 + a * 4, true));
            low = Math.min(low, xyz[2]);
            const key = xyz.join();
            if (!ids.has(key)) { ids.set(key, parent.length); parent.push(parent.length); }
            return ids.get(key)!;
          });
          for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3]; edges.set(a + ">" + c, (edges.get(a + ">" + c) ?? 0) + 1); parent[find(a)] = find(c); }
        }
        for (const [e, n] of edges) if (edges.get(e.split(">").reverse().join(">")) !== n) throw new Error(`${s.name} ${p.name}: open edge`);
        expect(new Set(parent.map((_, i) => find(i))).size, `${s.name} ${p.name} loose pieces`).toBe(1);
        expect(Math.abs(low)).toBeLessThan(1e-3);
      }
    }
  }, 60_000);

  it("keeps parts apart, clear of the screws and inside the walls", () => {
    type Box = { n: string; x: number; y: number; w: number; h: number };
    const hit = (a: Box, b: Box) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.01;
    for (const s of specs) {
      const { layout: L } = build(kernel, s);
      const panel: Box[] = L.spots.filter((p) => p.wall === "panel").map((p) => ({ n: p.id, x: p.x, y: p.y, w: PART[p.id].face!.w, h: PART[p.id].face!.h }));
      const posts: Box[] = L.posts.map(([x, y]) => ({ n: "post", x, y, w: 8, h: 8 }));
      const rear: Box[] = [{ n: "pico", ...L.pico, w: PICO.w, h: PICO.h }, ...L.extras.map((e) => ({ n: e.id, x: e.x, y: e.y, w: PART[e.id].inside!.w, h: PART[e.id].inside!.h })), ...(L.battery ? [{ n: "battery", ...L.battery, w: AA.w, h: AA.h }] : []), ...(L.axleY != null ? [{ n: "motors", x: 0, y: L.axleY, w: L.inner.w, h: 16.8 }] : [])];
      if (L.label) panel.push({ n: "label", ...L.label });
      for (const group of [[...panel, ...posts], rear]) group.forEach((a, i) => {
        expect(Math.abs(a.x) + a.w / 2, `${s.name} ${a.n} x`).toBeLessThanOrEqual(L.inner.w / 2 + 0.01);
        expect(Math.abs(a.y) + a.h / 2, `${s.name} ${a.n} y`).toBeLessThanOrEqual(L.inner.h / 2 + 0.01);
        group.slice(i + 1).forEach((b) => expect(hit(a, b), `${s.name}: ${a.n} hits ${b.n}`).toBe(false));
      });
    }
  });
});

describe("firmware", () => {
  it("behaves exactly like the on-screen simulator, for random builds", () => {
    const dir = mkdtempSync(join(tmpdir(), "bench-")), r = dice(99);
    const cases = [everything, ...Array.from({ length: 80 }, (_, i) => randomSpec(i + 1))].map((spec) => {
      const mind = memory();
      const near: Record<string, number> = {}, edges = Object.fromEntries(spec.rules.flatMap((q) => [q, ...(q.and ? [q.and] : [])]).map((c) => [c.if, c.at]));
      let now = 0;
      const frames = Array.from({ length: 24 }, () => {
        now += Math.floor(r() * 1500);
        const readings: Readings = Object.fromEntries(signalsOf(spec).map((s) => [s.id, r() < 0.08 ? null : s.toggle ? Math.round(r()) : near[s.id] = r() < 0.5 && near[s.id] != null ? near[s.id] + (r() - 0.5) * 4 * s.band : edges[s.id] != null && r() < 0.7 ? edges[s.id] + (r() - 0.5) * 3 * s.band : s.min + r() * (s.max - s.min)]));
        return { now, readings, want: decide(spec.rules, readings, mind, now) };
      });
      return { code: firmware(spec), frames };
    });
    writeFileSync(join(dir, "cases.json"), JSON.stringify(cases));
    const out = execFileSync("python3", ["tests/bench_firmware.py", join(dir, "cases.json")], { encoding: "utf8" });
    expect(out).toContain(`${cases.length} programs ok`);
  });
  it("keeps names from escaping their comments and strings", () => {
    const code = firmware(sanitize({ name: "x\nimport os", parts: ["screen"], look: { label: '"+boom+"' } }));
    expect(code).not.toMatch(/^import os/m);
    expect(code).toContain('\\"+boom+\\"');
  });
  it("describes units people recognise", () => { expect(SIGNAL["distance.cm"].unit + ACTION["servo.angle"].unit).toBe("cm°"); });
});
