// How the kind of drone changes with what it has to do. Small ones are one printed piece, bigger ones fold, bigger still have tube arms, and the biggest are lifted by motors as heavy as a car battery.
// The rule running through it: lift comes from moving a lot of air slowly, so a bigger job gets bigger propellers first. More motors come last, and then as pairs on the same four arms, when the propellers have run out of room or when a dead motor mustn't mean a fall.
// It's sums only, with no simulator, so the settings can use it. The builder then works everything out again properly.
import type { Set as Choices, Slot } from "../family";
import { CHEMS, EYES, packs, UNITS, type Chem } from "../airparts";
import { G } from "../power";

export type Frame = "flat-plate" | "guarded" | "folding" | "tube-arms" | "big-arms";
export const FRAMES: Record<Frame, string> = { "flat-plate": "Flat carbon plates, for racing and tinkering", guarded: "Rings round the propellers, for flying near people", folding: "A slim body with folding arms", "tube-arms": "Carbon tube arms on tall legs", "big-arms": "Thick folding arms, for farm and cargo loads" };
export type Kit = "nothing" | "on-hook" | "cargo-box" | "on-winch" | "spray-tank" | "dry-spreader" | "sensor-mount";
export const KITS: Record<Kit, string> = { nothing: "Nothing but its camera", "on-hook": "A parcel on a hook that lets go", "cargo-box": "A cargo box between its legs", "on-winch": "A load on a winch line", "spray-tank": "A tank and spray nozzles", "dry-spreader": "A hopper that spreads seed or feed", "sensor-mount": "Sensors on a quick-release mount" };
export type Sense = "nothing-extra" | "ahead" | "behind" | "see-round" | "lidar" | "radar" | "everything";
export const SENSES: Record<Sense, string> = { "nothing-extra": "None, the pilot looks out", ahead: "Infrared ahead and a camera below", behind: "Cameras below and behind", "see-round": "Cameras on every side", lidar: "Cameras on every side and a laser", radar: "Radar and cameras, through dust and spray", everything: "Radar, lasers and cameras together" };
/** Which way each lot looks. Everything that looks at all looks down, for landing and for holding still where there's no GPS. */
export const eyesOf = (s: Sense) => ({ front: s !== "nothing-extra" && s !== "behind" && s !== "ahead", back: s !== "nothing-extra" && s !== "ahead", below: s !== "nothing-extra", laser: s === "lidar" || s === "everything", infrared: s === "ahead", radar: s === "radar" || s === "everything" });
/** What the best drones of each kind carry. The dearer its camera or its load, and the more people it flies near, the more it needs to see. */
export function suite(frame: Frame, eye: string, kit: Kit, payload: number, rotors: string): Sense {
  if (frame === "flat-plate") return "nothing-extra";
  if (frame === "guarded" || frame === "folding") return eye === "cam-wide" ? "behind" : eye === "cam-three" ? (frame === "guarded" ? "ahead" : "see-round") : eye === "cam-map" || eye === "cam-heat" ? "see-round" : eye ? "lidar" : "see-round";
  if (kit === "sensor-mount") return "everything"; if (kit === "nothing") return "see-round";
  return payload > 45000 && rotors === "4x2" ? "everything" : frame === "tube-arms" ? "see-round" : "radar";
}

