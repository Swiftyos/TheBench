// Holds something back until a string is pulled: a big nail through both sides of a gap, with the thing resting against it in the middle.
// A person pulls it sideways, no faster and no harder than a hand on a string. Nothing else ever moves it.
import { join, rod } from "../../machine/solid";
import { add, mul, sub, turned, type Vec } from "../../sim/engine";
import type { Answer, Block, Handle, No, Sizes, Stand, Thing } from "../types";
import { back, buy, facing, metal, num, O, port, X, Y, Z } from "./bits";
import { SMOOTHS } from "../takes";

/** What a pin hands back: pull its string, and has it let go yet. */
export type Latch = Handle & { pull(): void; out(): boolean };
/** N and m/s: an easy pull on a string. */
const HAND = 15, PACE = 0.5, NAIL = 150, HEAD = 3;

export const pin: Block = {
  id: "pin", name: "Pin on a string", says: "a pin through both sides holds it back until somebody pulls a string", does: ["holds back"], on: { fixed: "what the pin slides in", hook: "what it holds back" },
  size(_need, { on }): Sizes | No { const wide = on.hook?.wide; if (!wide) return { no: "There's nothing here for a pin to hold back." }; const up = 18, least = 2 * (wide + up) + 20; return least <= NAIL ? { d: 6, long: NAIL, wide, up, rub: 0.3, push: on.hook.push ?? 5 } : { no: `The gap is ${Math.round(2 * wide)} mm wide, and the longest nail shops keep is ${NAIL} mm.` }; },
  thick: { up: "nail.left" },
  slips: { rub: { says: "the pin is rusty or oily", by: [-0.15, 0.3] } },
  lay(as, s, on: Record<string, Stand>): Answer {
    const n = (k: string) => num(s, k), id = (x: string) => `${as}.${x}`, r = n("d") / 2, wide = on.hook.wide ?? n("wide"), wall = n("up"), /** Any thicker, and the nail's too short. */ most = NAIL / 2 - 10 - wide, out = turned(on.hook.at.turn, Z), at = add(on.hook.at.at, mul(out, r)), point = -(wide + wall + 3), head = point + n("long"), mid = (y: number): Vec => [0, y, 0];
    const nail: Thing = { id: id("nail"), name: "Pin", from: "bought", bodies: [{ id: "nail" }], ports: [port("left", "pin", { d: 2 * r, long: wall, most }, mid(wide + wall / 2), Y, X), port("right", "pin", { d: 2 * r, long: wall, most }, mid(-wide - wall / 2), back(Y), X), port("mid", "face", { line: [[-r, -8], [r, -8], [r, 8], [-r, 8]], mu: 0.3 }, mul(out, -r), back(out), Y), port("string", "eye", { d: 2 }, mid(head - HEAD - 2), Y, X)],
      pieces: [buy("nail-150", [metal(join(rod(r, n("long") - HEAD, "y", mid(point + (n("long") - HEAD) / 2)), rod(6.5, HEAD, "y", mid(head - HEAD / 2))))], { as: id("nail"), name: "Pin: a 150 mm nail" }), buy("cord-2", [{ s: rod(1, 60, "y", mid(head + 30)), c: "#e7e2d4", shine: "cloth" }], { much: 2000, as: id("string"), name: "String to pull, 2 m", soft: true, hangs: true, body: "nail" })], keeps: [id("nail")], joins: [{ id: id("string-knot"), how: "knot", holds: [id("nail"), id("string")], parts: [], at: [], undo: "never" }],
      says: [{ title: "Make the pin", first: true, takes: [SMOOTHS], text: "File the nail's point round, so it can't scratch. Tie the string just under its head." }, { title: "Where to stand", text: "Always stand to one side when you pull the string, never in front or behind. Pull in one go, until the pin is right out of the gap: the weight swings back past that spot. Before you load it, look that nobody else is there either." }],
      moves: (w, m): Latch => {
        const [arm] = m.to("mid"), axis = m.port("left"), centre: Vec = sub(axis[1], mul(mid(wide + wall / 2 - (point + head) / 2), 1e-3)), string = m.port("string"); if (arm) w.touch({ on: [arm.on[0], add(arm.on[1], mul(arm.out, -0.003))], r: 0.003, mu: n("rub"), k: 2e4, c: 10 }, { on: [axis[0], centre], rod: [r / 1000, n("long") / 2000], turn: facing(Y, Z), mu: n("rub") });
        // Somebody pulls until its point is right out of the gap, even if a light stand comes along a bit. Left half-way, it would be in the way of whatever swings back.
        const far = (2 * wide + wall + 5) / 1000, slid = w.gauge(m.joint("nail")); let pulling = false, start: number | null = null, gone = false; const been = () => (start === null ? 0 : Math.abs(slid().q - start));
        w.hand(string, () => { if (!pulling || gone) return O; if (been() >= far) { gone = true; return O; } return [0, Math.max(0, Math.min(HAND, 60 * (PACE - w.speed(string[0])[1]))), 0]; });
        return { pull() { start ??= slid().q; pulling = true; }, out: () => gone };
      } };
    // Each side carries half of what leans on it. How far it may slide out before somebody has to take it away altogether: seen from the pin, its hole goes the other way.
    const rubs = (n("rub") * n("push")) / 2, away = 2 * wide + wall + 15;
    return { things: [{ thing: nail, pose: { at, turn: facing(Z, Y) } }], mates: [],
      members: [{ id: on.fixed.member, name: "Stand", holds: [{ port: [nail.id, "left"], joint: { how: "slides", rubs, lo: -away, hi: 2 } }, { port: [nail.id, "right"], joint: { how: "slides", rubs, lo: -2, hi: away } }] }, { id: on.hook.member, name: "", holds: [{ port: [nail.id, "mid"], loose: true }] }],
      brain: (get) => ({ acts: { "let-go": function* () { const p = get<Latch>(nail.id); p.pull(); while (!p.out()) yield "Pulling the string"; } } }), acts: [{ id: "let-go", name: "Let go", says: "Pull the string." }], facts: { pull: 4 * rubs } };
  } };
