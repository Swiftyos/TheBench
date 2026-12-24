// Feeds whatever has a socket for wall power, from a closed supply that's bought ready made and plugs into the wall. Nobody opens it, and nobody works on the mains side. On this side a lead with a round socket goes under two screws, so nothing has to be soldered.
import { finding } from "../../lab/finding";
import { join, rect, strut } from "../../machine/solid";
import { add, len, sub, times, turned, unturned, type Vec } from "../../sim/engine";
import { about, thing } from "../shelf";
import type { Answer, Block, Handle, No, Port, Sizes, Stand, Thing } from "../types";
import { back, facing, HERE, num, O, port, X, Y, Z } from "./bits";
import { boxOf, hardOf } from "./boxes";
import type { Lead } from "./motor-board";

/** What a supply hands back: what it gives right now. */
export type Supply = Handle & { volts(): number; amps(): number };
/** 12 mm wide and 2 m long, $4.27 for a well-known make, seen in a search summary. */ const FOAM = { name: "Double-sided foam tape, 12 mm wide, 2 m", price: 4.27, why: "It holds the power supply down. Leave it out if you have some." };
/** Room on each side of what it feeds, for the plug and for fingers, and what the supply itself takes up in the same row, mm. */ export const ROUND = 40, WIDE = 120, DEEP = 55;
const BRICK = "supply-12v5a", SOCKET = "dc-pigtail", of = (id: string, k: string) => about(id).numbers[k].v, isPlug = (p: Port): p is Port<"plug"> => p.kind === "plug";

