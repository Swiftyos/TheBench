// What every search for a fit works from.
import type { Built } from "../../machine/model";
import { add, clamp, dot, len, mul, sub, type Mat, type Vec } from "../../sim/engine";
import { type What, holds, wayOf } from "./sizes";
import { type Size, type Chain, type Fix, type Stack, stack } from "./chains";
import { type Verdict, type Mesh, spotOf, col, meshOf, reachOf, inside, neck, type Goes, SCREWED, plain, type Look, type Told, type Row } from "./shapes";

/** What every search works from: the parts, their shapes, and `put`, which judges a fit and folds it in with others like it. */
export function beginWalk(b: Built, o: Look) {
  const { items } = b.m, meshes = new Map<string, Mesh>(), mesh = (n: number, bits?: number[]) => { const k = `${n}:${bits ?? ""}`; let m = meshes.get(k); if (!m) meshes.set(k, (m = meshOf(b, n, bits))); return m; };
  const out = new Map<string, Row>(), made = items.flatMap((i, n) => (i.how !== "buy" && i.how !== "sew" && !i.own ? [n] : [])), words = [...b.m.steps.map((s) => s.text), ...b.m.extras.map((x) => x.name), ...items.map((i) => i.note ?? "")].join(" "), named = new Set([...words.matchAll(SCREWED)].map((x) => Number(x[1])));
  /** Judges one fit and folds it in with others just like it. `as` settles it whatever the sizes say, with `told` for the number behind it. */
  const put = (what: string, a: number, c: number | undefined, chain: Chain, x: { spin?: boolean; sand?: number; as?: Verdict; told?: Told; say?: string; more?: string[]; /** All of them on one row, whichever parts they join. */ fold?: boolean; /** Something else holds it, so being loose in here is no fault. */ held?: boolean; cures?: Fix[]; todo?: (v: Verdict, st: Stack) => string | undefined } = {}) => {
    const st = stack(chain, { tries: 0 }), { least = 0, most = Infinity } = chain, far = 1.645 * st.sd, jam = st.mean - far < least;
    const verdict: Verdict = x.as ?? (x.spin ? (st.mean < Math.min(0, least) ? "hits" : jam ? "may rub" : "turns freely") : st.mean < least - (x.sand ?? 0.4) ? "won't go" : jam ? "needs sanding" : st.mean + far > most ? "rattles" : "goes in by hand"); if (x.held && verdict === "rattles") return;
    const key = [what, ...(x.fold ? [] : [plain(items[a]), c === undefined ? "" : plain(items[c])]), x.told ? "" : x.spin ? Math.round(st.gap) : st.gap.toFixed(1), verdict].join("|"), had = out.get(key), at = [items[a].key, ...(c === undefined ? [] : [items[c].key]), ...(x.more ?? [])]; if (had) { had.count++; if (x.fold && c !== undefined && had.b !== items[c].name) had.b = ""; if (x.told && had.told && x.told.better === "less" && x.told.value > had.told.value) { had.told = x.told; had.say = x.say; } for (const k of at) if (!had.items.includes(k)) had.items.push(k); return; }
    out.set(key, { what, a: items[a].name, b: c === undefined ? "" : items[c].name, count: 1, drawn: st.gap, likely: [st.mean - far, st.mean + far], verdict, tight: x.as === "won't go" || x.as === "needs sanding" ? 1 : st.short, loose: x.as === "rattles" ? 1 : x.as ? 0 : st.long, todo: x.todo?.(verdict, st), items: at, chain, spin: x.spin, say: x.say, told: x.told, cures: x.cures });
  };
  // Two prints off one machine share its scale error, so between them only the scatter counts.
  const land = (n: number, mm: number, what: What, twin = false) => { const w = wayOf(items[n]), h = holds(w, mm, what, o.printer); return twin && w === "print" ? { off: h.off, give: Math.min(h.give, what === "pocket" ? 0.15 : 0.2) } : h; };
  const small = (m: Mesh) => clamp(Math.min(...[0, 1, 2].map((k) => m.hi[k] - m.lo[k])) / 6, 0.6, 5), foam = (n: number) => items[n].mat === "epp" || items[n].mat === "sheeted", same = (a: number, c: number) => items[a].link === items[c].link;
  const GONE: Size = { name: "what's there now", mm: 0, way: 1, plus: 0.1 };
  /** What has to fit: the piece that goes through, if it has a rim, or else the body. */
  const bodyOf = (a: number, g: Goes) => { const slim = g.through ? neck(items[a].bits[g.bit].s) : undefined; return slim ? meshOf(b, a, [g.bit], slim) : mesh(a, [g.bit]); };
  /** Three or more thin ribs standing inside a printed bearing seat: they crush to fit, so the hole's own size hardly matters. */
  const ribbed = (C: Mesh, m: Mesh, R: Mat, r: number) => { const reach = [0, 1, 2].map((k) => reachOf(m, col(R, k))), wide = reach.map(([lo, hi]) => hi - lo), k = wide.indexOf(Math.min(...wide)), u = col(R, (k + 1) % 3), v = col(R, (k + 2) % 3), mid = [0, 1, 2].reduce<Vec>((s, q) => add(s, mul(col(R, q), (reach[q][0] + reach[q][1]) / 2)), [0, 0, 0]), hit = (d: number, far: number) => inside(C, add(mid, add(mul(u, Math.cos((d * Math.PI) / 180) * far), mul(v, Math.sin((d * Math.PI) / 180) * far)))), on = Array.from({ length: 360 }, (_, d) => hit(d, r + 0.03)), runs = on.filter((x, d) => x && !on[(d + 359) % 360]).length; return runs >= 3 && runs <= 8 && on.filter(Boolean).length < runs * 9; };
  // Bought parts in what was made to hold them.
  const boxed = new Set<number>();
  const servoOn = (link: number, l: Built["m"]["links"][number], u: Vec) => items.findIndex((i) => i.link === l.parent && /^servo-/.test(i.type) && Math.abs(dot(col(spotOf(b, i).R, 2), u)) > 0.999 && len(sub(spotOf(b, i).t, b.rest[link].at)) < 3);
  // What stands under the boards and the battery: spacers with room for them, or thin air.
  const spacer = Number(/(\d+(?:\.\d+)?) mm spacers/.exec(words)?.[1] ?? NaN), lid = made.find((n) => items[n].type === "lid"), body = made.find((n) => items[n].type === "body"), hang: { a: number; under: number }[] = [];
  return { b, items, mesh, out, made, words, named, put, land, small, foam, same, GONE, bodyOf, ribbed, boxed, servoOn, spacer, lid, body, hang };
}
export type Walk = ReturnType<typeof beginWalk>;
