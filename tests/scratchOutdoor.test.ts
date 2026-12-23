// Scratch: builds one of my recipes in the ways a file asks for and writes down what it says. Not kept.
import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { crowded, shattered } from "../src/bench/lab/clash";
import { assemble, cost, rows, type Built } from "../src/bench/machine/model";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { hullOf, leans, points } from "../src/bench/things/rest";
import { Sim } from "../src/bench/machine/play";
import { trial } from "../src/bench/studio/checks";
import { OUTDOOR as THINGS } from "../src/bench/things/recipes/outdoor";
import { tools } from "./machineKit";

function whole(b: Built): string[] {
  const m = b.m, out: string[] = [];
  for (const s of m.steps) out.push(`  # ${s.title}: ${s.text}`);
  for (const n of m.notes) out.push(`  ! ${n.level} ${n.title}: ${n.detail}`);
  for (const n of m.facts) out.push(`  = ${n.label}: ${n.value} ${n.unit}`);
  for (const r of rows(b)) out.push(`  - ${r.qty} × ${r.name} | ${r.size ?? ""} | ${m.items.find((i) => i.type === r.type)?.fix ?? "NO FIX"} | $${r.price.toFixed(0)}, ${(r.kg * r.qty).toFixed(1)} kg`);
  for (const x of m.extras) out.push(`  + ${x.qty} × ${x.name} $${x.price} (${x.why})`);
  return out;
}

it.runIf(process.env.JOB)("says", async () => {
  const { k, e } = await tools(), out: string[] = [], job = JSON.parse(readFileSync(process.env.JOB!, "utf8")) as { id: string; sets: Record<string, unknown>[]; full?: boolean }, t = THINGS.find((x) => x.id === job.id)!;
  for (const raw of job.sets) {
    const set = settle(t, raw); out.push("", `==== ${JSON.stringify(set)}`);
    try {
      const m = t.build(set, { color: "#b9a06a", accent: "#ff501d", label: "TEST" }, e), b = assemble(k, e, m), t0 = Date.now(), f = m.finds?.(b, e) ?? [];
      out.push(`${b.kg.toFixed(1)} kg, $${cost(b).toFixed(0)}, checks took ${Date.now() - t0} ms, ${m.items.length} items`);
      for (const q of f) { out.push(`${q.ok ? " ok " : "BAD "} ${q.name}: ${q.says}`); if (job.full) out.push(`        ${(q.sums ?? []).map((s) => s.join(": ")).join(" | ")}`); }
      if (process.env.FEET) { const all = points(b), low = Math.min(...all.map((p) => p[2])); out.push(`com ${b.com.map((v) => (v * 1000).toFixed(0))} lo ${b.lo.map((v) => v.toFixed(1))} hi ${b.hi.map((v) => v.toFixed(0))} leans ${JSON.stringify(leans(b))}`, `stands on ${JSON.stringify(hullOf(all.filter((p) => p[2] < low + 0.6).map((p) => [p[0], p[1]])).map((p) => p.map(Math.round)))}`, `feet ${m.feet.length} ${JSON.stringify(m.feet.slice(0, 14).map((f) => f.at.map((v) => Math.round(v * 10) / 10)))}`, JSON.stringify(trial(e, b, { seconds: 6 }).check)); const q = new Sim(e, b); q.run(b.m.play.self); const line: string[] = []; for (let i = 0; i < 16; i++) { q.go(0.02); line.push(`${q.w.t.toFixed(3)}: z ${(q.at[2] * 1000).toFixed(1)} tilt ${((Math.acos(Math.min(1, q.turn[8])) * 180) / Math.PI).toFixed(1)}`); } q.free(); out.push(line.join(" | ")); }
      if (job.full) out.push(...whole(b));
    } catch (x) { out.push(x instanceof Error ? x.stack!.split("\n").slice(0, 6).join("\n") : String(x)); }
  }
  writeFileSync(process.env.OUT!, out.join("\n"));
}, 120000);

