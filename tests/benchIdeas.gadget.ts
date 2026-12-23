// The page tries its small gadget designer first when the words don't name a machine. This turns what that makes into the same plain record as everything else, so one judge can score both.
import type { PartId } from "../src/bench/catalogue";
import { bom, check, rehearse, total } from "../src/bench/engine";
import { build, layout, type Build, type Kernel } from "../src/bench/geometry";
import { ghosts, type Ghost } from "../src/bench/ghosts";
import type { Built } from "../src/bench/machine/model";
import { png, shoot } from "../src/bench/machine/shoot";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { describeRule, type Spec } from "../src/bench/spec";
import type { Got } from "./benchIdeas.judge";

/** The kinds a small box may stand in for. One with a servo arm can also be a small opener, pointer or dropper, and one with a pump gives out water. */
export const standsFor = (s: Spec): string[] => (s.form === "rover" ? ["robot/two wheels", "robot/four wheels"] : ["device/desk box", "device/wall panel", "device/handheld", "device/door plate", ...(s.parts.includes("servo") ? ["fitting/swing arm", "arm/beaters", "handler/dropper"] : []), ...(s.parts.includes("pump") ? ["handler/dropper"] : [])]);
/** Its parts, by the names the machines use for the same job. */
const SAME: Partial<Record<PartId, Extra>> = { climate: "weather", motion: "motion", button: "buttons", knob: "dial", screen: "screen", lamp: "lights", lights: "lights", buzzer: "speaker" };
export function gadgetGot(kernel: Kernel, ask: string, s: Spec): Got & { b: Build } {
  const b = build(kernel, s), { w, h, d } = b.layout, played = rehearse(s.rules), dead = played.filter((r) => r.blocked !== undefined || !r.on), size = { w, h, d }, [kind, ...also] = standsFor(s), near = s.parts.includes("distance") && s.form !== "rover";
  // Seeing how close someone is does what noticing them does. On wheels the same eye is what keeps it out of the furniture.
  const extras = [...new Set(s.parts.flatMap((p) => (SAME[p] ? [SAME[p]!] : [])).concat(near ? ["motion"] : s.form === "rover" && s.parts.includes("distance") ? ["bump"] : []))];
  return { b, ask, kind, also, extras, small: s.parts, cant: s.gap ? [`It can't do this bit: ${s.gap}`] : [], color: s.look.color, state: "ok",
    ms: [["price", "Parts cost", total(bom(s, b.grams)), "$"], ["wide", "Width", w, "mm"], ["tall", "Height", s.form === "rover" ? d : h, "mm"], ["long", "Length", s.form === "rover" ? h : d, "mm"]].map(([id, label, value, unit]) => ({ id, label, value, unit }) as Got["ms"][number]), ks: s.rules.map((r, i) => ({ key: `rule${i + 1}.at`, name: describeRule(r), now: r.at })),
    checks: [...check(s, size, b.watertight).map((c) => ({ id: c.title, group: "rules", name: c.title, state: c.level === "warn" ? "note" : c.level, says: c.detail })), { id: "works", group: "works", name: "Every rule, played through", state: dead.length ? "stop" : "ok", says: dead.length ? dead.map((r) => describeRule(s.rules[r.rule])).join("; ") : `${s.rules.length} rules, each turned on and off by its own sensor.` }] };
}
const TONE: Record<string, [string, string?]> = { pico: ["#1f7a4d"], battery: ["#23221f"], distance: ["#2b5fb3"], climate: ["#5b3aa8"], light: ["#c8742a"], motion: ["#f2efe4"], button: ["#d8322a"], knob: ["#d9d6cc"], soil: ["#23221f"], screen: ["#101418"], lamp: ["#ffcb2e", "glow"], lights: ["#faf3d0", "glow"], buzzer: ["#23221f"], servo: ["#2456c8"], pump: ["#dfe6ea"], wheels: ["#23221f"], skid: ["#8c8a82"] };
/** A picture by way of the machines' own camera. Only what a photograph needs is filled in. */
export function gadgetPicture(s: Spec, b: Build, w = 640, h = 440): Uint8Array {
  const flat = s.form === "rover", turn = (p: ArrayLike<number>) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]]; o.set(flat ? [y, -x, z] : [z, x, y], i); } return o; }, list: Ghost[] = ghosts(s, b);
  const shapes = list.map((g) => [{ positions: turn(g.mesh.positions), triangles: Uint32Array.from(g.mesh.triangles) }]), items = list.map((g, i) => ({ key: `${g.id}${i}`, type: g.id, name: g.id, link: 0, at: [0, 0, 0], turn: [0, 0, 0], how: "buy", bits: [{ s: null, c: g.id === "body" ? s.look.color : g.id === "panel" ? "#ece5cf" : (TONE[g.id]?.[0] ?? "#8c8a82"), shine: TONE[g.id]?.[1] ?? "plain" }] })), bulk = shapes.map(([{ positions: p }]) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); } return { lo, hi }; });
  return png(shoot({ m: { items, screens: [], play: {} }, shapes, bulk, rest: [{ at: [0, 0, 0], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] }] } as unknown as Built, { w, h, close: 1.1, from: [1, -0.62, 0.62], back: "#2a2c2f" }));
}
export { layout };
