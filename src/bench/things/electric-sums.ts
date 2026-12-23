// The sums a small electronic thing needs: how long it lasts, whether the far end of a strip gets its volts, how warm the case gets, and whether anybody can see it, hear it or read it.
import { finding, type Finding } from "../lab/finding";
import { airIn, areaOf, settled, type Case, type Warm } from "../lab/heat";
import { STUFF, type Mat } from "../machine/stuff";
import type { Program } from "./electric-acts";
import { HOST, PIXEL, TINTS } from "./electric-shelf";
import type { Plan } from "./electric-wiring";

const R = Math.round, min = Math.min, r1 = (v: number) => Math.round(v * 10) / 10;
/** What the program was seen to do: share of full light on average and at most, the shares of the time it makes a noise and is awake, and how many times a second it wakes from a long wait. */
export type Duty = { share: number; peak: number; loud: number; awake?: number; looks?: number };
/** A booster board passes on this much of what it takes (nominal). */
const BOOST = 0.88;
/** Milliamps on average, at the battery or at the 5 V supply. A program that hands back long waits lets the chip doze in between, and joins the Wi-Fi only to send something. */
export function eaten(p: Plan, prog: Program | null, d: Duty, most = 1): { ma: number; chip: number; lights: number; rest: number } {
  const c = p.chip, code = prog?.code ?? "", wifi = /\b(tell|plug|page|now)\(/.test(code) && c?.can.includes("wifi"), off = prog?.deep ? c?.off : undefined, each = /* seconds it's busy each time it wakes: starting again, drawing on paper, joining the Wi-Fi */ 0.06 + (off ? 0.6 : 0) + (p.got.some((g) => g.use.m.id === "paper") ? 2.5 : 0) + (wifi && /\b(now|page)\(/.test(code) ? 8 : 0), nap = min(1, (d.awake ?? 1) + (d.looks ?? 0) * each), awake = c ? c.ma[(wifi && nap > 0.9) || c.can.includes("linux") ? 1 : 0] : 0, chip = c ? awake * nap + (off ?? (c.ma[3] || awake)) * (1 - nap) : 0;
  const lights = p.lit.reduce((s, l) => s + l.l.n * (PIXEL.idle + 3 * PIXEL.ma * (l.l.weak ?? 1) * most * d.share), 0) + p.leds.reduce((s, l) => s + l.ma * l.l.n * d.share, 0), rest = p.got.reduce((s, g) => { const m = g.use.m; return s + (m.does.includes("tone") || m.does.includes("clip") ? (m.id === "beeper" ? 0 : 4) + m.ma[0] * d.loud : m.coil || m.id === "servo" || m.id === "relay" ? m.ma[0] * 0.03 : m.ma[0]); }, 0);
  const all = chip + lights + rest, k = p.boost ? 5 / (3.7 * BOOST) : 1; return { ma: all * k, chip: chip * k, lights: lights * k, rest: rest * k };
}
export const spell = (h: number) => (h < 2 ? `${R(h * 60)} minutes` : h < 48 ? `${h < 10 ? r1(h) : R(h)} hours` : h < 24 * 60 ? `${R(h / 24)} days` : `${R(h / 24 / 30)} months`);
/** What its battery holds, in mAh at the voltage it hands out. A power bank counts its cells at 3.7 V, hands out 5 V, and loses about a seventh on the way (nominal). */
export const holds = (p: Plan): number => (p.cell ? p.cell.mah : p.bank ? (p.bank * 3.7 * 0.85) / 5 : Infinity);
/** Runs as long as it's meant to on what's in it. */
export function lasts(p: Plan, ma: number, want: number, per = "one charge"): Finding { const mah = holds(p), h = mah / ma; return finding({ id: "lasts", name: "Running time", value: h, limit: want, unit: "h", better: "more", says: `It runs for about ${spell(h)} on ${per}.`, how: "What the battery holds against what it takes on average, from running its program", sums: [["Battery, what you can count on", `${R(mah)} mAh`], ["Takes on average", `${r1(ma)} mA`], ["Lasts", `${r1(h)} h`]], source: "Currents from the makers' sheets where they were read, and nominal for the rest", limits: "Batteries hold less when they're cold or old" }); }
/** The supply has enough to give, even with every light full on. */
export function fed(p: Plan): Finding { const need = p.peak / 1000, amps = p.supply!.amps; return finding({ id: "fed", name: "Power supply", value: need, limit: amps, unit: "A", better: "less", says: `At its hungriest it takes ${need.toFixed(1)} A, and ${p.supply === HOST ? "a computer's USB socket" : "the supply"} gives ${amps} A.`, how: "Every part at its most at the same moment, and 60 mA for each LED", sums: [["All at once", `${R(p.peak)} mA`], ["Supply", `${amps} A`]] }); }
/** Ohms there and back in a metre of 10 mm strip: about 3 mm of 0.07 mm copper each way. Worked out, not measured. */
export const STRIP = (2 * 0.0172) / (3 * 0.07);
/** The far end of a strip fed from one end, with its lights at `share`. Current falls away along it, so it loses half of what it would if they were all at the end. */
export function far(metres: number, per: number, share: number, volts = 5, ends = 1): Finding { const amps = metres * per * ((3 * PIXEL.ma * share + PIXEL.idle) / 1000), l = metres / ends, lost = ((amps / ends) * STRIP * l) / 2 / (ends > 1 ? 2 : 1), v = volts - lost; return finding({ id: "far", name: "Far end of the strip", value: v, limit: 4.4, unit: "V", better: "more", says: `The last light still gets ${v.toFixed(1)} V, so white stays white all along.`, how: `Current along the strip, falling away light by light, through its copper. Fed from ${ends > 1 ? "both ends" : "one end"}`, sums: [["Current at its brightest", `${amps.toFixed(2)} A`], ["Copper, there and back", `${STRIP.toFixed(2)} Ω a metre`], ["Lost by the end", `${lost.toFixed(2)} V`]], source: "The LEDs work from 3.7 V. Blue fades first, so 4.4 V is asked for", limits: "Copper worked out from its size, not measured" }); }
/** How warm the case and what's in it get. */
export function warms(p: Plan, eats: { chip: number; lights: number; rest: number }, c: Case, mat: Mat, room = 25): Finding {
  const volts = p.boost ? 3.7 : p.volts[0], w = Math.max(0.02, ((eats.chip + eats.lights + eats.rest) * volts) / 1000), hot_ = (eats.chip * volts) / 1000, chip = p.boards.find((b) => b.what === "computer"), parts: Warm[] = [{ w: hot_, area: chip ? areaOf(chip.size) * 1.3 : 0.001, max: 70 }, { w: w - hot_, area: areaOf(c.size.map((v) => v * 0.5) as [number, number, number]), max: 70 }], [top] = settled(c, parts, room), air = room + airIn(c, w).rise, soft = STUFF[mat].hot, plastic = air / soft > top / 70;
  return finding({ id: "warm", name: "Heat inside", value: plastic ? air : top, limit: plastic ? soft : 70, unit: "°C", better: "less", says: `In a ${room} °C room the air inside settles at ${R(air)} °C and the board at ${R(top)} °C.`, how: "Everything used inside the case ends up as heat, and leaves through its walls. The case mustn't go soft, and the board is happy up to 70 °C", sums: [["Heat", `${w.toFixed(2)} W`], ["Case", `${c.size.map(R).join(" × ")} mm`], ["Air inside", `${R(air)} °C, and ${STUFF[mat].name} goes soft at ${soft} °C`], ["Board", `${R(top)} °C`]], source: "Small boards like these are rated to 85 °C", limits: "Not for a sunny windowsill or a car: add 20 °C there" });
}

// ---- light ----
/** Lumens from WS2812 LEDs showing this colour: their candela straight ahead times pi, for a light that fades to the sides the ordinary way. */
export const lumens = (n: number, share = 1, c: readonly number[] = [255, 255, 255]) => ((n * PIXEL.mcd.reduce((s, m, i) => s + (m * c[i]) / 255, 0)) / 1000) * Math.PI * share;
/** An ordinary round LED sends its light in a cone about 30° wide. */
export const lumens5 = (tint: string, ma: number) => (TINTS[tint].mcd / 1000) * (ma / 20) * 2 * Math.PI * (1 - Math.cos((15 * Math.PI) / 180));
/** What gets through: a thin white print, frosted glass, clear glass, tracing paper (nominal). */
export const THROUGH = { print: 0.45, frosted: 0.7, clear: 0.9, paper: 0.55, none: 1 } as const;
/** What each job needs, in lux, and how far away it's needed. */
export const JOBS = { seen: { lux: 0.3, m: 1, says: "to be seen from across a dark room" }, path: { lux: 1, m: 1, says: "to find your way in the dark" }, mood: { lux: 1, m: 1, says: "as much as a real candle" }, read: { lux: 300, m: 0.4, says: "to read by" } } as const;
/** Bright enough for what it's for. `lm` is what comes out of it, `into` how much of the space round it that goes into: 1 for all round, 0.5 for one side. */
export function bright(lm: number, job: keyof typeof JOBS, into = 1): Finding { const j = JOBS[job], lux = lm / (4 * Math.PI * into) / j.m ** 2; return finding({ id: "bright", name: "Brightness", value: lux, limit: j.lux, unit: "lux", better: "more", says: `It gives ${lux < 3 ? r1(lux) : R(lux)} lux ${j.m === 1 ? "a metre" : `${j.m * 1000} mm`} away: ${job === "mood" ? (lux < 1.5 ? "about as much as a real candle" : `about as much as ${R(lux)} candles`) : `enough ${j.says}`}.`, how: "Light from the LEDs, less what the shade keeps, spread over the space round it", sums: [["Out of the shade", `${lm < 10 ? r1(lm) : R(lm)} lm`], [`At ${j.m} m`, `${r1(lux)} lux`], ["Wanted", `${j.lux} lux`]], source: "WS2812B sheet for the LEDs. One candle gives 1 lux a metre away, 1 lux is what EN 1838 asks of an escape route, and 300 to 500 lux is EN 12464-1 for reading" }); }

/** How far off a small light is noticed by day. `lm` goes into this share of the space round it. */
export function noticed(lm: number, into: number, m: number): Finding { const cd = lm / (4 * Math.PI * into), far = Math.sqrt(cd / 1e-3); return finding({ id: "noticed", name: "Seen by day", value: far, limit: m, unit: "m", better: "more", says: `By day it catches the eye from ${R(far)} m away, and in the dark from much further.`, how: "A light is noticed by day when it puts a thousandth of a lux on your eye, and light thins out with the square of the distance", sums: [["Straight ahead", `${(cd * 1000).toFixed(0)} thousandths of a candela`], ["Wanted at the eye", "0.001 lux"]], source: "IALA R0202 (E200-2), daytime range of signal lights", limits: "Not against the sun" }); }

// ---- sound ----
/** Decibels a metre away: a small buzzer on 3.3 V, and a 40 mm speaker with a watt in it (both nominal). */
export const DB = { beeper: 62, speaker: 84 } as const;
/** Loud enough to be heard `m` metres away over whatever else is going on. */
export function heard(id: keyof typeof DB, m: number, over = 45, doing = "a quiet house"): Finding { const db = DB[id] - 20 * Math.log10(m); return finding({ id: "heard", name: "Loudness", value: db, limit: over, unit: "dB", better: "more", says: `Its ${id === "beeper" ? "beep" : "speaker"} is ${R(db)} dB ${m === 1 ? "a metre" : m < 1 ? `${R(m * 100)} cm` : `${m} m`} away, which carries over ${doing}.`, how: "Sound loses 6 dB each time the distance doubles", sums: [["At 1 m", `${DB[id]} dB`], [`At ${m} m`, `${R(db)} dB`], ["Has to beat", `${over} dB`]], source: "Loudness of the part is nominal", limits: "A shut door takes about 20 dB off" }); }

// ---- reading ----
/** Big letters on each screen, in millimetres, as the driver draws them, and how many fit. */
export const TALL: Record<string, number> = { oled: 4.4, oled13: 5.8, lcd: 5, tft: 11.5, tft28: 13.5, paper: 14, digits: 14.2, ticker: 27, hdmi7: 30, hdmi35: 14 };
/** Can be read from as far away as people will stand. */
export function readable(mm: number, m: number): Finding { const best = mm / 1000 / Math.tan((16 / 60) * (Math.PI / 180)); return finding({ id: "read", name: "Reading it", value: best, limit: m, unit: "m", better: "more", says: `Its ${mm < 10 ? r1(mm) : R(mm)} mm figures can be read from ${best < 3 ? r1(best) : R(best)} m away.`, how: "Letters have to look at least 16 sixtieths of a degree tall", sums: [["Figures", `${r1(mm)} mm`], ["Furthest", `${r1(best)} m`], ["Read from", `${m} m`]], source: "ISO 9241-303, least height of letters on screens" }); }
