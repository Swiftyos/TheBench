// Scratch: tries recipes that aren't in the list yet. R=file[:export],file..., ONLY=regex of "id way", PICS=folder, OUT=file, SAWN=1, LIT=job ids to run before the picture.
import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { crowded, shattered } from "../src/bench/lab/clash";
import { settle, type Set } from "../src/bench/machine/family";
import { assemble, cost } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { FROM, live, png, shoot } from "../src/bench/machine/shoot";
import { leans } from "../src/bench/things/rest";
import { add, euler, times, turned } from "../src/bench/sim/engine";
import { trial } from "../src/bench/studio/checks";
import type { Recipe } from "../src/bench/things";
import { papersOf } from "../src/bench/machine/papers";
import { faults, tools } from "./machineKit";
const { R = "", PICK: ONLY = process.env.ONLY, PICS, OUT, SAWN, LIT, FAST, W = "560" } = process.env;
it.runIf(R)("the recipes asked for", async () => { const { k, e } = await tools(), out: string[] = []; for (const one of R.split(",")) {
  const [file, name] = one.split(":"), t = ((await import(`../src/bench/things/recipes/${file}.ts`)) as Record<string, Recipe>)[name ?? file], LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, all: { name: string; set: Set; look: typeof LOOK }[] = [{ name: "usual", set: settle(t, {}), look: t.ready[0]?.look ?? LOOK }];
  for (const s of t.slots) { if ("pick" in s) { for (const id of Object.keys(s.pick)) if (id !== s.usual) all.push({ name: `${s.id}-${id}`, set: settle(t, { [s.id]: id }), look: LOOK }); } else if ("yes" in s) all.push({ name: `${s.id}-${!s.usual}`, set: settle(t, { [s.id]: !s.usual }), look: LOOK }); else for (const v of [s.min, s.max]) if (v !== s.usual) all.push({ name: `${s.id}-${v}`, set: settle(t, { [s.id]: v }), look: LOOK }); }
  t.ready.forEach((r, i) => all.push({ name: `ready-${i + 1}`, set: settle(t, r.set), look: r.look })); for (const extra of (process.env.SETS ?? "").split(";").filter(Boolean)) all.push({ name: extra.replace(/[^a-z0-9]+/gi, "-"), set: settle(t, Object.fromEntries(extra.split(",").map((q) => q.split("=")))), look: LOOK });
  // PAIRS=n: n mixes of choices that between them meet as many pairs of choices as they can, the same ones every time.
  if (process.env.PAIRS) { all.length = 0; let r = 12345; const dice = () => (r = (r * 16807) % 2147483647) / 2147483647, vals = (s: (typeof t.slots)[number]): unknown[] => ("pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, s.usual, s.max]), met = new Set<string>(); for (let i = 0; i < Number(process.env.PAIRS); i++) { let best: { set: Set; pairs: string[]; words: string } | null = null, gain = 0; for (let c = 0; c < 80; c++) { const set = settle(t, Object.fromEntries(t.slots.map((s) => { const v = vals(s); return [s.id, v[Math.floor(dice() * v.length)]]; })) as Set), l = Object.entries(set).map(([a, b]) => `${a}=${b}`), pairs = l.flatMap((a, n) => l.slice(n + 1).map((q) => `${a}&${q}`)), more = pairs.filter((q) => !met.has(q)).length; if (more > gain) { gain = more; best = { set, pairs, words: l.join(",") }; } } if (!best) break; best.pairs.forEach((q) => met.add(q)); all.push({ name: best.words, set: best.set, look: LOOK }); } }
  if (PICS) mkdirSync(PICS, { recursive: true });
  for (const w of all.filter((x) => !ONLY || new RegExp(ONLY).test(`${t.id} ${x.name}`))) {
    const t0 = Date.now(), say = (s: string) => out.push(`${t.id} ${w.name}: ${s}`); try {
      const m = t.build(w.set, w.look, e); m.name = t.name; const b = assemble(k, e, m), t1 = Date.now(); const shot = (x: typeof b, n: string, from: keyof typeof FROM, more = {}) => writeFileSync(`${PICS}/${t.id}-${n}.png`, png(shoot(x, { from: FROM[from], w: Number(W), h: Number(W), ...more } as Parameters<typeof shoot>[1])));
      if (PICS) { shot(b, w.name, "corner"); if (SAWN) { shot(b, `${w.name}-sawn`, "corner", { cut: true }); shot(b, `${w.name}-open`, "corner", { open: 0.6 }); shot(b, `${w.name}-back`, "back"); }
        if (LIT) { const s = new Sim(e, b); s.run(LIT === "self" ? b.m.play.self : LIT === "none" ? [] : LIT.split(",").map((d) => ({ do: d }))); for (let i = 0; i < Number(process.env.SECS ?? 4) * 20; i++) s.go(0.05); shot(b, `${w.name}-lit`, "corner", { ...live(s), from: b.m.play.view?.from ?? FROM.corner }); say(`hud ${JSON.stringify(s.brain.hud?.())}`); } }
      if (process.env.PAPERS) { const P = papersOf(b as never, { kernel: k, engine: e, ask: t.ready[0]?.ask ?? t.name, date: "2026-12-23" }); P.circuit().forEach((q, i) => writeFileSync(`${PICS}/${t.id}-${w.name}-circuit-${i}.svg`, q.draw().svg)); if (process.env.PAPERS === "all") P.drawings().forEach((q, i) => writeFileSync(`${PICS}/${t.id}-${w.name}-sheet-${i}.svg`, q.draw().svg)); }
      const t2 = Date.now(); if (!FAST) { for (const c of crowded(k, b)) say(`WRONG ${b.m.items[c.a]?.name} runs into ${b.m.items[c.b]?.name}: ${JSON.stringify(c).slice(0, 220)}`); for (const s of shattered(k, b)) say(`WRONG ${JSON.stringify(s).slice(0, 220)}`); const r = trial(e, b, { seconds: 6 }); if (r.check.state === "stop") say(`WRONG ${r.check.says}`); }
      for (const f of b.m.finds?.(b, e) ?? []) say(`${f.ok ? "ok" : "WRONG"} ${f.name}: ${f.says} (${f.value.toPrecision(3)} / ${f.limit.toPrecision(3)} ${f.unit})`); for (const f of faults(b)) say(`WRONG wiring ${f}`); for (const n of b.m.notes) say(`note ${n.level}: ${n.title}. ${n.detail}`);
      if (process.env.LOW) b.m.items.forEach((it, n) => { const l = b.rest[it.link], R = times(l.turn, euler(it.turn)), at = add(l.at, turned(l.turn, it.at)); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of b.shapes[n]) for (let i = 0; i < s.positions.length; i += 3) { const p = add(at, turned(R, [s.positions[i], s.positions[i + 1], s.positions[i + 2]])); lo = lo.map((v, q) => Math.min(v, p[q])); hi = hi.map((v, q) => Math.max(v, p[q])); } say(`item ${n} ${it.type}: ${lo.map((v) => v.toFixed(1))} to ${hi.map((v) => v.toFixed(1))}`); });
      const L = leans(b); say(`leans ${L.deg.toFixed(1)} deg, edge ${L.edge.toFixed(1)}, high ${L.high.toFixed(1)}, com ${b.com.map((v) => (v * 1000).toFixed(1))}, lo ${b.lo.map((v) => v.toFixed(1))}, hi ${b.hi.map((v) => v.toFixed(1))}`); say(`${b.m.items.length} items, ${b.kg.toFixed(3)} kg, $${cost(b).toFixed(2)}, ${b.m.steps.length} steps, size ${b.hi.map((v, i) => Math.round(v - b.lo[i])).join(" x ")}; built ${t1 - t0} ms, pictures ${t2 - t1} ms, checks ${Date.now() - t2} ms`); if (process.env.CODE) writeFileSync(`${PICS ?? "/tmp"}/${t.id}-${w.name}.py`, b.m.code["main.py"] ?? "");
    } catch (x) { say(`WRONG ${x instanceof Error ? x.stack?.split("\n").slice(0, 4).join(" | ") : x}`); }
    writeFileSync(OUT!, out.join("\n"));
  }
} }, 1500000);
