// What has to be true of every drone's sensors, wiring, battery and gimbal, whatever its size. Each check hands back what's wrong, in words, so an empty list is a pass.
import { sidesOf, sights, type Side } from "../src/bench/lab/seen";
import type { Kernel } from "../src/bench/geometry";
import { restOf, type Built } from "../src/bench/machine/model";
import { harness } from "../src/bench/machine/papers/harness";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { Sim } from "../src/bench/machine/play";
import { euler, times, turned, type Engine } from "../src/bench/sim/engine";
const D = Math.PI / 180;
type Solid = { boundingBox(): { min: ArrayLike<number>; max: ArrayLike<number> }; intersect(o: Solid): Solid; volume(): number; translate(x: number, y: number, z: number): Solid };
/** One item as solids, where it stands when every joint is as it's set. */
function solid(k: Kernel, b: Built, n: number): Solid[] {
  const it = b.m.items[n], r = restOf(b.m.links)[it.link], T = times(r.turn, euler(it.turn)), at = turned(r.turn, it.at).map((v, q) => v + r.at[q]), M = (k as unknown as { m: { Mesh: new (o: object) => { merge(): void }; Manifold: new (m: object) => { transform(m: number[]): Solid } } }).m;
  return b.shapes[n].map((s) => { const mesh = new M.Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }); mesh.merge(); return new M.Manifold(mesh).transform([T[0], T[3], T[6], 0, T[1], T[4], T[7], 0, T[2], T[5], T[8], 0, at[0], at[1], at[2], 1]); });
}
/** How much of one is inside the other, mm³. */
const shared = (a: Solid[], c: Solid[]) => { let v = 0; for (const x of a) for (const y of c) { const A = x.boundingBox(), B = y.boundingBox(); if (![0, 1, 2].some((q) => A.max[q] <= B.min[q] || B.max[q] <= A.min[q])) v += x.intersect(y).volume(); } return v; };
/** Faults in the wiring, and anything bought that needs a wire and has none. */
export const wiring = (k: Kernel, e: Engine, b: Built): string[] => { const h = harness(sceneOf(k, b), e); return [...h.faults, ...h.left.map((x) => `${x} isn't wired`)]; };
/** The directions it has to see that it doesn't, and whatever its own finds say is wrong. */
export function views(b: Built, e: Engine, want: Side[]): string[] {
  const got = sidesOf(sights(b)); return [...want.filter((s) => got[s] < 0.85).map((s) => `sees only ${Math.round(got[s] * 100)}% of what's ${s}`), ...(b.m.finds?.(b, e) ?? []).filter((f) => !f.ok).map((f) => f.says)];
}
/** Pulls each battery out the way a person would and says what it hits. A small one slides out backwards; a big one lifts off its dock, its latches undone. */
export function comesOut(k: Kernel, b: Built): string[] {
  const type = (n: number) => b.m.items[n].type, all = b.m.items.map((_, n) => n), slides = all.some((n) => type(n) === "batt-cap"), lids = all.filter((n) => type(n) === (slides ? "batt-cap" : "batt-lid")), out: string[] = [];
  if (!lids.length) return ["has no battery that comes out"];
  const y = (n: number) => b.m.items[n].at[1], near = (n: number) => lids.reduce((a, l) => (Math.abs(y(l) - y(n)) < Math.abs(y(a) - y(n)) ? l : a)), /* The small one's hooks bend in as it's squeezed, so its case is left out and its cap, the widest part, stands for it. */ goes = (n: number) => (slides ? /^(batt-(cap|board|plug)|lipo-|cells-)/ : /^(batt-(lid|case|board|plug)|lipo-|cells-)/).test(type(n)), stays = all.filter((n) => !/^(batt-(lid|case|cap|board|plug)|lipo-|cells-|draw-latch)/.test(type(n)) && !type(n).startsWith("prop"));
  const still = stays.map((n) => ({ n, s: solid(k, b, n) }));
  for (const lid of lids) { const mine = all.filter((n) => goes(n) && near(n) === lid), parts = mine.map((n) => ({ n, s: solid(k, b, n) })), box = parts.flatMap((p) => p.s.map((s) => s.boundingBox())), q = slides ? 0 : 2, long = Math.max(...box.map((x) => x.max[q])) - Math.min(...box.map((x) => x.min[q])); if (mine.length < (slides ? 4 : 5)) out.push(`a battery is missing parts: it has ${mine.map(type).join(", ")}`);
    for (const f of [0.02, 0.1, 0.2, 0.35, 0.5, 0.75, 1]) for (const p of parts) { const s = p.s.map((x) => (slides ? x.translate(-long * f, 0, 0) : x.translate(0, 0, long * f))); for (const o of still) { const v = shared(s, o.s); if (v > 2) out.push(`${type(p.n)} hits ${type(o.n)} ${Math.round(f * 100)}% of the way out, by ${v.toFixed(0)} mm³`); } } }
  return out;
}
/** Swings the camera to the ends of its travel, looking for anything it touches, then flies it and sees whether its motors keep it level. */
export function swings(k: Kernel, e: Engine, b: Built): string[] {
  const { items, links } = b.m, joints = links.map((l, i) => ({ l, i })).filter(({ l }) => l.name.startsWith("camera-")), out = new Set<string>(); if (!joints.length) return ["its camera has no motors"];
  const all = items.map((_, n) => n), mine = all.filter((n) => joints.some((g) => g.i === items[n].link)), still = all.filter((n) => !mine.includes(n) && !items[n].type.startsWith("prop")).map((n) => ({ n, s: solid(k, b, n) }));
  const poses = joints.length === 3 ? [[0, 0, 0], [0, 0, 90], [0, 0, -35], [30, 0, 90], [-30, 0, -35], [0, 30, 90], [0, -30, 0], [25, 25, 45], [-25, -25, 45], [-25, 25, -30]] : [[0], [45], [90], [-30]], was = joints.map((g) => links[g.i].q);
  for (const p of poses) { joints.forEach((g, i) => { links[g.i].q = p[i] * D; }); const moved = mine.map((n) => ({ n, s: solid(k, b, n) })); for (const a of moved) for (const c of [...still, ...moved.filter((x) => x.n > a.n && items[x.n].link !== items[a.n].link)]) if (shared(a.s, c.s) > 1) out.add(`${items[a.n].type} hits ${items[c.n].type} at ${p.join(", ")}`); }
  joints.forEach((g, i) => { links[g.i].q = was[i]; });
  const s = new Sim(e, b, "field"), eye = s.eyes.find((q) => q.item.sees?.gimbal); if (!eye) return [...out, "its camera isn't on its gimbal"];
  try { s.run([{ do: "takeoff" }]); for (let i = 0; i < 160 && s.left; i++) s.go(0.05); eye.point(0, -30); s.want.x = 1; let tilt = 0, lean = 0; for (let i = 0; i < 80; i++) { if (i === 40) { s.want.x = 0; s.want.y = 1; } s.go(0.05); if (i < 20) continue; const { R } = eye.stand(s); tilt = Math.max(tilt, Math.abs(Math.asin(R[6]) / D + 30)); lean = Math.max(lean, Math.abs(Math.asin(R[7]) / D)); } /* One motor can't undo a lean to the side, which swings a camera that looks down off its line by 6° at the 35° these fly at. */ if (tilt > (joints.length === 3 ? 4 : 7)) out.add(`its camera is off by ${tilt.toFixed(1)}° in tilt while flying`); if (joints.length === 3 && lean > 2) out.add(`its camera leans ${lean.toFixed(1)}° while flying`); } finally { s.free(); }
  return [...out];
}
