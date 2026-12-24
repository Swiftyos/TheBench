// Feeds whatever has a socket for a rechargeable cell: the cheapest one whose plug goes in, that's wired the same way round, fills no faster than it likes and lasts long enough.
import { about, ids, thing } from "../shelf";
import type { Answer, Block, No, Port, Sizes, Stand } from "../types";
import { num } from "./bits";
import { circuit, draws, endOf, fits, get, INSIDE, kindOf } from "./wires";

/** What the test gets: how much it really holds, against what's printed on it. */ export type Feeds = { full: number };
/** How much of a cell gets used, as a share: the last of it is too weak to keep the voltage up, and one that's a year or two old holds less. A guess. */ export const USABLE = 0.8;
/** For choosing one: the share of its time that a small computer works, and what a small screen takes with words on it, mA. The test counts both from the program that's really on it. */ const BUSY = 0.2, WORDS = 6;

export const cell: Block = {
  id: "cell", name: "A flat rechargeable battery", says: "a flat rechargeable battery with a plug, filled by whatever it's plugged into", does: ["feeds"], after: 1, on: { fixed: "something that holds it" },
  size(need, { so }): Sizes | No {
    const c = circuit(so), hours = Number(need.with.hours ?? 0); if (!c.power) return { no: "Nothing here has a socket for a rechargeable battery." }; const into = c.power, at = into.is.cell[0].split(".")[0], end = endOf(into.thing, at), n = about(kindOf(into.thing)).numbers, fills = n[into.is.fills].v, takes = draws(c, { busy: BUSY, screen: c.screen ? WORDS : 0 }).cell, why: string[] = [];
    const could = ids().filter((id) => INSIDE[id]?.cell).filter((id) => { const x = INSIDE[id], t = thing(id), e = endOf(t, x.cell!.at), k = about(id), mah = k.numbers[x.cell!.mah].v, amps = Math.min(...e.pins.map((p) => p.amps ?? 0)) * 1000, no = !fits(e, end) ? "its plug doesn't go in" : x.round !== INSIDE[kindOf(into.thing)].round ? "its plug is wired the other way round" : fills > amps ? `it would be filled with ${fills} mA and may have ${amps}` : (mah * USABLE) / takes < hours ? `it runs this for ${((mah * USABLE) / takes).toFixed(1)} hours, not ${hours}` : ""; if (no) why.push(`Not the ${k.name}: ${no}.`); return !no; }).sort((a, b) => about(a).price - about(b).price);
    return could.length ? { what: could[0], into: `${into.thing.id} ${at}`, full: 1 } : { no: `I have no battery for this. ${why.join(" ")}`.trim() };
  },
  slips: { full: { says: "its battery holds a tenth less than is printed on it", by: [-0.1, 0] } },
  lay(as, s, on: Record<string, Stand>): Answer {
    const id = String(s.what), x = INSIDE[id].cell!, t = get(id, `${as}.cell`), into = String(s.into).split(" ") as [string, string], plug = t.ports.find((p) => p.id === x.at)!, face = t.ports.find((p): p is Port<"face"> => p.kind === "face")!;
    return { things: [{ thing: { ...t, moves: () => ({ full: num(s, "full") }) satisfies Feeds, dangers: [...(t.dangers ?? []), "Charge it only through the base it's plugged into, never with another charger. Stop using it if it swells, gets hot, smells or has a dent.", /* The maker of these says the first two: https://www.adafruit.com/product/1578 and https://learn.adafruit.com/li-ion-and-lipoly-batteries/conclusion */ "Never charge it where nobody's there to see it, so never overnight. Stand it on something that doesn't burn while it charges. Nothing in it feels how hot the battery gets.", "Never leave it in a hot car or in strong sun.", "If the whole thing gets dropped, open it and look at the battery before you use it or charge it again. If the battery has a dent or a bulge, don't charge it: put it outside, away from anything that burns, and ask a recycling centre how to hand it in."],
        says: [...(t.says ?? []).filter((q) => !/tape/.test(q.text)), { first: true, title: "Check the battery's plug", text: "Hold the battery's plug beside its socket, but don't push it in yet. The red wire has to meet the + printed on the board. If it's the other way round, never plug it in: it would ruin the board at once. Send it back, and buy the very one that's on the list: others have the same plug with its two wires the other way round." }] }, pose: on.fixed.at, free: true }],
      mates: [{ a: [t.id, x.at], b: into, join: { how: "plug", parts: [], at: [{ at: plug.at, out: plug.out }], undo: "hand", says: "Plug the battery in, red to +. Don't bend it, and don't push it in with a tool." }, loose: true }], members: [{ id: on.fixed.member, name: "Case", holds: [{ port: [t.id, face.id] }] }], says: [`${about(id).name}: $${about(id).price.toFixed(2)}.`] };
  } };