/** Which propellers go with which frame, smallest first. */
export const PROPS: Record<Frame, string[]> = { "flat-plate": ["3", "5", "7", "10"], guarded: ["3", "6"], folding: ["6", "9", "11"], "tube-arms": ["16", "24"], "big-arms": ["34", "43", "48", "56", "63"] };
export const LAYOUTS: Record<Frame, string[]> = { "flat-plate": ["4", "6", "8"], guarded: ["4"], folding: ["4"], "tube-arms": ["4", "6"], "big-arms": ["4", "4x2"] };
export const frameOf = (prop: string): Frame => (Object.keys(PROPS) as Frame[]).find((f) => PROPS[f].includes(prop)) ?? "flat-plate";
/** Kilograms each propeller is happy holding up all day, with as much again in hand. */
const HOLDS: Record<string, number> = { 3: 0.11, 5: 0.5, 6: 0.085, 7: 0.75, 9: 0.28, 10: 1.35, 11: 0.42, 16: 1.35, ...Object.fromEntries(UNITS.map((u) => [String(u.inches), u.rated])) };
const CELLS: Record<string, number> = { 3: 2, 5: 6, 6: 2, 7: 6, 9: 4, 10: 6, 11: 4, 16: 6, ...Object.fromEntries(UNITS.map((u) => [String(u.inches), u.cells])) };
/** Kinds of battery each frame can take. Small ones want light ones; a farm drone wants one that's full again in ten minutes. */
export const CHEMSOF: Record<Frame, Chem[]> = { "flat-plate": [], guarded: ["pouch"], folding: ["pouch"], "tube-arms": ["round", "solid", "pouch"], "big-arms": ["farm"] };
/** Two rotors turning in the same column of air need this much more power than two on their own. Momentum theory says up to 1.28 and tests say 1.16 to 1.25. */
export const STACKED = 1.22;
/** What a coaxial lower propeller finds: air already on its way down, at the speed the upper one gave it. In turns-and-diameters, so it holds at any speed. */
export const downwash = (ct: number) => Math.sqrt((2 * ct) / Math.PI);
/** Share of battery power that ends up as lift, set against the simulator's propellers from 2.5 to 63 inches. */
export const share = (inches: number) => Math.min(0.53, 0.275 + 0.062 * Math.log(inches));
export const hoverWatts = (kg: number, inches: number, columns: number, stacked = false) => { const T = (kg * G) / columns, A = (Math.PI * (inches * 0.0254) ** 2) / 4; return stacked ? (columns * STACKED * 2 * (T / 2) ** 1.5) / Math.sqrt(2 * 1.225 * A) / share(inches) : (columns * T ** 1.5) / Math.sqrt(2 * 1.225 * A) / share(inches); };

/** What the gear for a load weighs, besides the load, kg. */
export const gear = (kit: Kit, kg: number): number => ({ nothing: 0, "on-hook": 0.11 + kg * 0.006, "cargo-box": 0.6 + kg * 0.05, "on-winch": 0.9 + kg * 0.042, "spray-tank": 2.2 + kg * 0.075, "dry-spreader": 2.4 + kg * 0.065, "sensor-mount": 0.16 })[kit];
/** A falling load is worse than a falling drone, so what flies cargo over places people may be keeps flying on seven motors. */
export const mustStayUp = (kit: Kit, kg: number) => (kit === "cargo-box" || kit === "on-winch") && kg > 8;

