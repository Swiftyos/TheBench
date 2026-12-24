// How a machine gets its electricity: the charger that suits its battery, or the supply it stays plugged into, and the socket either one goes in.
import type { Built, Comp } from "../model";
import { bit, metal, part, type Bought } from "../shelf";
import { box, cut, join, rod } from "../solid";
import type { Kit } from "./kit";

const DARK = "#23221f", r1 = (n: number) => Math.round(n * 10) / 10;
/** Runs once everything has been weighed, after whoever else asked. */
export const after = (k: Kit, f: (b: Built) => void) => { const was = k.m.m.after; k.m.m.after = (b) => { was?.(b); f(b); }; };
/** Joins up a loose end of the wiring once it's drawn, unless somebody already has. */
export const finish = (k: Kit, net: string, f: (at: Comp) => void) => after(k, (b) => { const on = b.m.comps.filter((c) => c.pins.some((p) => p.net === net)); if (on.length === 1) f(on[0]); });
/** More than the small slide switch is made for, so it gets a rocker. */
export const firm = (k: Kit) => !k.o.plug && (k.m.m.wiring?.amps?.[1] ?? 0) > 6;

/** Volts plug-in supplies are really sold in. */
const SOLD = [5, 9, 12, 15, 19, 24, 36, 48];
/** The one to buy for something that wants about this many. Motors and boards made for a 7.4 V battery are as happy on 12, and far more of those are sold. */
export const soldFor = (volts: number) => (volts > 5.5 && volts <= 12.9 ? 12 : SOLD.find((v) => v >= volts * 0.97) ?? 48);

/** The charger for a pack: its volts when full, and enough amps to fill it overnight without hurrying it. A LiFePO4 pack stops at fewer volts a cell, so the wrong charger would burn it. */
export const chargerFor = (pack: { chem: string; cells: number; ah: number }) => { const lfp = pack.chem === "lfp", volts = r1(pack.cells * (lfp ? 3.65 : 4.2)), amps = [2, 3, 5, 10].find((a) => a >= pack.ah / 8) ?? 10; return { volts, amps, hours: (pack.ah / amps) * 1.15, stuff: lfp ? "LiFePO4" : "lithium-ion", price: Math.round(6 + volts * amps * 0.18) }; };
/** The usual round plug carries 5 A. The one with the fatter pin carries 10. */
export const barrel = (k: Kit) => { const pack = k.m.m.packs[0], amps = k.o.plug ? (k.m.m.wiring?.amps?.[1] ?? 0) * 1.2 : pack ? chargerFor(pack).amps : 2; return amps > 4.5 ? "5.5 × 2.5 mm, 10 A" : "5.5 × 2.1 mm"; };

