// The wind tunnel, done by the app when there's an app, and in WebAssembly when there isn't. The app uses the Mac's graphics chip, and its answers differ a little from WebAssembly's. For a small tunnel, or without a chip it can use, it shares the work between several cores, and then they're the same to the last bit. Tests in desktop/src hold it to both.
import { Tunnel as Wasm, type Cubes, type Engine, type Vec } from "../sim/engine";
type Ask = (what: string, ...rest: (number | Uint8Array | undefined)[]) => Uint8Array | number | undefined;
const EDGE = { open: 0, wrap: 1, road: 2 };
/** Asks the app and waits. In the tools' program that's a plain call. In a page's worker it's a request that holds the worker up, as the sum itself would; the page's own thread never does this. */
const near = (): Ask | undefined => {
  const g = globalThis as any; if (typeof g.native === "function") return g.native; if (g.location?.protocol !== "app:") return;
  return (what, ...rest) => { const q = new XMLHttpRequest(), body = rest.find((x) => x instanceof Uint8Array); q.open("POST", `/~/${what}?${rest.filter((x) => typeof x === "number").join(",")}`, false); q.setRequestHeader("Bench", "1"); q.responseType = "arraybuffer"; q.send(body as Uint8Array<ArrayBuffer> | undefined); if (q.status !== 200) throw new Error(new TextDecoder().decode(q.response as ArrayBuffer) || "The app didn't answer."); return new Uint8Array(q.response as ArrayBuffer); };
};
const list = (b: unknown) => { const u = b as Uint8Array; return new Float64Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer); };
type Like = Pick<Wasm, "c" | "speed" | "n" | "steps" | "run" | "wind" | "skin" | "free">;
/** Nothing if the app won't take it, for want of room say. Then WebAssembly does it. */
function native(ask: Ask, c: Cubes, speed: number, thick: number, eddy: number, sides: keyof typeof EDGE, floor: keyof typeof EDGE): Like | undefined {
  let id: number; try { const got = ask("tunnel.new", c.n[0], c.n[1], c.n[2], new Uint8Array(c.on), speed, thick, eddy, EDGE[sides], EDGE[floor]); id = typeof got === "number" ? got : list(got)[0]; } catch { return; }
  return { c, speed, n: [Math.ceil(c.n[0] / 4) * 4, c.n[1], c.n[2]] as Vec, steps: 0, run(steps, front) { const o = list(ask("tunnel.run", id, steps)), k = 1 / (0.5 * speed ** 2 * front); this.steps = o[0]; return { drag: o[1] * k, side: o[2] * k, lift: o[3] * k, shake: Math.hypot(o[5], o[6]) * k }; }, wind: (skip = 1) => list(ask("tunnel.wind", id, skip)), skin: () => list(ask("tunnel.skin", id)), free() { if (id) ask("tunnel.free", id); id = 0; } };
}
/** Stands in for the engine's own `Tunnel`, and is made the same way. */
export const Tunnel = function (e: Engine, c: Cubes, speed = 0.08, thick = 1e-5, eddy = 0.12, sides: "open" | "wrap" = "open", floor: keyof typeof EDGE = "open") { const ask = near(); return (ask && native(ask, c, speed, thick, eddy, sides, floor)) ?? new Wasm(e, c, speed, thick, eddy, sides, floor); } as unknown as new (...a: ConstructorParameters<typeof Wasm>) => Like;
