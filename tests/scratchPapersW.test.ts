import { mkdirSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { cardMd, cardSheets, portrait } from "../src/bench/machine/papers/card";
import { fullSize, sheaf, whereIs } from "../src/bench/machine/papers/fullsize";
import { laySheet, patternOf, pieceCuts, pieceSheet, layCuts, toBuy } from "../src/bench/machine/papers/pattern";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { standalone } from "../src/bench/sheet";
import { THINGS } from "../src/bench/things";
import { tools } from "./machineKit";
const OUT = `/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/${process.env.INTO ?? "pat"}`, WAYS: [string, string, Record<string, unknown>][] = [["tote", "bag", {}], ["tote-lined", "bag", { lined: true, cloth: "denim" }], ["messenger", "bag", { kind: "messenger" }], ["drawstring", "bag", { kind: "drawstring", cloth: "nylon" }], ["pouch", "bag", { kind: "pouch", cloth: "leather" }], ["fort", "cardboard", {}], ["giftbox", "papermodel", {}], ["bread", "bread", {}], ["pizza", "bread", { kind: "pizza" }]];
it("draws patterns", async () => {
  const { k, e } = await tools(); mkdirSync(OUT, { recursive: true }); const log: string[] = [];
  for (const [name, id, set] of WAYS) { if (process.env.ONLY && !process.env.ONLY.split(",").includes(name)) continue; const t = THINGS.find((x) => x.id === id)!, m = t.build(settle(t, set as never), t.ready[0].look, e); m.name = t.ready[0].name; const b = assemble(k, e, m), s = sceneOf(k, b), t0 = performance.now(), pat = patternOf(b, s.parts), su = { code: name.toUpperCase(), name: m.name, date: "2026-12-22", history: [{ rev: "A", on: "2026-12-22", what: "First draft" }] }; log.push(`${name}: ${pat.list.length} pieces, layout ${Math.round(performance.now() - t0)} ms, ${pat.lays.map((l) => `${l.name}: ${toBuy(l)}, takes ${Math.round(l.need)}, buys ${l.buy}`).join("; ")}`);
    if (m.mix) { const l = cardSheets(s, su, [{ number: "X-001", at: 1, of: 1 }], m.finds?.(b, e) ?? []); l.forEach((d) => writeFileSync(`${OUT}/${name}--${d.id}.svg`, standalone(d.svg))); writeFileSync(`${OUT}/${name}.md`, cardMd(s, { rev: "A", date: "2026-12-22", decision: "-", ask: "", findings: m.finds?.(b, e) ?? [], picture: "pictures/finished.svg" })); writeFileSync(`${OUT}/${name}--finished.svg`, standalone(portrait(s))); log.push(`  card: ${l.length} sheets`); }
    if (!pat.list.length) continue; const of = pat.list.length + pat.lays.length, t2 = performance.now(), sh = sheaf(pat), file = fullSize(pat, m.name, sh); writeFileSync(`${OUT}/${name}.pdf`, file); log.push(`  full size: ${sh.pages.length + 1} pages, ${file.length} bytes, ${Math.round(performance.now() - t2)} ms`); pat.list.forEach((q, i) => { const t1 = performance.now(); try { const d = pieceSheet(q, pat, s, su, { number: `X-${String(i + 1).padStart(3, "0")}`, at: i + 1, of }, whereIs(q, sh)); writeFileSync(`${OUT}/${name}--piece-${q.no}.svg`, standalone(d.svg)); log.push(`  piece ${q.no} ${q.f.name} ${Math.round(q.pose.w)} x ${Math.round(q.pose.h)}: ${Math.round(performance.now() - t1)} ms`); } catch (x) { log.push(`  piece ${q.no} FAILED ${(x as Error).message}`); } for (const [f, c] of Object.entries(pieceCuts(q))) writeFileSync(`${OUT}/${name}--${f.replace("/", "-")}`, c); });
    pat.lays.forEach((l, i) => { try { const d = laySheet(l, i, su, { number: `X-C0${i + 1}`, at: i + 1, of }); writeFileSync(`${OUT}/${name}--layout-${i + 1}.svg`, standalone(d.svg)); } catch (x) { log.push(`  layout ${i + 1} FAILED ${(x as Error).message}`); } for (const [f, c] of Object.entries(layCuts(l, i))) writeFileSync(`${OUT}/${name}--${f.replace("/", "-")}`, c); }); }
  writeFileSync(`${OUT}/log.txt`, log.join("\n"));
}, 200000);
