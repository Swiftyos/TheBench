// A contact sheet for reviewing machines by eye: ?f=drone&n=0&run=6,12&place=field  (dev only, never built)
import wasmUrl from "manifold-3d/manifold.wasm?url";
import engineUrl from "../../src/bench/sim/engine.wasm?url";
import { loadKernel } from "../../src/bench/geometry";
import { FAMILIES } from "../../src/bench/machine";
import { settle } from "../../src/bench/machine/family";
import { assemble, Maker } from "../../src/bench/machine/model";
import { box } from "../../src/bench/machine/solid";
import { Sim } from "../../src/bench/machine/play";
import { MachineView } from "../../src/bench/machine/view";
import { Engine } from "../../src/bench/sim/engine";
import { COLORS } from "../../src/bench/spec";
import { compose, construct } from "../../src/bench/machine/blocks/compose";
const q = new URLSearchParams(location.search), out = document.getElementById("out")!, sheet = document.getElementById("sheet") as HTMLCanvasElement;
try {
  const [k, e] = await Promise.all([loadKernel(wasmUrl), Engine.load(engineUrl)]), jobs = q.has("a") ? (JSON.parse(q.get("a")!) as unknown[]).map((x) => "@" + JSON.stringify(x)) : (q.get("f") ?? "drone").split(","), W = Number(q.get("w") ?? 620), H = Number(q.get("h") ?? 440), runs = (q.get("run") ?? "").split(",").filter(Boolean).map(Number), cols = Number(q.get("cols") ?? 1 + (q.has("open") ? 1 : 0) + (q.has("from") ? 1 : 0) + runs.length), g = sheet.getContext("2d")!, view = new MachineView(document.getElementById("host")!, k, { still: true }), pics: [string, string][] = [];
  // One plain cube, to read the page's own colours off. tests/benchShoot.test.ts holds the other renderer to them.
  if (q.has("cube")) { const m = new Maker("cube", "Cube", "#ff501d", "#ff501d", { places: ["bench"], start: () => ({ at: [0, 0, 0] }), dt: 0.001, every: 1, sticks: [], skills: [], hint: "", self: [], brain: () => ({ tick() {} }) }), l = m.link("body"); m.made(l, "cube", "Cube", box(100, 100, 100, [0, 0, 0]), "petg", { color: "#ff501d" }); view.resize(400, 400); view.show(assemble(k, e, m.m)); view.draw(); const im = new Image(); im.src = view.picture(400, 400); await im.decode(); sheet.width = sheet.height = 400; g.drawImage(im, 0, 0); out.textContent = JSON.stringify([[200, 120], [130, 260], [270, 260]].map(([x, y]) => [...g.getImageData(x, y, 1, 1).data])); document.title = "done"; throw 0; }
  for (const j of jobs) { const ans = j[0] === "@" ? { name: "Test", look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, extras: [], ...JSON.parse(j.slice(1)) } : null, [id, n = "0"] = ans ? ["drone"] : j.split(":"), f = FAMILIES[id], r = ans ? { ...f.ready[0], name: ans.name } : f.ready[Number(n)], look = { ...r.look, color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent }, set = settle(f, { ...r.set, ...(q.has("set") ? JSON.parse(q.get("set")!) : {}) }), b = ans ? construct(k, e, compose(ans)) : assemble(k, e, f.build(set, look, e));
    view.resize(W, H); view.show(b); if (q.has("tight")) view.aim(b.m.play.view?.from ?? [1, -0.95, 0.62], Number(q.get("tight"))); view.draw(); pics.push([`${r.name}  ${b.kg.toFixed(2)} kg`, view.picture(W, H)]); if (q.has("from")) { view.aim(q.get("from")!.split(",").map(Number) as [number, number, number]); pics.push(["other side", view.picture(W, H)]); }
    if (q.has("open")) { view.setOpen(1); for (let i = 0; i < 40; i++) view.draw(0.05); view.aim(b.m.play.view?.from ?? [1, -0.95, 0.62], 1.7); pics.push(["apart", view.picture(W, H)]); }
    if (runs.length) { const s = new Sim(e, b, q.get("place") ?? undefined); view.resize(W, H); view.enter(s); s.run(q.has("do") ? JSON.parse(q.get("do")!) : b.m.play.self); const at = s.w.t; for (const t of runs) { while (s.w.t - at < t && !s.broke) { s.go(0.05); view.draw(0.05); } pics.push([`${t} s  ${s.broke || s.doing}  ${(s.brain.hud?.() ?? []).map((h) => h.join(" ")).join("  ")}`, view.picture(W, H)]); } s.free(); } }
  sheet.width = cols * W; sheet.height = Math.ceil(pics.length / cols) * (H + 18); g.fillStyle = "#efe9d8"; g.fillRect(0, 0, sheet.width, sheet.height); await Promise.all(pics.map(([t, u], i) => new Promise<void>((go) => { const im = new Image(); im.onload = () => { const x = (i % cols) * W, y = Math.floor(i / cols) * (H + 18); g.drawImage(im, x, y); g.fillStyle = "#141411"; g.font = "12px monospace"; g.fillText(t.slice(0, 96), x + 4, y + H + 13); go(); }; im.src = u; })));
  document.title = "done";
} catch (err) { if (err !== 0) { out.textContent = String((err as Error).stack ?? err); document.title = "failed"; } }
