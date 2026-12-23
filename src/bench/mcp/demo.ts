// Two small tools for testing the server, and for showing how one is written. The real ones live in ../tools.
import { FAMILIES } from "../machine";
import { settle } from "../machine/family";
import { assemble, rows } from "../machine/model";
import { Sim } from "../machine/play";
import { base64, FROM, live, png, shoot, type Angle } from "../machine/shoot";
import { COLORS } from "../spec";
import type { Piece, Schema, Tool } from "../tools/tool";
import { kit } from "./kit";

const ways = Object.keys(FAMILIES), way = { type: "string", enum: ways, description: "Which machine." }, input = (properties: Record<string, unknown>): Schema => ({ type: "object", properties: { way, ...properties }, required: ["way"], additionalProperties: false });
/** Lets waiting messages in, so a cancel can be heard halfway through. */
const breathe = () => new Promise((r) => setTimeout(r));
const build = async (id: string) => { const { k, e } = await kit(), f = FAMILIES[id], r = f.ready[0], c = (x: string) => COLORS[x] ?? x; return { e, r, b: assemble(k, e, f.build(settle(f, r.set), { ...r.look, color: c(r.look.color), accent: c(r.look.accent) }, e)) }; };
const photo = (b: Parameters<typeof shoot>[0], o: Partial<Angle>): Piece => ({ type: "image", mimeType: "image/png", data: base64(png(shoot(b, { w: 800, h: 500, ...o }))) });

export const demo: Tool[] = [
  { name: "make", title: "Make a machine", description: `Builds one of the ready-made machines (${ways.join(", ")}), lists its parts and shows a picture. Use it when somebody wants to see a machine or know what it's made of.`, reads: true,
    input: input({ from: { type: "string", enum: Object.keys(FROM), default: "corner", description: "Where to look from." }, open: { type: "number", minimum: 0, maximum: 1, default: 0, description: "Pulls the parts away from each other: 0 is put together, 1 is far apart." }, close: { type: "number", minimum: 0.5, maximum: 20, default: 1, description: "2 is twice as near." } }),
    async run({ way, from, open, close }, { progress }) {
      progress?.(0.1, "Building it"); const { r, b } = await build(way as string), size = [0, 1, 2].map((k) => Math.round(b.hi[k] - b.lo[k])), parts = rows(b); progress?.(0.7, "Taking a picture");
      return { say: `${r.name}: ${b.m.items.length} parts, ${b.kg.toFixed(2)} kg, ${size.join(" × ")} mm.\n${parts.map((p) => `${p.qty} × ${p.name}`).join("\n")}`, data: { name: r.name, kg: b.kg, size, parts: parts.map((p) => ({ name: p.name, qty: p.qty, how: p.how })) }, pieces: [photo(b, { from: FROM[from as keyof typeof FROM], open: open as number, close: close as number })] };
    } },
  { name: "fly", title: "Let it run", description: "Builds a machine and simulates it running by itself for some seconds, then says how far it got and shows it there. Use it to check that a machine works.", reads: true,
    input: input({ seconds: { type: "number", minimum: 1, maximum: 120, default: 10, description: "How long to run it for, in its own time." } }),
    async run({ way, seconds }, { signal, progress }) {
      progress?.(0, "Building it"); const { e, b } = await build(way as string), s = new Sim(e, b), long = seconds as number, t0 = s.w.t, a = s.w.place(0); let far = 0, high = -Infinity, was = a, next = performance.now();
      try { s.run(b.m.play.self); while (s.w.t - t0 < long && !s.broke) { s.go(0.05); const p = s.w.place(0); far += Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]); high = Math.max(high, p[2] - a[2]); was = p; if (performance.now() > next) { next = performance.now() + 50; progress?.((s.w.t - t0) / long, s.doing || "Running"); await breathe(); if (signal?.aborted) return { say: "Stopped.", failed: true }; } }
        const ran = s.w.t - t0; return { say: s.broke ? `It ran for ${ran.toFixed(1)} s and then the simulation stopped: ${s.broke}` : `It ran for ${ran.toFixed(1)} s, went ${far.toFixed(1)} m and got ${high.toFixed(1)} m up.`, data: { seconds: ran, metres: far, up: high, at: s.w.place(0) }, pieces: [photo(b, live(s))], failed: !!s.broke }; } finally { s.free(); }
    } },
];
