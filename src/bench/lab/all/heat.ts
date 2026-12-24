// How warm every part gets, all at once. Whatever wastes power is a source, heat creeps through what each part is made of, air shut inside carries it across, and the outside gives it to the room. The engine works out where it all settles.
import type { Built } from "../../machine/model";
import { pull } from "../../machine/power";
import { STUFF } from "../../machine/stuff";
import { turned, type Engine, type Vec } from "../../sim/engine";
import { BLOWN, carries, FILM, OUT, STILL } from "../heat";
import { bodyOf, joined, silent } from "./body";
import { nice, type Case, type Whole } from "./shown";
import { short } from "../../machine/short";

/** How well heat creeps through things, W/m per degree. Round numbers from any heat-transfer textbook: how a thing is printed or glued changes its own number more than the choice of table does. */
const CREEPS: [RegExp, number][] = [[/^copper$/, 390], [/^(al|extrusion)$/, 170], [/^brass$/, 115], [/^steel$/, 50], [/^pewter$/, 50], [/^stainless$/, 16], [/^(stone|concrete|brick|firebrick|porcelain|clay)$/, 1.2], [/^glass$/, 1], [/^carbon/, 1], [/^plaster$/, 0.4], [/^(ply|mdf|pine|oak|walnut|bamboo|softwood|cedar)$/, 0.14], [/^(epp|balsa|cork|felt|fleece|sheeted)$/, 0.045], [/./, 0.2]];
/** Boards, motors and packs are copper, steel and plastic packed together. */ const BOUGHT = 3;
/** Heat it takes to warm a kilogram by a degree, J: plastics and wood, metals, and bought things that are some of each. Round numbers again. */ const TAKES = (mat?: string) => (!mat ? 900 : /^(al|extrusion)$/.test(mat) ? 900 : /^(steel|stainless|brass|copper|pewter)$/.test(mat) ? 450 : /^(glass|stone|concrete|brick|firebrick|porcelain|clay|plaster)$/.test(mat) ? 850 : 1500);
const creeps = (mat?: string) => (mat ? CREEPS.find(([r]) => r.test(mat))![1] : BOUGHT), ROOM = 25, G = 9.81;
export type Source = { item: number; w: number; /** °C it may reach, where somebody says. */ max?: number; from: string };

