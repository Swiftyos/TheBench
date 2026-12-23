// Every everyday thing, built every way it offers and at both ends of every number: each part in one piece, nothing through anything else, its own checks passed, and still standing when somebody brushes past.
// PICS=folder saves a picture of each way, and SAWN=1 one cut in half. ONLY=regex picks things. WAYS=all builds every way for the pictures too.
import { mkdirSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { settle, type Set } from "../src/bench/machine/family";
import { assemble, cost, type Built } from "../src/bench/machine/model";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { box, cut } from "../src/bench/machine/solid";
import type { Engine } from "../src/bench/sim/engine";
import { trial } from "../src/bench/studio/checks";
import { THINGS, type Recipe } from "../src/bench/things";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const { PICS, ONLY, WAYS } = process.env, LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, list = THINGS.filter((t) => !ONLY || new RegExp(ONLY).test(t.id)); if (PICS) mkdirSync(PICS, { recursive: true });
/** The usual one, each other choice, both ends of each number, and the finished examples. */
export function ways(t: Recipe): { name: string; set: Set; look: typeof LOOK }[] {
  const out: { name: string; set: Set; look: typeof LOOK }[] = [{ name: "usual", set: settle(t, {}), look: t.ready[0]?.look ?? LOOK }]; for (const s of t.slots) { if ("pick" in s) { for (const id of Object.keys(s.pick)) if (id !== s.usual) out.push({ name: `${s.id}-${id}`, set: settle(t, { [s.id]: id }), look: LOOK }); } else if ("yes" in s) out.push({ name: `${s.id}-${!s.usual}`, set: settle(t, { [s.id]: !s.usual }), look: LOOK }); else for (const v of [s.min, s.max]) if (v !== s.usual) out.push({ name: `${s.id}-${v}`, set: settle(t, { [s.id]: v }), look: LOOK }); }
  t.ready.forEach((r, i) => out.push({ name: `ready-${i + 1}`, set: settle(t, r.set), look: r.look })); return out;
}
const built = (t: Recipe, set: Set, look = LOOK): Built => { const m = t.build(set, look, e); m.name = t.name; return assemble(k, e, m); };
/** Sawn in half down the middle, to see what's inside. */
const sawn = (t: Recipe, set: Set, look = LOOK): Built => { const m = t.build(set, look, e); m.after = undefined; for (const i of m.items) for (const x of i.bits) x.s = cut(x.s, box(4000, 2000, 4000, [0, -1000, 0])); return assemble(k, e, m); };
const snap = (b: Built, name: string, from: keyof typeof FROM = "corner") => writeFileSync(`${PICS}/${name}.png`, png(shoot(b, { from: FROM[from], w: 640, h: 640 } as Parameters<typeof shoot>[1])));

describe.each(list.map((t) => [t.id, t] as const))("%s", (_, t) => {
  it("is right however it's set", () => {
    const wrong: string[] = []; for (const w of ways(t)) {
      let b: Built; try { b = built(t, w.set, w.look); } catch (x) { wrong.push(`${w.name}: ${x instanceof Error ? x.message : x}`); continue; }
      if (PICS && (WAYS || w.name === "usual")) { snap(b, `${t.id}-${w.name}`); if (process.env.SAWN) snap(sawn(t, w.set, w.look), `${t.id}-${w.name}-sawn`, "right"); }
      for (const c of crowded(k, b)) wrong.push(`${w.name}: ${JSON.stringify(c).slice(0, 200)}`); for (const s of shattered(k, b)) wrong.push(`${w.name}: ${JSON.stringify(s).slice(0, 200)}`);
      for (const f of b.m.finds?.(b, e) ?? []) if (!f.ok) wrong.push(`${w.name}: ${f.name}: ${f.says} (${f.value.toPrecision(3)} against ${f.limit.toPrecision(3)} ${f.unit})`); for (const n of b.m.notes) if (n.level === "stop") wrong.push(`${w.name}: stop: ${n.title}. ${n.detail}`);
      const r = trial(e, b, { seconds: 6 }); if (r.check.state === "stop") wrong.push(`${w.name}: ${r.check.says}`);
      if (!b.m.steps.length) wrong.push(`${w.name}: no steps`); if (!(b.kg > 0) || !(cost(b) >= 0)) wrong.push(`${w.name}: weighs ${b.kg}, costs ${cost(b)}`);
    }
    if (process.env.OUT) writeFileSync(process.env.OUT, wrong.join("\n")); expect(wrong).toEqual([]);
  }, 120000);
  it("says what it is and offers a few clear choices", () => { expect(t.what.length).toBeGreaterThan(20); expect(t.like.split(" ").length).toBeGreaterThan(4); expect(t.slots.length).toBeGreaterThan(1); expect(t.slots.filter((s) => "pick" in s).length).toBeLessThan(8); expect(t.ready.length).toBeGreaterThan(0); });
});
