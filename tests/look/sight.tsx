// The driving card with its small camera picture, on a design made here, for trying by hand: sight.html?f=drone, f=ready:robot-dog, f=thing:lamp or f={…} answers for a design made of blocks, and &p=field for the place (dev only, never built).
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import engineUrl from "../../src/bench/sim/engine.wasm?url";
import "../../src/styles/app.css";
import "../../src/bench/bench.css";
import { loadKernel } from "../../src/bench/geometry";
import { FAMILIES } from "../../src/bench/machine";
import { compose, construct } from "../../src/bench/machine/blocks/compose";
import { settle } from "../../src/bench/machine/family";
import { assemble } from "../../src/bench/machine/model";
import { MachineView } from "../../src/bench/machine/view";
import { Engine } from "../../src/bench/sim/engine";
import { build, type Made, type Plan } from "../../src/bench/studio/plan";
import { Drive, useDrive } from "../../src/bench/ui/Drive";
import { THINGS } from "../../src/bench/things";

import.meta.hot?.on("vite:beforeFullReload", () => { throw new Error("staying put"); });
const q = new URLSearchParams(location.search), [k, e] = await Promise.all([loadKernel(wasmUrl), Engine.load(engineUrl)]), f = q.get("f") ?? "drone";
const ready = f.startsWith("ready:") ? (await import("../../src/bench/ready")).READY.find((r) => r.id === f) : undefined;
const make = (): Made => { if (ready) return build(k, e, ready.plan as Plan); if (f[0] === "{") return construct(k, e, compose({ ask: "", name: "Test", look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, extras: [], ...JSON.parse(f) } as never)) as unknown as Made; const F = FAMILIES[f] ?? THINGS.find((t) => `thing:${t.id}` === f)!, r = F.ready[0], more = JSON.parse(q.get("set") ?? "{}"); return assemble(k, e, F.build(settle(F, { ...r.set, ...more }), { ...r.look }, e)) as unknown as Made; };
const b = make();
function Page() {
  const host = useRef<HTMLDivElement>(null), view = useRef<MachineView | null>(null), [, ready] = useState(false);
  useEffect(() => { const v = new MachineView(host.current!, k, { dark: true }); view.current = v; v.show(b); ready(true); return () => v.dispose(); }, []);
  const d = useDrive(view.current ? b : null, e, view, { off: () => view.current?.show(b) }); Object.assign(window, { d, view }); useEffect(() => { const p = q.get("p"); if (d.sim && p && d.place !== p) d.move(p); if (d.sim) document.title = "ready"; }, [d.sim]);
  return <div className="bench"><div /><main className="u-main at-test" style={{ position: "relative" }}><div ref={host} className="u-view" /><aside className="u-side"><Drive d={d} b={b} /></aside></main></div>;
}
createRoot(document.getElementById("root")!).render(<Page />);