/** Says what fills the battery, puts it on the shopping list and wires its socket in. On one cell the socket feeds the charger board, so any phone charger will do. More cells in a row want a charger made for that many, and the pack's own board stops it at the top. Once only, whoever asks first. */
export const charging = (k: Kit, /** None if the sun or the wind does it all. */ jack?: Bought) => {
  const pack = k.m.m.packs[0]; if (k.o.plug || !pack || k.gear.charged) return; k.gear.charged = true; const n = pack.cells, c = chargerFor(pack), one = k.volts <= 5.5, wind = k.has("wind-rotor"), sun = wind || k.has("suntop", "sunlet", "solar", "sun-tracker", "sun-panel") || !!k.sets[k.o.blocks[0].id]?.sun, long = c.hours < 1.5 ? "about an hour" : `about ${Math.round(c.hours)} hours`;
  if (jack) after(k, (b) => { const all = b.m.comps, board = all.find((x) => /charger board$/.test(x.value)); if (one && board) { board.pins.push({ no: String(board.pins.length + 1), name: "USB", net: "VUSB" }); const sw = all.find((x) => x.kind === "SW"), pin = (x: Comp, name: string) => x.pins.find((p) => p.name === name)!, own = all.filter((x) => x !== sw && x !== board && x.kind !== "C" && x.pins.some((p) => p.net === "VSW")); /* Off has to mean off for the rest, but the charger board stays on the battery, or it could never charge while it's off. */ if (sw) { pin(board, "IN+").net = pin(sw, "1").net; if (!own.length) { pin(board, "OUT+").net = pin(sw, "1").net = "5V_BOARD"; pin(sw, "2").net = "5V"; for (const x of all) if (x.kind === "C") for (const p of x.pins) if (p.net === "VSW") p.net = "5V"; } } } k.m.comp("A", "module", jack.name, one && board ? [["+", "VUSB"], ["-", "GND"]] : [["+", all.some((x) => x.kind === "F") ? "VFUSE" : "VBAT"], ["-", "GND"]]); });
  if (!jack) k.log("Charging", wind ? "The wind does it" : "The sun does it", "Its charge controller fills the battery and stops when it's full");
  else if (one) k.log("Charging", "USB-C, from any phone charger", "Its charger board fills the battery whether it's switched on or off, and runs everything else at the same time");
  else { k.log("Charging", `${c.volts} V ${c.stuff} charger, in the round socket`, `${n} cells in a row need a charger made for ${n}. An ordinary supply doesn't know when to stop${sun ? ". The sun does most of it, so you may never need one" : `. It takes ${long}`}`); if (!sun) k.m.extra(`${c.volts} V, ${c.amps} A charger for ${n} ${c.stuff} cells in a row, ${barrel(k)} plug, approved (CE or UL)`, 1, c.price, "stops by itself when the battery is full"); }
  if (!jack) return; k.step("Charge the battery", `${one ? "Plug any phone charger into the USB-C socket" : sun ? "Leave it in the sun for a day" : `Plug the ${c.volts} V charger into the wall first, then into the socket. It takes ${long} from empty`}. Do it with the machine switched off, on something that can't burn, where you can see it. Never leave it charging while you sleep or go out, and stop if the battery gets hot, swells or smells.${one || sun ? "" : ` Use only a charger for ${n} ${c.stuff} cells: one made for another number can set it alight.`}`, [], 86);
};
/** The supply for something that stays plugged in, on the shopping list. */
export const supplied = (k: Kit) => { if (!k.o.plug || !k.brain || k.gear.supplied) return; k.gear.supplied = true; const v = k.volts, a = Math.max(2, Math.ceil((k.m.m.wiring?.amps?.[1] ?? 0) * 1.2)) /* As on the drawing. */; k.m.extra(`${v} V, ${a} A plug-in supply, approved (CE or UL)`, 1, Math.round(6 + v * a * 0.15), "all the mains stays inside a sealed box you buy"); };

/** What the charger or the supply plugs into, looking out along z, its rim on the outside of a wall this thick. Nominal: the round ones screw into an 8 mm hole. */
export const chargePort = (k: Kit, thick: number): { b: Bought; hole: number } => {
  const kind = barrel(k), wet = k.o.lives === "outside", one = !k.o.plug && k.volts <= 5.5, use = k.o.plug ? "for the supply" : "for charging";
  if (one) return { hole: 12, b: { ...part("usb-c-round", `USB-C socket for the charger, on a short lead, 12 mm round, with a nut${wet ? " and a rubber cap" : ""}`, 0.009, wet ? 6 : 5, [bit(join(cut(rod(7.4, 2, "z", [0, 0, 1]), box(9.2, 3.4, 5, [0, 0, 1.4])), cut(rod(5.8, 13, "z", [0, 0, -6.5]), box(9.2, 3.4, 9, [0, 0, -2.4]))), DARK), metal(cut(rod(8, 2.4, "z", [0, 0, -thick - 1.2], 6), rod(5.8, 4, "z", [0, 0, -thick - 1.2])))], { size: "12 mm hole" }), fix: "its own nut" } };
  return { hole: 8, b: { ...part("dc-jack-round", `DC socket ${use}, ${kind}, with a nut${wet ? " and a rubber cap" : ""}`, 0.007, wet ? 2.5 : 1.5, [bit(cut(join(rod(5.6, 1.8, "z", [0, 0, 0.9]), rod(3.9, 9.5, "z", [0, 0, -4.75])), rod(2.75, 9, "z", [0, 0, -0.6])), DARK), metal(join(rod(kind.includes("2.5") ? 1.25 : 1.05, 7, "z", [0, 0, -3.2]), cut(rod(5.6, 2, "z", [0, 0, -thick - 1], 6), rod(3.9, 4, "z", [0, 0, -thick - 1])), box(3, 0.6, 4, [0, 2.2, -11.4]), box(3, 0.6, 4, [0, -2.2, -11.4])))], { size: "8 mm hole, 5.5 mm plug" }), fix: "its own nut" } };
};