const two = (s: string) => s.toLowerCase().split(/[ ,]+/).slice(0, 2).join(" ");
/** Everything in it that makes heat, as far as anybody says how much. */
export function sources(e: Engine, b: Built): { list: Source[]; /** Boards that run but nobody says how many watts they waste. */ unsaid: string[] } {
  const list: Source[] = [], items = b.m.items, add = (item: number, w: number, from: string, max?: number) => { if (item < 0 || !(w > 0)) return; const had = list.find((s) => s.item === item); if (had) { had.w = Math.max(had.w, w); had.max ??= max; } else list.push({ item, w, from, max }); };
  const packAt = (i: number) => { const n = b.m.packs[i]?.name; return n ? items.findIndex((x) => x.name === n || x.name.startsWith(n)) : -1; };
  for (const t of b.m.tests) if (t.kind === "warm") for (const w of t.watts) add(w.name === "battery" ? packAt(0) : items.findIndex((x) => x.name === w.name), w.w, "Heat inside the case", w.max);
  // Motors that turn a propeller, holding it up in the air.
  const up = b.m.rotors.filter((r) => !r.table && turned(b.rest[r.link].turn, r.axis)[2] > 0.7); let drawn = 0;
  if (up.length && up.length === b.m.rotors.length) for (const r of up) {
    const m = turned(b.rest[r.link].turn, r.at), at = [0, 1, 2].map((k) => m[k] + b.rest[r.link].at[k]); let best = -1, far = Infinity; items.forEach((x, i) => { if (!/motor/.test(x.type) || /mount/.test(x.type)) return; const p = turned(b.rest[x.link].turn, x.at), d = Math.hypot(...[0, 1, 2].map((k) => p[k] + b.rest[x.link].at[k] - at[k])); if (d < far) { far = d; best = i; } });
    const s = pull(e, r.prop, r, (b.kg * G) / up.length); drawn += s.watts; add(best, s.volts * s.amps - s.torque * 2 * Math.PI * s.n, "Its propeller holding it up"); const esc = items.findIndex((x) => /speed controller/i.test(x.name)); if (esc >= 0) { const w = s.watts - s.volts * s.amps, had = list.find((q) => q.item === esc); if (had) had.w += w; else add(esc, w, "Feeding the motors"); }
  }
  // Joints. A robot on the level puts nothing back into the world, so what its motors draw all ends up as warmth in them.
  const uses = b.m.facts.find((f) => f.id === "watts" && f.unit === "W")?.value ?? 0, turns = items.flatMap((x, i) => (/^(servo|gear-?motor|motor|stepper|nema)/.test(x.type) ? [i] : [])), rest = uses - list.reduce((a, s) => a + s.w, 0);
  if (!up.length && turns.length && rest > 0.1) for (const i of turns) add(i, rest / turns.length, "Its share of what the motors draw");
  if (drawn) { const p = b.m.packs[0], i = p ? drawn / (p.cells * 3.7) : 0; if (p) add(packAt(0), i * i * p.ohm, "Giving all that current"); }
  const unsaid = [...new Set(b.m.comps.filter((c) => c.kind === "module" || c.kind === "MCU").map((c) => c.part).filter((n) => !list.some((s) => two(items[s.item].name) === two(n))))]; return { list: list.sort((a, c) => c.w - a.w), unsaid };
}
/** How long a full battery runs it, minutes. Null for something that's plugged in. */
const lasts = (b: Built) => (b.m.packs.length ? b.m.facts.find((f) => f.id === "minutes" && f.unit === "min")?.value ?? null : null);
export function heatCases(e: Engine, b: Built): Case[] {
  if (b.m.mix) return []; const { list } = sources(e, b); if (!list.length) return []; const all = watts(list.reduce((a, s) => a + s.w, 0)), time = lasts(b), flies = b.m.rotors.length > 0 && list.some((s) => /propeller/.test(s.from));
  return [...(time ? [{ id: "run", name: "At the end of a battery", says: `${flies ? "Hovering" : "Running"} for ${Math.round(time)} minutes, letting go ${all}, in a ${ROOM} °C room` }] : []), { id: "forever", name: "Left running", says: `Letting go ${all} until it stops getting warmer, in a ${ROOM} °C room` }];
}
const watts = (w: number) => `${w >= 10 ? Math.round(w) : w.toFixed(1)} W`;