/** Wind an ordinary camera drone holds still in, m/s. DJI says 10.7 to 12 for its own. */ export const USUAL_WIND = 12;
export type Mission = { /** Average wind it has to hold still in, m/s. */ wind?: number; payload: number; minutes: number; kit: Kit; eye: string; sense: Sense; limit: number; frame?: Frame; prop?: string; rotors?: string; style: string; camera: boolean; dock: boolean };
export type Pick = { frame: Frame; prop: string; rotors: string; kg: number; minutes: number; ok: boolean; why: string };
/** Weight without a battery or a load: what the builder's own designs come to, within about a tenth. */
export function bare(m: Mission, prop: string, rotors: string, f: Frame = m.frame ?? frameOf(prop)): number {
  const inches = Number(prop), eye = m.camera ? (EYES[m.eye]?.g ?? 29) / 1000 : 0, n = rotors === "4x2" ? 8 : Number(rotors), extra = m.sense === "nothing-extra" ? 0 : f === "guarded" || f === "folding" ? ({ ahead: 0.009, behind: 0.01, "see-round": 0.0115, lidar: 0.015, radar: 0.015, everything: 0.015 } as Record<string, number>)[m.sense] : m.sense === "everything" ? (m.kit === "sensor-mount" ? 0.45 : 0.92) : m.sense === "radar" ? 0.6 : m.sense === "lidar" ? 0.35 : 0.08;
  if (f === "flat-plate") return (inches === 3 ? 0.035 : inches === 5 ? 0.07 : inches === 7 ? 0.105 : 0.21) * n + 0.12 + eye;
  if (f === "guarded" || f === "folding") return (prop === "3" ? 0.092 : prop === "6" ? (f === "guarded" ? 0.136 : 0.12) : prop === "9" ? 0.337 : 0.515) + eye + extra;
  const u = UNITS.find((x) => x.inches === inches), own = u ? (u.g / 1000) * n : 0.215 * n, D = inches / 24;
  return own + (f === "tube-arms" ? 0.55 + 1.05 * D ** 1.6 : 2.1 + 2.9 * D ** 1.9) + gear(m.kit, m.payload / 1000) + eye + extra;
}
/** The whole weight and how long it hovers on the lightest battery that does the job, or on the best there is. */
export function guess(m: Mission, prop: string, rotors: string, f: Frame = m.frame ?? frameOf(prop)): { kg: number; minutes: number; ok: boolean; short: "lift" | "time" | "weight" | "" } {
  const inches = Number(prop), stacked = rotors === "4x2", columns = stacked ? 4 : Number(rotors), n = stacked ? 8 : columns, dry = bare(m, prop, rotors, f) + m.payload / 1000, most = HOLDS[prop] * n * (stacked ? 0.86 : 1) * (mustStayUp(m.kit, m.payload / 1000) && stacked ? 0.97 : 1), idle = (f === "guarded" || f === "folding" ? 4 : f === "flat-plate" ? 9 : 25) + (m.camera ? EYES[m.eye]?.watts ?? 0 : 0), cells = CELLS[prop];
  const list = f === "flat-plate" ? [0.45, 0.65, 0.85, 1.1, 1.3, 1.5, 1.8, 2.2, 3, 4, 5, 6, 8, 10, 12].map((ah) => ({ kg: cells * ah * 0.027, wh: cells * 3.7 * ah, burst: ah * 90, steady: ah * 45, cells })) : packs(cells, CHEMSOF[f], f === "big-arms" ? 2 : f === "tube-arms" ? 2 : 1).map((p) => ({ ...p }));
  let best = { kg: dry + list[0].kg, minutes: 0, ok: false, short: "lift" as "lift" | "time" | "weight" | "" };
  for (const p of list) { const kg = dry + p.kg, watts = hoverWatts(kg, inches, columns, stacked) + idle, amps = watts / (p.cells * 3.6), minutes = (p.wh * 0.8 * 60) / (m.kit === "sensor-mount" ? hoverWatts(kg - m.payload / 1000, inches, columns, stacked) + idle : watts), lift = kg <= most * 1.001, feeds = amps <= p.steady && amps * 2.2 <= p.burst, light = !m.limit || kg * 1000 <= m.limit; if (!feeds) continue; const ok = lift && light && minutes >= m.minutes * 0.97; if (ok) return { kg, minutes, ok, short: "" }; if (lift && light && minutes > best.minutes) best = { kg, minutes, ok: false, short: "time" }; else if (!best.minutes) best = { kg, minutes: 0, ok: false, short: lift ? "weight" : "lift" }; }
  return best;
}
/** Which frames could do this at all, going by what it carries and who it's for. */
export function frames(m: Mission): Frame[] {
  if (m.frame) return [m.frame]; const kg = m.payload / 1000, e = EYES[m.eye];
  if (m.kit === "spray-tank" || m.kit === "dry-spreader") return ["big-arms"]; if (m.kit === "sensor-mount") return ["tube-arms", "big-arms"]; if (m.kit !== "nothing") return kg > 6 ? ["big-arms"] : ["tube-arms", "big-arms"]; if (kg > PLATE_LOAD) return ["tube-arms", "big-arms"];
  if (m.camera && m.eye === "cam-cine") return ["tube-arms", "big-arms"]; if (m.camera && e && kg === 0) return m.eye === "cam-half" || m.eye === "cam-wide" || m.eye === "cam-round" ? ["guarded", "folding"] : ["folding", "guarded", "tube-arms"];
  if (m.limit && m.limit < 420 && kg === 0) return ["folding", "guarded", "flat-plate"]; return ["flat-plate", "tube-arms", "big-arms"];
}
const memo = new Map<string, Pick>(), PLATE_LOAD = 1.5;
/** The smallest thing that does the job. It tries each propeller in turn, then pairs of them, and stops at the first that lifts it, for long enough, within the weight. */
export function choose(m: Mission): Pick {
  const key = JSON.stringify(m), had = memo.get(key); if (had) return had; const kg = m.payload / 1000, up = mustStayUp(m.kit, kg), tried: (Pick & { short: string })[] = [];
  const carries = (p: string, f: Frame) => !m.camera || !m.eye || eyesFor(p, f).includes(m.eye), all = frames(m).flatMap((f) => PROPS[f].filter((p) => (m.prop ? p === m.prop : /* The little ones' motors can't turn fast enough to keep up with a strong wind, and rings catch it. */ !(m.wind && (f === "guarded" || (f === "folding" && p !== "9" && carries("9", f)))) && (f !== "flat-plate" || p !== "3") && carries(p, f))).map((p) => ({ f, p }))), list = all.length ? all : [{ f: frameOf(m.prop ?? "5"), p: m.prop ?? "5" }];
  const layouts = m.rotors ? [m.rotors] : up ? ["4x2"] : ["4", "4x2"]; let out: Pick | undefined;
  for (const l of layouts) for (const { f, p } of list) { if (out || !LAYOUTS[f].includes(l)) continue; const g = guess(m, p, l, f), pick = { frame: f, prop: p, rotors: l, kg: g.kg, minutes: g.minutes, ok: g.ok, why: "", short: g.short }; tried.push(pick); if (g.ok) out = { ...pick, why: reason(pick, tried, up) }; }
  // Nothing does it all. The one that lifts it and stays up longest comes next, and the builder says what falls short.
  if (!out) { const best = tried.filter((t) => t.minutes).sort((a, b) => b.minutes - a.minutes)[0] ?? tried.at(-1)!; out = { ...best, ok: false, why: best ? reason(best, tried, up) : "" }; }
  if (memo.size > 500) memo.clear(); memo.set(key, out); return out;
}
/** Why this one, in a line or two. */
function reason(p: Pick, tried: (Pick & { short: string })[], up: boolean): string {
  const last = tried.filter((t) => t !== p && t.prop !== p.prop).at(-1), smaller = last && Number(last.prop) < Number(p.prop) ? last : undefined, big = p.frame === "tube-arms" || p.frame === "big-arms";
  if (p.rotors === "4x2") return `${up ? "If one motor stops the load mustn't fall, so there are eight" : `Four propellers can't hold that, even at ${PROPS["big-arms"].at(-1)} inches`}. They sit in pairs on four arms, because eight in a ring would be twice as wide`;
  return `${smaller ? `${smaller.prop} inch propellers ${smaller.short === "lift" ? "couldn't hold it up" : smaller.short === "weight" ? "made it too heavy" : "ran out too soon"}` : p.ok ? "These are the smallest propellers that will do" : "Nothing here does all of it, and this comes nearest"}${big ? ". Turning bigger ones slowly takes less power than adding motors" : ""}`;
}
export const chemName = (c: Chem) => CHEMS[c].name;

