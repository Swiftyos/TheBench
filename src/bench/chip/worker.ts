// A chip running away from the page. The page asks for a slice of time and is told what came out of the pins: a picture, sound, text and lights.
import type { Set } from "../machine/family";
import { design, run, type Kind, type Run, type Signal } from "./index";

export type ToChip = { make: { kind: Kind; set: Set; code?: string } } | { /** Milliseconds it may take, and how much of the chip's own time is wanted. */ go: [number, number] } | { press: [number, boolean] } | { wave: { ids: string[]; samples: number; every: number } };
export type Out = { ticks: number; /** Its speed here as a part of the real chip's. */ real: number; picture?: { w: number; h: number; data: ArrayBuffer; pictures: number }; sound?: { rate: number; data: Float32Array<ArrayBuffer> }; text?: string; lights?: boolean[]; where?: { line: number; text: string } };
export type FromChip = { ready: { hz: number; signals: Signal[]; presses: boolean } } | { out: Out } | { wave: Record<string, number[]> } | { failed: string };
const post = (m: FromChip, own: Transferable[] = []) => (postMessage as (m: unknown, own: Transferable[]) => void)(m, own);
let r: Run | null = null, shown = -1;
addEventListener("message", (m: MessageEvent<ToChip>) => {
  const d = m.data;
  try {
    if ("make" in d) { r = run(design(d.make.kind, d.make.set, d.make.code)); shown = -1; post({ ready: { hz: r.hz, signals: r.signals, presses: !!r.press } }); return; } if (!r) return;
    if ("press" in d) return r.press?.(...d.press); if ("wave" in d) {
      // Waits for a stretch where something happens, up to a point.
      const { ids, samples, every } = d.wave, busy = (w: Record<string, number[]>) => ids.filter((k) => w[k].some((v) => v !== w[k][0])).length; let best = r.wave(ids, samples * every, every), most = busy(best); for (let i = 0; i < 500 && most < ids.length * 0.7; i++) { r.step(1777); const w = r.wave(ids, samples * every, every), n = busy(w); if (n > most) { most = n; best = w; } } return post({ wave: best });
    }
    const [wall, seconds] = d.go, t0 = performance.now(), until = r.ticks() + seconds * r.hz; while (r.ticks() < until && performance.now() - t0 < wall) r.step(Math.min(20000, until - r.ticks()));
    const out: Out = { ticks: r.ticks(), real: r.speed().real, text: r.serial?.(), lights: r.lights?.(), where: r.where?.() }, own: Transferable[] = [];
    // The picture is copied only when the beam has finished another one.
    if (r.pixels) { const p = r.pixels(); if (p.pictures !== shown) { shown = p.pictures; const data = p.data.slice().buffer; out.picture = { w: p.w, h: p.h, data, pictures: p.pictures }; own.push(data); } } if (r.samples) { out.sound = r.samples(); own.push(out.sound.data.buffer); } post({ out }, own);
  } catch (x) { post({ failed: x instanceof Error ? x.message : String(x) }); }
});
