// Shows one design at a time in the app's own 3D view, to judge the picture by eye: real.html?id=ready:robot-dog&w=1200&h=800  (dev only, never built)
import wasmUrl from "manifold-3d/manifold.wasm?url";
import engineUrl from "../../src/bench/sim/engine.wasm?url";
import { loadKernel } from "../../src/bench/geometry";
import { settle } from "../../src/bench/machine/family";
import { assemble, type Built } from "../../src/bench/machine/model";
import { MachineView } from "../../src/bench/machine/view";
import { READY } from "../../src/bench/ready";
import { Engine } from "../../src/bench/sim/engine";
import { COLORS } from "../../src/bench/spec";
import { build, type Plan } from "../../src/bench/studio/plan";
import { thingOf } from "../../src/bench/things";
import { FAMILIES } from "../../src/bench/machine";
const q = new URLSearchParams(location.search), out = document.getElementById("out")!, host = document.getElementById("host")!, W = Number(q.get("w") ?? 1200), H = Number(q.get("h") ?? 800); host.style.width = W + "px"; host.style.height = H + "px";
const win = window as unknown as Record<string, unknown>;
try {
  const [k, e] = await Promise.all([loadKernel(wasmUrl), Engine.load(engineUrl)]), view = new MachineView(host, k, { dark: !q.has("light") }); win.view = view;
  const show = (id: string) => { const [a, b, n = "0"] = id.split(":"); let m: Built; if (a === "ready") m = build(k, e, READY.find((r) => r.id === id)!.plan as Plan); else { const f = (a === "thing" ? thingOf(b) : FAMILIES[b])!, r = f.ready[Number(n)], look = { ...r.look, color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent }; m = assemble(k, e, f.build(settle(f, r.set), look, e)); } const t = performance.now(); view.show(m); out.textContent = `${id}  ${m.kg.toFixed(2)} kg  ${m.shapes.flat().reduce((s, x) => s + x.triangles.length / 3, 0)} triangles  shown in ${(performance.now() - t).toFixed(0)} ms`; win.built = m; return out.textContent; };
  win.show = show; if (q.has("id")) show(q.get("id")!); const gl = (host.querySelector("canvas") as HTMLCanvasElement).getContext("webgl2")!, info = gl.getExtension("WEBGL_debug_renderer_info"); win.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "?"; document.title = "done";
} catch (err) { out.textContent = String((err as Error).stack ?? err); document.title = "failed"; }