export const wallPower: Block = {
  id: "wall-power", name: "Power from the wall", says: "a closed supply that plugs into the wall", does: ["feeds"], after: 1, on: { fixed: "something for it to stand on" },
  size(_need, { so, on, g }): Sizes | No {
    // Whatever takes this voltage under two screws, and isn't joined to anything yet.
    const free = so.things.flatMap(({ thing: t }) => t.ports.filter(isPlug).filter((p) => p.is.pins.length === 2 && p.is.pins.some((q) => q.net === "ground") && p.is.pins.some((q) => q.net === `${of(BRICK, "volts")} V`) && !so.mates.some((m) => [m.a, m.b].some((r) => r[0] === t.id && r[1] === p.id))).map((p) => ({ t, p }))); if (!free.length) return { no: `Nothing here takes ${of(BRICK, "volts")} V from a wall supply.` }; if (free.length > 1) return { no: `This supply feeds one thing, and ${free.length} want feeding.` };
    const [{ t, p }] = free, amps = Math.max(...p.is.pins.map((q) => q.amps ?? 0)), gives = of(BRICK, "milliamps") / 1000; if (amps > gives) return { no: `It has to give ${amps} A, and the supply I know gives ${gives} A.` };
    // Beside what it feeds, in the same row, on whichever side is free. Its plug looks that way.
    const wide = WIDE, deep = DEEP, box = (l: typeof so.things) => boxOf(g.k, l.flatMap((x) => hardOf(x.thing, x.pose))), near = so.things.find((x) => x.thing === t)!, it = box([near]), rest = so.things.filter((x) => x !== near && x.thing.pieces.some((q) => !q.soft)).map((x) => box([x])), y = it.lo[1], left = it.lo[0] - ROUND - wide, right = it.hi[0] + ROUND, x = [left, right].find((v) => rest.every((b) => b.hi[0] < v - 5 || b.lo[0] > v + wide + 5 || b.hi[1] < y - 5 || b.lo[1] > y + deep + 5)); if (x === undefined) return { no: `There's no room beside the ${t.name.toLowerCase()} for a supply of ${wide} × ${deep} mm.` };
    const back = x === right, c = unturned(on.fixed.at.turn, sub([x + (back ? wide : 0), y + (back ? deep : 0), on.fixed.at.at[2]], on.fixed.at.at)), far = len(sub([back ? x : x + wide, y + deep / 2, on.fixed.at.at[2]], add(near.pose.at, turned(near.pose.turn, p.at)))) * 1.2;
    return { to: t.id, port: p.id, needs: amps, volts: of(BRICK, "volts"), amps: gives, wide, deep, x: Math.round(c[0]), y: Math.round(c[1]), turned: back ? 180 : 0, far: Math.round(far), by: t.name.charAt(0).toLowerCase() + t.name.slice(1) };
  },
  lay(as, s, on: Record<string, Stand>): Answer {
    const n = (k: string) => num(s, k), id = (x: string) => `${as}.${x}`, place = on.fixed.at, wide = n("wide"), deep = n("deep"), b0 = thing(BRICK), p0 = thing(SOCKET), out0 = b0.ports.find((p) => p.id === "out")!, inside = p0.ports.find((p): p is Port<"plug"> => p.id === "in")!, bare = p0.ports.find((p): p is Port<"plug"> => p.id === "out")!;
    const brick: Thing = { ...b0, id: id("supply"), name: "Power supply", get: FOAM, ports: [port("under", "face", { line: rect(wide - 10, deep - 10) }, [wide / 2, deep / 2, 0], back(Z), Y), out0], moves: (): Supply => ({ volts: () => n("volts"), amps: () => n("amps") }),
      dangers: [...(b0.dangers ?? []), "Don't open the supply, and don't cut the lead that goes to the wall. If it's cracked, wet, or its lead is bare anywhere, throw it away.", "Pull its plug out of the wall before you touch a wire, and when you go away."],
      says: [{ title: "Where the supply goes", fixes: true, text: `It goes in line with the ${s.by}, ${ROUND} mm from it, on the side that's ${n("turned") ? "further from you" : "nearer to you"}. Stick it down with a strip of double-sided foam tape under each end. Tape lets go of bare wood, so varnish those two places first and let them dry. Leave air round it: it gets warm. Its long lead winds up beside it, and it stays out of the machine's way there. Don't plug it into the wall until everything else is joined.` }] };
    // The two bare wires are the only place where plus and minus can be mixed up.
    const lead: Thing = { ...p0, id: id("lead"), name: "Round socket on two bare wires", ports: [port("in", "plug", inside.is, O, back(X), Z, { clear: 30 }), port("out", "plug", bare.is, [of(SOCKET, "length_mm"), 0, 0], X, Z, { clear: 20 })], pieces: p0.pieces.map((p) => ({ ...p, pose: HERE, bits: [{ s: join(strut(O, [16, 0, 0], 4.5), strut([16, 0, 0], [45, 0, 0], 1.6), strut([45, 0, 0], [60, 14, 0], 1.6)), c: "#1f2022", shine: "rubber" }] })), moves: (_w, me): Lead => ({ far: (p) => { const t = me.to(p === "in" ? "out" : "in")[0]; return t && [t.thing, t.port.id]; } }),
      says: [{ title: "Red is plus", text: "With the supply not plugged into the wall: put the red wire under VMot and the black one under Gnd. Do both screws up, and pull at each wire. Then look at the colours again. The wrong way round, the board is dead at once. Last of all, push the supply's round plug into the socket at the other end of these wires." }], dangers: ["If the red and the black wire are swapped, the board is ruined as soon as the supply is plugged in, and it can get hot enough to burn you."] };
    const at: Vec = add(place.at, turned(place.turn, [n("x"), n("y"), 0])), turn = n("turned") ? times(place.turn, facing(Z, back(Y))) : place.turn, end = add(at, turned(turn, out0.at)), reach = of(BRICK, "lead_mm") + of(SOCKET, "length_mm");
    return { things: [{ thing: brick, pose: { at, turn } }, { thing: lead, pose: { at: end, turn } }], mates: [{ a: [brick.id, "out"], b: [lead.id, "in"], join: { how: "plug", parts: [], at: [{ at: out0.at, out: out0.out }], undo: "hand", says: "Push the supply's round plug into the round socket." } }, { a: [String(s.to), String(s.port)], b: [lead.id, "out"], loose: true, join: { how: "screw", parts: [], at: [{ at: O, out: Z }], undo: "tool", tool: "screwdrivers", says: "The two power wires: red under VMot, black under Gnd." } }],
      members: [{ id: on.fixed.member, name: "Base", holds: [{ port: [brick.id, "under"] }] }],
      checks: [finding({ id: `${as}-amps`, name: "Does the supply give enough?", value: n("amps"), limit: n("needs"), unit: "A", better: "more", says: `It gives ${n("amps")} A at ${n("volts")} V, and ${n("needs")} A is asked for.`, how: "The two makers' own figures." }), finding({ id: `${as}-reach`, name: "Does the power lead reach?", value: n("far"), limit: reach, unit: "mm", better: "less", says: `It needs ${n("far")} mm with a fifth to spare, and the two leads together are ${reach} mm long.`, how: "Straight from one end to the other, and a fifth more." })],
      says: [`A closed supply feeds it: ${n("volts")} V, ${n("amps")} A. The mains never comes further than its case.`] };
  } };