export function heatAll(e: Engine, b: Built, id: string, o: { most?: number; only?: (s: Source) => boolean; tell?: (share: number, says: string) => void } = {}): Whole {
  const { most = 3e4, tell = () => {} } = o; tell(0.05, "Finding what gets warm"); const { list: every, unsaid } = sources(e, b), list = every.filter(o.only ?? (() => true)), time = id === "forever" ? null : lasts(b); if (!list.length) throw new Error("Nothing in it makes any heat."); const turn = /^prop-/, body = bodyOf(e, b, most, (i) => !b.m.items[i].own && !turn.test(b.m.items[i].type)); joined(body);
  const { room, share, of } = body, { n, h, lo } = room, [X, Y, Z] = n, P = X * Y, N = share.length, m = h / 1000, open = new Uint8Array(N), todo = new Int32Array(N); let k = 0;
  // Air the room can get at. It doesn't go through gaps under three cubes wide, so a box with a few holes in it still counts as shut.
  const touches = (c: number, f: (o: number) => boolean) => { const x = c % X, y = Math.floor(c / X) % Y, z = Math.floor(c / P); return (x > 0 && f(c - 1)) || (x < X - 1 && f(c + 1)) || (y > 0 && f(c - X)) || (y < Y - 1 && f(c + X)) || (z > 0 && f(c - P)) || (z < Z - 1 && f(c + P)); }, clear = new Uint8Array(N); for (let c = 0; c < N; c++) clear[c] = share[c] || touches(c, (q) => share[q] > 0) ? 0 : 1;
  const visit = (q: number) => { if (clear[q] && !open[q]) { open[q] = 1; todo[k++] = q; } return false; }; for (let c = 0; c < N; c++) { const x = c % X, y = Math.floor(c / X) % Y, z = Math.floor(c / P); if (!x || !y || !z || x === X - 1 || y === Y - 1 || z === Z - 1) { if (!share[c]) { open[c] = 1; todo[k++] = c; } } } for (let g = 0; g < k; g++) touches(todo[g], visit); const wide = k; for (let g = 0; g < wide; g++) touches(todo[g], (q) => { if (!share[q] && !open[q]) { open[q] = 1; todo[k++] = q; } return false; });
  // Air shut in stirs itself, so it's one warmth all through: the box's own study finds the same to within a few degrees. Every face that looks into it gives heat to it or takes some back, through the slow film of air on it.
  const hot = new Set(list.map((s) => s.item)), thru = new Float64Array(N), put = new Float64Array(N), sink = new Float64Array(N), into = new Float64Array(N), cubes = list.map(() => 0), place = new Map(list.map((s, i) => [s.item, i])), blown = b.m.rotors.length > 0 && list.some((s) => /propeller/.test(s.from)), skin = blown ? BLOWN : OUT, /** The film the engine puts on every open face: thinner than any here, so that making up the rest only ever adds. */ least = 0.5;
  // Cubes get the size of a skin wrong: a quarter too much on a tube, about right on a flat board. So each part's is put right by its own real skin.
  const seen = b.m.items.map(() => 0); for (let c = 0; c < N; c++) { const i = of[c]; if (i >= 0) touches(c, (q) => { if (of[q] !== i) seen[i]++; return false; }); } const true1 = seen.map((k2, i) => (k2 ? Math.min(1.3, Math.max(0.4, b.bulk[i].area / (k2 * h * h))) : 1));
  for (let c = 0; c < N; c++) { if (!share[c]) continue; const i = of[c], s = place.get(i), r = i >= 0 ? true1[i] : 1; thru[c] = Math.max(0.03, share[c] * (i >= 0 ? creeps(b.m.items[i].mat) : 0.2)); if (s !== undefined) cubes[s] += share[c]; touches(c, (q) => { if (share[q]) return false; const shut = !open[q], want = (shut ? (hot.has(i) ? STILL : FILM) : skin) * r; /* What a face passes through its film and half its cube, less what the engine's own film passes. */ const deep = m / (2 * thru[c]), passes = (m * m) / (1 / want + deep); sink[c] += passes - (m * m) / (1 / least + deep); if (shut) into[c] += passes; return false; }); }
  for (let c = 0; c < N; c++) { const s = place.get(of[c]); if (share[c] && s !== undefined) put[c] = (list[s].w * share[c]) / cubes[s]; }
  const vent = b.m.tests.find((t) => t.kind === "warm"), airs = vent && vent.kind === "warm" ? carries(vent.vent, !!vent.blown) : 0, boxed = into.some((v) => v > 0); let inside = 0;
  /** One go of the engine, then what the shut-in air must be for as much heat to go into it as comes out. */
  const go = (w: Float64Array, off: Float64Array) => { const t0 = e.warm(n, m, least, thru, w, off); if (!boxed) return t0; const t1 = e.warm(n, m, least, thru, into, off); let gives = 0, holds = airs; for (let c = 0; c < N; c++) if (into[c]) { gives += into[c] * t0[c]; holds += into[c] * (1 - t1[c]); } inside = gives / Math.max(1e-9, holds); return t0.map((v, c) => v + inside * t1[c]); };
  tell(0.35, "Letting it warm up"); let rise: Float64Array = new Float64Array(N);
  if (time) {
    // A battery runs out before something heavy has warmed right through, so it's followed in time: short steps first, then longer. In each one, what's needed to warm the cubes comes off like heat carried away.
    const full = b.m.items.map(() => 0), holds = new Float64Array(N); for (let c = 0; c < N; c++) if (of[c] >= 0) full[of[c]] += share[c]; for (let c = 0; c < N; c++) { const i = of[c]; holds[c] = i >= 0 ? (b.bulk[i].kg * TAKES(b.m.items[i].mat) * share[c]) / full[i] : 0; }
    const STEP = [0.04, 0.1, 0.2, 0.3, 0.36]; STEP.forEach((s, i) => { const k2 = s * time * 60; tell(0.35 + (0.5 * i) / STEP.length, "Letting it warm up"); rise = go(put.map((w, c) => w + (holds[c] / k2) * rise[c]), sink.map((w, c) => w + holds[c] / k2)); });
  } else rise = go(put, sink); tell(0.9, "Colouring it in");
  const A = X + 1, B = Y + 1, values = new Float32Array(A * B * (Z + 1)).fill(NaN); for (let z = 0, q = 0; z <= Z; z++) for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++, q++) { let sum = 0, all = 0; for (let g = 0; g < 8; g++) { const i = x - (g & 1), j = y - ((g >> 1) & 1), l = z - (g >> 2); if (i < 0 || j < 0 || l < 0 || i >= X || j >= Y || l >= Z) continue; const c = i + X * (j + Y * l); if (share[c]) { sum += rise[c] * share[c]; all += share[c]; } } if (all) values[q] = ROOM + sum / all; }
  const top = new Map<number, { v: number; at: Vec }>(); for (let c = 0; c < N; c++) { const i = of[c]; if (i < 0) continue; const v = ROOM + rise[c], had = top.get(i); if (!had || v > had.v) top.set(i, { v, at: [lo[0] + ((c % X) + 0.5) * h, lo[1] + ((Math.floor(c / X) % Y) + 0.5) * h, lo[2] + (Math.floor(c / P) + 0.5) * h] }); }
  const lost = list.filter((_, i) => !cubes[i]), each = [...top].map(([item, t]) => ({ item, ...t })).sort((a, c) => c.v - a.v), w = each[0], name = (i: number) => short(b.m.items[i].name), low = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Raspberry|Feetech|Jetson)/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s), over = each.map((x) => { const s = b.m.items[x.item], max = list.find((q) => q.item === x.item)?.max ?? (s.mat ? STUFF[s.mat].hot : Infinity); return { ...x, max }; }).filter((x) => x.v > x.max), hi = ROOM + Math.max(5, nice((w?.v ?? ROOM) - ROOM)), all = list.reduce((a, s) => a + s.w, 0);
  return { lens: "heat", case: time ? "run" : "forever", room, values, lo: ROOM, hi, unit: "°C", name: "How warm it gets", bare: silent(b, { room, values }, (i) => top.has(i)), each, says: `The ${low(name(w.item))} gets hottest: about ${Math.round(w.v)} °C, in a ${ROOM} °C room.`, ...(over.length ? { does: `The ${low(name(over[0].item))} is made for up to ${Math.round(over[0].max)} °C, and this quick look puts it ${over[0].v - over[0].max < 2 ? "right at" : "over"} that.${vent ? " It counts everything that gets warm, motors too. The check of the inside counts only what's in there." : ""} More air round it would help.` } : {}),
    how: `${body.count.toLocaleString("en-GB")} cubes of ${h.toFixed(1)} mm, ${time ? `followed for the ${Math.round(time)} minutes a battery lasts` : "once it has stopped getting warmer"}`, sums: [["Heat let go", watts(all)], ...(list.slice(0, 8).map((s) => [`${name(s.item)}`, `${s.w >= 1 ? s.w.toFixed(1) : s.w.toFixed(2)} W. ${s.from}`]) as [string, string][]), ...(boxed ? ([["Air shut inside", `${Math.round(ROOM + inside)} °C`]] as [string, string][]) : []), ...(b.m.tests.some((t) => t.kind === "warm") ? ([["Slots or a fan", airs ? `carry off ${airs.toFixed(2)} W a degree` : "None"]] as [string, string][]) : [])],
    limits: `Still air${blown ? ", but for what the propellers blow" : ""}, out of the sun. How well each thing carries heat is a textbook's round number, so read it as within a third or so.${unsaid.length ? ` Nobody says what these waste, so they count as cold: ${unsaid.slice(0, 4).join(", ")}${unsaid.length > 4 ? ` and ${unsaid.length - 4} more` : ""}.` : ""}${lost.length ? " Some sources are too small for its cubes and are left out." : ""}` };
}
