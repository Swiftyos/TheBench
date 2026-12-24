// Every place a design can be tested in, on one sheet, for reviewing by eye: places.html?p=flat,field&f=drone|plane&t=2&w=760&h=460&from=-1,-0.4,0.3&far=4 (dev only, never built). With &time=40 it times that many frames in each. With &dt=0.0005 the last few frames are that many seconds apart, as they are slowed down. With &job= it does its own demonstration, or &job=[{"do":"takeoff"}] that. With &to=name it also hands the sheet to whatever's listening on port 8799, for looking at it without a window.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import engineUrl from "../../src/bench/sim/engine.wasm?url";
import { loadKernel } from "../../src/bench/geometry";
import { FAMILIES } from "../../src/bench/machine";
import { compose, construct } from "../../src/bench/machine/blocks/compose";
import { settle } from "../../src/bench/machine/family";
import { assemble, type Built } from "../../src/bench/machine/model";
import { PLACES } from "../../src/bench/machine/place";
import { Sim } from "../../src/bench/machine/play";
import { MachineView } from "../../src/bench/machine/view";
import { Engine, type Vec } from "../../src/bench/sim/engine";
import { COLORS } from "../../src/bench/spec";
const q = new URLSearchParams(location.search), out = document.getElementById("out")!, sheet = document.getElementById("sheet") as HTMLCanvasElement, win = window as unknown as Record<string, unknown>;
const loud = console.error; console.error = (...a: unknown[]) => { out.textContent += String(a[0]).replace(/\n\s*\d+: .*/g, "").slice(0, 700) + "\n"; loud(...a); };
/* Files change while this is drawing. It finishes what it's on, and is only drawn afresh when asked. */ import.meta.hot?.on("vite:beforeFullReload", () => { throw new Error("staying put"); });
const nums = (k: string) => q.get(k)?.split(",").map(Number);
try {
  const [k, e] = await Promise.all([loadKernel(wasmUrl), Engine.load(engineUrl)]), ids = (q.get("p") ?? Object.keys(PLACES).join(",")).split(","), W = Number(q.get("w") ?? 760), H = Number(q.get("h") ?? 460), cols = Number(q.get("cols") ?? 2), g = sheet.getContext("2d")!, view = new MachineView(document.getElementById("host")!, k, { still: true, dark: true }), made = new Map<string, Built>(), pics: [string, string][] = [], r = (view as unknown as { renderer: import("three").WebGLRenderer }).renderer;
  const make = (j: string): Built => { let b = made.get(j); if (b) return b; if (j[0] === "{") b = construct(k, e, compose({ ask: "", name: "Test", look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, extras: [], ...JSON.parse(j) } as never)); else { const [id, n = "0"] = j.split(":"), f = FAMILIES[id], r = f.ready[Number(n)]; b = assemble(k, e, f.build(settle(f, r.set), { ...r.look, color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent }, e)); } made.set(j, b); return b; };
  view.resize(W, H); win.view = view;
  const fs = (q.get("f") ?? "drone").split("|"), secs = Number(q.get("t") ?? 0.5);
  for (const [n, id] of ids.entries()) {
    const b = make(fs[n % fs.length]), t0 = performance.now(), s = new Sim(e, b, PLACES[id]()); view.show(b); view.enter(s); const took = performance.now() - t0; if (q.has("job")) s.run(q.get("job") ? JSON.parse(q.get("job")!) : b.m.play.self); for (let i = 0; i < Math.ceil(secs * 20); i++) { s.go(0.05); view.draw(0.05); } const slow = Number(q.get("dt") ?? 0); if (slow) for (let i = 0; i < 6; i++) { s.go(slow); view.draw(slow); }
    const from = nums("from"), look = nums("look"), far = Number(q.get("far") ?? 0); if (from || far) { const c = view.camera, to = new (c.position.constructor as new (...v: number[]) => typeof c.position)(...(look ?? s.at)), d = from ? to.clone().set(...(from as Vec)).normalize() : c.position.clone().sub(to).normalize(); c.position.copy(to).addScaledVector(d, far || 4); win.frozen = true; (view as unknown as { controls: { target: typeof to; maxDistance: number; update(): void } }).controls.target.copy(to); c.lookAt(to); c.updateMatrixWorld(); (view as unknown as { seeThrough(at: Vec): void }).seeThrough(s.at); (view as unknown as { expose(): void }).expose(); }
    const im = r.domElement.toDataURL(), info = r.info, gl = r.getContext(), dot = new Uint8Array(4), ms: number[] = []; info.autoReset = false; info.reset(); view.draw(0.016); const { triangles, calls } = info.render; info.autoReset = true;
    /* How long a frame takes from start to finish, waiting for the graphics chip each time. The middle one of a few, as other programs get in the way. */ for (let i = 0; i < Number(q.get("time") ?? 0); i++) { s.go(0.016); const a = performance.now(); view.draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); ms.push(performance.now() - a); } ms.sort((a, b) => a - b);
    pics.push([`${id}  ready in ${took.toFixed(0)} ms  ${(triangles / 1000).toFixed(0)}k triangles  ${calls} calls${ms.length ? `  frame ${ms[ms.length >> 1].toFixed(1)} ms, best ${ms[0].toFixed(1)}` : ""}`, im]); s.free();
  }
  sheet.width = cols * W; sheet.height = Math.ceil(pics.length / cols) * (H + 18); g.fillStyle = "#141411"; g.fillRect(0, 0, sheet.width, sheet.height);
  await Promise.all(pics.map(async ([t, u], i) => { const im = new Image(); im.src = u; await im.decode(); const x = (i % cols) * W, y = Math.floor(i / cols) * (H + 18); g.drawImage(im, x, y, W, H); g.fillStyle = "#eceae2"; g.font = "12px monospace"; g.fillText(t, x + 4, y + H + 13); })); const to = q.get("to"); if (to) await fetch(`http://127.0.0.1:8799/${to}`, { method: "POST", mode: "no-cors", body: await new Promise<Blob | null>((r) => sheet.toBlob(r, "image/jpeg", 0.92)) }).catch(() => {}); document.title = "done";
} catch (err) { out.textContent = String((err as Error).stack ?? err); document.title = "failed"; const to = q.get("to"); if (to) void fetch(`http://127.0.0.1:8799/${to}err`, { method: "POST", mode: "no-cors", body: out.textContent }).catch(() => {}); }