// ---- what follows from what, for the settings ----
/** What each kind of job carries when nobody said, grams. */
const LOADS: Record<Kit, number> = { nothing: 0, "on-hook": 2000, "cargo-box": 10000, "on-winch": 10000, "spray-tank": 10000, "dry-spreader": 10000, "sensor-mount": 1000 };
const holds = (prop: string, n: number) => (HOLDS[prop] ?? 1) * n;
/** Minutes worth having for each job. A sprayer's tank is empty in five, and a camera drone that lands after ten is a nuisance. */
export function usualMinutes(kit: Kit, eye: string, frame: Frame | "", payload: number): number {
  if (kit === "spray-tank" || kit === "dry-spreader") return 5; if (kit === "sensor-mount") return 36; if (kit !== "nothing" || payload > PLATE_LOAD * 1000) return payload > 40000 ? 6 : payload > 8000 ? 12 : 16; if (frame === "flat-plate") return 8;
  return ({ "cam-half": 14, "cam-wide": 16, "cam-round": 16, "cam-three": 22, "cam-inch": 24, "cam-twin": 32, "cam-trio": 36, "cam-map": 34, "cam-heat": 34, "cam-cine": 20 } as Record<string, number>)[eye] ?? (frame === "guarded" ? 14 : frame === "folding" ? 22 : frame === "" ? 8 : 16);
}
export const usualLoad = (now: Choices, given: ReadonlySet<string> = new Set()): number => { const kit = now.kit as Kit; if (!LOADS[kit]) return 0; if (!given.has("prop") || !["tube-arms", "big-arms"].includes(frameOf(String(now.prop)))) return LOADS[kit]; const most = holds(String(now.prop), now.rotors === "4x2" ? 7 : 4) * 1000; return kit === "sensor-mount" ? Math.min(6000, most * 0.12) : most * 0.32; };
/** What the settings say it has to do. A choice nobody made counts for nothing. */
export function missionOf(now: Choices, given: ReadonlySet<string>): Mission {
  const kit = (given.has("kit") ? now.kit : "nothing") as Kit, eye = given.has("eye") && now.eye !== "fpv" && now.camera !== false ? String(now.eye) : "", payload = given.has("payload") ? Number(now.payload) : usualLoad({ ...now, kit }, given), frame = given.has("frame") ? (now.frame as Frame) : undefined;
  const m: Mission = { payload, minutes: given.has("minutes") ? Number(now.minutes) : usualMinutes(kit, eye, frame ?? "", payload), kit, eye, sense: (given.has("sense") ? now.sense : "nothing-extra") as Sense, limit: Number(now.limit) || 0, style: String(now.style), camera: now.camera !== false, dock: false, ...(Number(now.wind) > USUAL_WIND ? { wind: Number(now.wind) } : {}), ...(frame ? { frame } : {}) };
  if (given.has("prop")) { const f = frames(m).find((x) => PROPS[x].includes(String(now.prop))); if (f) { m.frame = f; m.prop = String(now.prop); } } if (given.has("rotors")) m.rotors = String(now.rotors); return m;
}
/** The frame, propeller and layout that go with everything else that's been said. A plain drone stays the plain hobby one. */
export function fitting(now: Choices, given: ReadonlySet<string>): Pick {
  const m = missionOf(now, given), plain = m.kit === "nothing" && !m.wind && !m.eye && !m.limit && m.payload <= PLATE_LOAD * 1000 && (m.minutes <= 35 || m.frame === "flat-plate") && (m.frame ?? "flat-plate") === "flat-plate";
  if (plain) return { frame: "flat-plate", prop: m.prop ?? "5", rotors: m.rotors && LAYOUTS["flat-plate"].includes(m.rotors) ? m.rotors : "4", kg: 0, minutes: m.minutes, ok: true, why: "" };
  if (m.rotors && !frames(m).some((f) => LAYOUTS[f].includes(m.rotors!))) delete m.rotors; return choose(m);
}
const EYED: Record<string, string[]> = { 3: ["cam-half", "cam-wide", "cam-round"], 6: ["cam-three", "cam-inch", "cam-half", "cam-wide"], 9: ["cam-twin", "cam-inch", "cam-three", "cam-round"], 11: ["cam-trio", "cam-twin", "cam-heat", "cam-map"], 16: ["cam-wide", "cam-cine", "cam-heat", "cam-map", "cam-trio"], 24: ["cam-heat", "cam-wide", "cam-map", "cam-cine", "cam-trio"] };
/** Cameras each size can carry, its usual one first. */
export const eyesFor = (prop: string, f: Frame = frameOf(prop)): string[] => (f === "flat-plate" ? ["fpv"] : EYED[prop] ?? ["cam-wide", "cam-heat", "cam-map", "cam-cine"]);
const RIGS: Record<Frame, Kit[]> = { "flat-plate": ["nothing", "on-hook"], guarded: ["nothing"], folding: ["nothing"], "tube-arms": ["nothing", "on-hook", "cargo-box", "on-winch", "sensor-mount"], "big-arms": ["nothing", "on-hook", "cargo-box", "on-winch", "spray-tank", "dry-spreader", "sensor-mount"] };
const LOOKS: Record<Frame, Sense[]> = { "flat-plate": ["nothing-extra"], guarded: ["see-round", "nothing-extra", "ahead", "behind", "lidar"], folding: ["see-round", "nothing-extra", "ahead", "behind", "lidar"], "tube-arms": ["see-round", "nothing-extra", "lidar", "radar", "everything"], "big-arms": ["radar", "nothing-extra", "see-round", "lidar", "everything"] };
const NONE: ReadonlySet<string> = new Set();
/** Once a frame or a propeller has been chosen, only what fits it is on offer. Until then anything is, and the frame follows. */
const free = (given: ReadonlySet<string>) => !given.has("frame") && !given.has("prop");
export const PROP_NAMES: Record<string, string> = { 3: "3 inch, pocket size", 5: "5 inch, the usual", 6: "6 inch, slow and quiet", 7: "7 inch, goes further", 9: "9 inch, slow and quiet", 10: "10 inch, lifts more", 11: "11 inch, slow and quiet", 16: "16 inch, for big cameras", 24: "24 inch, for long flights with sensors", 34: "34 inch, for 5 to 15 kg", 43: "43 inch, for 10 to 20 kg", 48: "48 inch, for 15 to 30 kg", 56: "56 inch, for 25 to 40 kg", 63: "63 inch, for the heaviest loads" };
/** The settings a drone has besides the hobby one's: they all follow from each other unless somebody says. */
export const SCALED: Record<"frame" | "prop" | "rotors" | "kit" | "eye" | "sense" | "limit", Slot> = {
  frame: { id: "frame", name: "Frame", pick: FRAMES, usual: "flat-plate", says: "the kind of body, which follows from its job and its size", usually: (now, given = NONE) => fitting(now, given).frame, can: (now, given = NONE) => (given.has("kit") && now.kit !== "nothing") || (given.has("eye") && now.eye !== "fpv" && now.camera !== false) ? frames(missionOf(now, new Set([...given].filter((x) => x !== "frame" && x !== "prop")))) : Object.keys(FRAMES) },
  prop: { id: "prop", name: "Propeller size", pick: PROP_NAMES, usual: "5", says: "bigger propellers fly longer and lift more", usually: (now, given = NONE) => fitting({ ...now }, new Set([...given, "frame"])).prop, can: (now, given = NONE) => { const all = PROPS[now.frame as Frame], ok = given.has("eye") && now.eye !== "fpv" && now.camera !== false ? all.filter((p) => eyesFor(p, now.frame as Frame).includes(String(now.eye))) : all; return ok.length ? ok : all; } },
  rotors: { id: "rotors", name: "Propellers", pick: { 4: "Four", 6: "Six", 8: "Eight", "4x2": "Eight, in pairs on four arms" }, usual: "4", says: "how many propellers", usually: (now, given = NONE) => fitting(now, new Set([...given, "frame", "prop"].filter((x) => x !== "rotors"))).rotors, can: (now) => LAYOUTS[now.frame as Frame] },
  kit: { id: "kit", name: "Load gear", pick: KITS, usual: "nothing", says: "what holds the load, and what it does with it", usually: (now) => (Number(now.payload) > 0 && ["tube-arms", "big-arms"].includes(String(now.frame)) ? (Number(now.payload) > 8000 ? "cargo-box" : "on-hook") : "nothing"), can: (now, given = NONE) => (free(given) ? Object.keys(KITS) : RIGS[now.frame as Frame]) },
  eye: { id: "eye", name: "Camera kind", pick: { fpv: "A small camera to fly by", ...Object.fromEntries(Object.entries(EYES).map(([id, x]) => [id, x.says[0].toUpperCase() + x.says.slice(1)])) }, usual: "fpv", says: "which camera it carries, if it has one", usually: (now) => (now.style === "race" && now.prop === "3" ? "cam-wide" : Number(now.payload) > 0 && now.prop === "24" ? "cam-wide" : eyesFor(String(now.prop), now.frame as Frame)[0]), can: (now, given = NONE) => (free(given) ? ["fpv", ...Object.keys(EYES)] : eyesFor(String(now.prop), now.frame as Frame)) },
  sense: { id: "sense", name: "Eyes for obstacles", pick: SENSES, usual: "nothing-extra", says: "what it has for not hitting things", usually: (now) => suite(now.frame as Frame, now.camera === false || now.eye === "fpv" ? "" : String(now.eye), (Number(now.payload) > 0 ? now.kit : "nothing") as Kit, Number(now.payload), String(now.rotors)), can: (now) => LOOKS[now.frame as Frame] },
  limit: { id: "limit", name: "Weight limit, 0 for none", unit: "g", min: 0, max: 25000, step: 1, usual: 0, says: "most it may weigh, for a rule such as 250 grams" },
};