// Every kind with every other choice and both ends of every number, since the shared test only changes one thing at a time from the usual one.
// Several recipes with ; between them. What each kind says goes in words-id.txt.
for (const one of (process.env.COMBO ?? "").split(";").filter(Boolean)) it(`every kind with every other choice: ${one}`, async () => {
  const { k, e } = await tools(), out: string[] = [], [id, by = "kind", only] = one.split("|"), t = THINGS.find((x) => x.id === id)!, main = t.slots.find((s) => s.id === by)!, kinds = Object.keys((main as { pick: Record<string, string> }).pick).filter((q) => !only || only.split(",").includes(q)), seen = new Set<string>(), words: string[] = [], t0 = Date.now(); let n = 0, tight = "";
  const save = () => writeFileSync(`${process.env.OUT!}/combo-${id}.txt`, [`${n} ways, ${out.length} wrong, ${Math.round((Date.now() - t0) / 1000)} s`, ...out, "", "Close to a limit:", tight].join("\n"));
  for (const kind of kinds) for (const s of [main, ...t.slots.filter((x) => x.id !== by)]) for (const v of s === main ? [kind] : "pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, (s.min + s.max) / 2, s.max]) {
    const set = settle(t, { [by]: kind, [s.id]: v }), key = JSON.stringify(set); if (seen.has(key)) continue; seen.add(key); n++; const name = `${kind}${s === main ? "" : `-${s.id}-${v}`}`;
    try {
      const m = t.build(set, { color: "#b9a06a", accent: "#ff501d", label: "TEST" }, e), b: Built = assemble(k, e, m), say = (i: number) => `${m.items[i].type} (${m.items[i].name})`;
      if (process.env.PICS && (process.env.PICS_ALL || s === main || "pick" in s)) { writeFileSync(`${process.env.PICS}/${id}--${name}.png`, png(shoot(b, { from: FROM.corner, w: 640, h: 640 } as Parameters<typeof shoot>[1]))); }
      for (const c of crowded(k, b).slice(0, 4)) out.push(`${name}: ${say(c.a)} and ${say(c.b)} share ${c.mm3.toFixed(0)} mm3, ${c.deep.toFixed(1)} deep, at ${c.lo.map((x) => x.toFixed(0))} to ${c.hi.map((x) => x.toFixed(0))}`);
      for (const c of shattered(k, b)) out.push(`${name}: ${say(c.i)} is in ${c.bits.length + 1} pieces, one ${JSON.stringify(c.bits[0]).slice(0, 160)}`);
      const finds = m.finds?.(b, e) ?? []; for (const f of finds) { const room = f.better === "more" ? f.value / f.limit : f.limit / f.value; if (!f.ok) out.push(`${name}: ${f.name}: ${f.says}`); else if (room < 1.12) tight += `${name}: ${f.name} has only ${room.toFixed(2)}\n`; }
      for (const q of m.notes) if (q.level === "stop") out.push(`${name}: stop ${q.title}`); const r = trial(e, b, { seconds: 6 }); if (r.check.state === "stop") out.push(`${name}: ${r.check.says}`);
      if (s === main) { words.push("", `==== ${name} ${JSON.stringify(set)}`, `${b.kg.toFixed(1)} kg, $${cost(b).toFixed(0)}, ${m.items.length} items, ${b.lo.map((x) => x.toFixed(0))} to ${b.hi.map((x) => x.toFixed(0))}`, ...finds.map((q) => `${q.ok ? " ok " : "BAD "} ${q.name}: ${q.says}`), ...whole(b)); writeFileSync(`${process.env.OUT!}/words-${id}.txt`, words.join("\n")); }
    } catch (x) { out.push(`${name}: ${x instanceof Error ? x.stack!.split("\n").slice(0, 3).join(" ") : x}`); }
    if (n % 6 === 0) save();
  }
  save();
}, 900000);

// Pictures from any side: [{ id, set, name, from?, close?, cut?, w?, h?, look? }].
it.runIf(process.env.SHOT)("takes pictures", async () => {
  const { k, e } = await tools(), job = JSON.parse(readFileSync(process.env.SHOT!, "utf8")) as { id: string; set: Record<string, unknown>; name: string; from?: [number, number, number]; close?: number | string; cut?: number; w?: number; h?: number; look?: { color: string; accent: string; label: string } }[];
  for (const q of job) { const t = THINGS.find((x) => x.id === q.id)!, m = t.build(settle(t, q.set), q.look ?? { color: "#b9a06a", accent: "#ff501d", label: "TEST" }, e), b = assemble(k, e, m), own = (m as unknown as { play?: { from?: [number, number, number] } }).play?.from; writeFileSync(`${process.env.PICS}/${q.name}.png`, png(shoot(b, { from: q.from ?? own ?? FROM.corner, w: q.w ?? 800, h: q.h ?? 800, close: q.close, cut: q.cut, snug: true } as Parameters<typeof shoot>[1]))); }
}, 300000);
