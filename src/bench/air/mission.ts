// What somebody wants an aircraft to do, read out of their own words: what it carries, how far, how long, how fast, and where it can take off. Everything else about the aircraft is worked out from this.
// Inside here it's all metres, seconds and kilograms. Whatever wasn't said gets a usual value, and `said` keeps the words for whatever was.
import { EYES } from "../machine/airparts";
import { droneGoal } from "../machine/families/goal";
export type Power = "battery" | "petrol" | "turboprop" | "jet";
export type Mission = {
  /** Seats, pilot included. Nobody aboard is 0. */ people: number; /** Kilograms carried, people and bags included. */ payload: number;
  /** Metres flown on one tank or battery. */ range: number; /** Seconds spent going round and round somewhere, besides the range. */ loiter: number; /** Seconds held still in the air. */ hover: number; /** Seconds of flying kept in hand. */ reserve: number;
  /** Slowest cruise they'll take, m/s, or 0 if it's free. */ cruise: number; /** Fastest it must go, or 0. */ top: number; /** Most it may stall at, or 0. */ stall: number;
  /** Metres of ground it may use, or Infinity. */ runway: number; /** Has to rise and land straight up. */ up: boolean; /** Thrown, or flung off a rail. */ thrown: boolean; /** Cruising height, m. */ height: number;
  /** Widest it may be, m, and heaviest at take-off, kg. */ span: number; kg: number; /** Heaviest empty, kg. */ empty: number; power?: Power; /** Which camera it carries, from the shelf in airparts. */ eye?: string;
  /** Hardest it has to turn or pull up, in g, or 0. */ pull: number; /** No engine: it's dropped, or comes back from space, and glides to a runway. */ glide: boolean; /** They said it has wings. */ wings: boolean; /** Built by its owner from a kit, so it's plain inside and light. */ kit: boolean; /** The layout they named, if they named one. */ like?: string;
  /** Words behind each of them. */ said: Partial<Record<Said, string>>;
};
export type Said = Exclude<keyof Mission, "said"> | "minutes";
export const PERSON = 90, KNOT = 0.514444, G = 9.80665;
/** Air at a height: density, speed of sound and stickiness. The standard atmosphere up to 20 km. */
export function air(h: number): { rho: number; a: number; mu: number } { const low = h < 11000, T = low ? 288.15 - 0.0065 * h : 216.65, p = low ? 101325 * (T / 288.15) ** 5.2559 : 22632 * Math.exp(-(h - 11000) / 6341.6); return { rho: p / (287.05 * T), a: Math.sqrt(1.4 * 287.05 * T), mu: (1.458e-6 * T ** 1.5) / (T + 110.4) }; }

const NUM = "(\\d+(?:[.,]\\d+)?)", WORDS: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
const val = (s: string) => WORDS[s] ?? Number(s.replace(",", "."));
type Unit = [RegExp, number]; const pickUnit = (list: Unit[], u: string) => list.find(([re]) => re.test(u))?.[1] ?? 1;
const FAR: Unit[] = [[/^(km|kms|kilomet(?:re|er)s?|ks)$/, 1000], [/^(nm|nmi|nautical miles?|nautical mile)$/, 1852], [/^(mi|miles?)$/, 1609.34], [/^(ft|foot|feet)$/, 0.3048], [/^(cm|centimet(?:re|er)s?)$/, 0.01], [/^(m|met(?:re|er)s?)$/, 1]];
const FAST: Unit[] = [[/^(km\/h|kmh|kph|kilomet(?:re|er)s? (?:an|per) hour)$/, 1 / 3.6], [/^(mph|miles? (?:an|per) hour)$/, 0.44704], [/^(kt|kts|knots?)$/, KNOT], [/^(m\/s|met(?:re|er)s? (?:a|per) second)$/, 1]];
const MASS: Unit[] = [[/^(kg|kgs|kilos?|kilograms?)$/, 1], [/^(g|gr|grams?)$/, 0.001], [/^(t|tonnes?|tons?)$/, 1000], [/^(lbs?|pounds?)$/, 0.453592], [/^(oz|ounces?)$/, 0.0283495]];
const LONG: Unit[] = [[/^(h|hrs?|hours?)$/, 3600], [/^(mins?|minutes?)$/, 60], [/^(s|secs?|seconds?)$/, 1], [/^days?$/, 86400]];
const names = (l: Unit[]) => l.map(([re]) => re.source.replace(/^\^\(|\)\$$/g, "").replace(/^\^|\$$/g, "")).join("|");
/** Finds every amount of one sort, with the words on either side to say what it's about. */
function amounts(t: string, list: Unit[], more = ""): { v: number; said: string; before: string; after: string; at: number }[] {
  // A word for a number needs a gap after it, or "at 48 knots" reads as "a t", which is a tonne.
  const re = new RegExp(`(?<![\\w.])(?:${NUM}[ -]?|(a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)[ -])(${names(list)}${more})(?![\\w/])`, "g");
  return [...t.matchAll(re)].map((m) => ({ v: val(m[1] ?? m[2]) * pickUnit(list, m[3]), said: m[0].trim(), before: t.slice(Math.max(0, m.index! - 44), m.index!), after: t.slice(m.index! + m[0].length, m.index! + m[0].length + 34), at: m.index! }));
}
/** The part of what comes before that's still about this number: nothing from before the last number, or the last full stop or comma. */
const near = (s: string) => s.split(/[.;,]|\d|\band\b/).at(-1)!, soon = (s: string) => s.split(/[.;,]|\d|\band\b|\bfor\b|\bat\b/)[0];

/** Layouts people ask for by name. */
const NAMES: [RegExp, string][] = [[/\blifting body\b/, "lifting-body"], [/\bblended[- ]wing(?:[- ]body)?\b|\bbwb\b/, "blended"], [/\bflying[- ]wing\b/, "flying-wing"], [/\btilt[- ]?(?:rotor|wing)\b/, "tilt"], [/\btandem[- ]rotor\b|\btwo rotors one behind\b/, "tandem"], [/\bcoaxial\b|\bcontra-?rotating rotors\b/, "coaxial"], [/\bhelicopters?\b|\bchopper\b/, "helicopter"], [/\b(?:quad|hexa|octo|multi)(?:copter|rotor)\b/, "multicopter"], [/\bdelta[- ]wing(?:ed)?\b/, "delta"], [/\bquad-?plane\b/, "lift-and-cruise"], [/\bstovl\b|\bjump jet\b/, "lift-jet"]];
const RISE = /\b(vtol|vertical(?:ly)?[ -]?(?:take[ -]?offs?|lands?|landing|lift)?|straight up|no runway|without a runway|rises? straight|from a (?:roof(?:top)?|helipad|small pad)|helipad|hover(?:s|ing)?|helicopter|rotorcraft|tilt[- ]?rotor|stovl|jump jet|air taxi|e-?vtol|chopper)\b/;
/** Reads a mission out of a sentence. */
export function missionOf(ask: string): Mission {
  let t = ask.toLowerCase().replace(/(\d),(\d{3})\b/g, "$1$2").replace(/[’]/g, "'").replace(/\bhalf an hour\b/g, "30 minutes").replace(/\ban hour and a half\b/g, "90 minutes").replace(/\ba quarter of an hour\b/g, "15 minutes"); const said: Mission["said"] = {};
  const m: Mission = { people: 0, payload: 0, range: 0, loiter: 0, hover: 0, reserve: 0, cruise: 0, top: 0, stall: 0, runway: Infinity, up: false, thrown: false, height: 0, pull: 0, glide: false, wings: false, kit: false, span: Infinity, kg: Infinity, empty: Infinity, said }, put = <K extends Exclude<Said, "minutes">>(k: K, v: Mission[K], s: string) => { (m as Record<string, unknown>)[k] = v; said[k] = s.trim(); };
  // ---- how hard it turns. Taken out before the weights are read, because 9 g is a turn here and nine grams there ----
  const HARD = /\b(?:pull\w*|turn\w*|hold\w*|sustain\w*|stress\w*|good for|built for)\b[^.;,\d]{0,24}(\d+(?:\.\d+)?) ?g\b|\b(\d+(?:\.\d+)?) ?g[- ](?:turns?|pull\w*)\b/, hard = t.match(HARD); if (hard) { put("pull", Number(hard[1] ?? hard[2]), hard[0]); t = t.replace(HARD, " "); } else if (/\b(aerobatic\w*|stunts?)\b/.test(t)) put("pull", 6, "aerobatic"); else if (/\b(air combat|dogfight\w*|fighter)\b/.test(t)) put("pull", 9, "fighter");
  const like = NAMES.find(([re]) => re.test(t)); if (like) put("like", like[1], t.match(like[0])![0]); const glide = t.match(/\b(re-?ent\w+|(?:return|com)\w* back from (?:orbit|space)|return\w* from (?:orbit|space)|lifting body|unpowered|no engine|without an engine|dropped from)\b/); if (glide) put("glide", true, glide[0]); const wings = t.match(/\b(?:has|have|with|on|got) (?:a )?wings?\b|\bwinged\b|\bfixed[- ]wing\b/); if (wings) put("wings", true, wings[0]); const kit = t.match(/\b(kit|home-?built|build it myself|self-?built)\b/); if (kit) put("kit", true, kit[0]);
  // ---- who's aboard ----
  const N = "(\\d+|one|single|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)", seats = t.match(new RegExp(`\\b${N}[ -]?(?:seat(?:s|er)?|seats?|passengers?|people|persons?|crew|adults)\\b`)), rides = t.match(/\b(?:carr(?:y|ies|ying)|tak(?:e|es|ing)|fl(?:y|ies|ying)|lift(?:s|ing)?|transport(?:s|ing)?) (me|myself|us|a (?:person|pilot|passenger|human))\b|\b(?:ultralight|microlight)\b|\bi can (?:fly|sit) in\b|\b(?:manned|crewed|piloted)\b|\bair taxi\b|\bairliner\b/);
  if (/\bun(?:manned|crewed|piloted)\b|\bmodel\b|\brc\b|radio[- ]control/.test(t)) said.people = "nobody aboard";  else if (seats) put("people", val(seats[1]) + (/passenger/.test(seats[0]) && !/airliner|jet/.test(t) ? 1 : 0), seats[0]); else if (rides) put("people", /air taxi/.test(rides[0]) ? 5 : /airliner/.test(rides[0]) ? 150 : 1, rides[0]);
  // ---- weights ----
  for (const a of amounts(t, MASS)) { const b = near(a.before), f = soon(a.after); if (/\bempty\b/.test(f + b)) put("empty", a.v, `${a.said} empty`); else if (/\b(weigh\w*|under|below|less than|lighter than|no more than|at most|take-?off|maximum|max|limit|mtow|gross)\b/.test(b) && !/carr|lift|payload|load|deliver|haul|drop/.test(b + f)) put("kg", a.v, a.said); else if (!said.payload) put("payload", a.v, a.said); else put("payload", m.payload + a.v, `${said.payload} and ${a.said}`); }
  if (m.people && !said.payload) m.payload = m.people * (m.people > 9 ? 95 : PERSON);
  // ---- how fast ----
  const mach = t.match(/\bmach (\d(?:\.\d+)?)\b/); if (mach) put(/\b(dash\w*|top|max\w*|sprint\w*)\b/.test(t.slice(Math.max(0, mach.index! - 24), mach.index!)) ? "top" : "cruise", Number(mach[1]) * 295, mach[0]); else if (/\bsupersonic\b/.test(t)) put("cruise", 1.7 * 295, "supersonic");
  for (const a of amounts(t, FAST)) { const b = near(a.before), f = soon(a.after); if (/\b(stall\w*|land\w*|slow\w*|touch\w*)\b/.test(b + f)) put("stall", a.v, a.said); else if (/\b(top|dash\w*|max\w*|sprint\w*|up to)\b/.test(b)) put("top", a.v, a.said); else if (/\bwinds?\b/.test(b + f)) put("cruise", Math.max(m.cruise, a.v * 1.5), `${a.said} wind`); else put("cruise", Math.max(m.cruise, a.v), a.said); }
  // ---- how long ----
  for (const a of amounts(t, LONG)) { const b = near(a.before), f = soon(a.after); if (/\breserve|in hand|spare/.test(b + f)) put("reserve", a.v, a.said); else if (/\bhover\w*|holds? still|stay(?:s|ing)? (?:still|over)|on the spot/.test(b + f)) put("hover", m.hover + a.v, a.said); else { put("loiter", Math.max(m.loiter, a.v), a.said); said.minutes = a.said; } }
  // ---- how far, how wide, how high, how much ground ----
  for (const a of amounts(t.replace(/\b\d+(?:\.\d+)? ?(?:km|miles?|met(?:re|er)s?|m) ?(?:\/|per|an?) ?(?:h|hour|s|second)\b/g, (x) => " ".repeat(x.length)), FAR)) { const b = near(a.before), f = soon(a.after);
    if (a.v < 120 && /\b(?:wing ?)?span\b|\bwide\b|\bacross\b|\bwings? (?:of|is|are|under|up to|no (?:more|wider) than)\b|^ wings?\b/.test(`${b}${f}`) || (a.v < 120 && /^[ -]wings?\b/.test(a.after))) put("span", a.v, a.said); else if (/\b(runway|strip|field|ground roll|take[ -]?off|takes off|land\w*|lawn|road|garden)\b/.test(b + f) && a.v < 5000) put("runway", a.v, a.said); else if (/\b(height|altitude|ceiling|up|high|above|cruis\w+ at)\b/.test(b + f) && a.v < 25000 && a.v < 1.9e4) put("height", a.v, a.said); else if (/\brotor\b/.test(b + f)) put("span", a.v, a.said); else if (a.v >= 200) put("range", Math.max(m.range, a.v * (/\beach way|there and back|round trip\b/.test(f + b) && !/round trip/.test(f + b) ? 2 : 1)), a.said); }
  // ---- where from ----
  const rise = t.match(RISE); if (rise && !/\b(?:doesn't|does not|no need to|without|can't) hover/.test(t)) { put("up", true, rise[0]); if (!m.hover) m.hover = m.people ? 90 : 60; } const thrown = t.match(/\b(hand[- ]?launch\w*|thrown|throw|catapult|launch(?:ed)? (?:from|off) (?:a |my )?(?:rail|hand)|by hand)\b/); if (thrown && !m.up) put("thrown", true, thrown[0]);
  // ---- what drives it ----
  const how: [Power, RegExp][] = [["jet", /\b(jets?|turbofan|turbojet|turbine jet|fighter|stovl)\b/], ["turboprop", /\b(turboprop|turboshaft|turbine (?:engines?|helicopter))\b/], ["petrol", /\b(petrol|gasoline|gas[- ](?:powered|engined?)|piston|combustion|two[- ]stroke|four[- ]stroke|nitro)\b/], ["battery", /\b(electric|battery|batteries|quiet|e-?vtol|lipo)\b/]]; for (const [p, re] of how) { const w = t.match(re); if (w) { put("power", p, w[0]); break; } }
  // ---- what it looks with: the same words that pick a drone's camera, and its weight counts as load ----
  const heard = droneGoal(ask).eye, looks = t.match(/\b(camera|film\w*|video|photo\w*|aerial (?:shots|footage)|map(?:s|ping)?|survey\w*|inspect\w*|patrol\w*|surveillance|watch(?:es|ing)? over|search and rescue|spots?|wildlife)\b/); if (!m.people && (looks || heard)) { const id = heard && heard.v !== "fpv" && EYES[String(heard.v)] ? String(heard.v) : m.range > 3e4 || m.loiter > 2400 ? "cam-heat" : "cam-twin"; put("eye", id, heard?.said ?? looks![0]); m.payload += EYES[id].g / 1000; }
  return m;
}
/** Fills in what wasn't said, from what was. Gives back the filled-in one and a line for each thing it had to guess. */
export function filled(m: Mission): { m: Mission; guessed: { what: string; v: string; why: string }[] } {
  const o: Mission = { ...m }, guessed: { what: string; v: string; why: string }[] = [], say = (what: string, v: string, why: string) => { guessed.push({ what, v, why }); }, far = o.cruise || 0;
  if (!o.people && !m.said.people && o.payload > 150) { o.people = 1; o.payload += PERSON; say("Aboard", "a pilot", "Nobody flies a load that big from the ground"); } if (!o.range && !o.loiter && !o.hover) { o.loiter = o.people ? 3600 : 900; say("Flying time", o.people ? "an hour" : "15 minutes", "Nobody said how long"); } else if (!o.range && !o.loiter && o.up && !m.said.hover) { o.loiter = 900; say("Flying time", "15 minutes", "Nobody said how long"); }
  if (o.like === "helicopter" || o.like === "tandem" || o.like === "coaxial" || o.like === "multicopter" || o.like === "tilt") o.up = true;
  if (!o.people && !m.said.people && (o.pull >= 5 && o.power === "jet" || o.glide && o.payload > 60)) { o.people = 1; o.payload += PERSON; say("Aboard", "a pilot", "Nobody said it flies itself"); }
  if (o.pull >= 5 && o.power === "jet" && o.people) { if (o.payload < 400) { o.payload += 800; say("Carries", "800 kg besides the pilot", "Nobody said how much"); } if (!o.cruise) { o.cruise = 0.85 * 295; say("Cruise", "Mach 0.85", "The usual for a fast jet"); } if (!o.range && !o.loiter) o.range = 1.85e6; }
  if (!o.reserve) { o.reserve = o.glide ? 0 : o.people > 20 ? 2700 : o.pull >= 5 && o.power === "jet" ? 1200 : o.people ? (o.power === "battery" || o.up ? 1200 : 1800) : 0; if (o.reserve) say("Kept in hand", `${o.reserve / 60} minutes`, "The usual reserve with people aboard"); }
  if (!o.height) o.height = o.glide ? 3000 : o.up && far > 100 && far < 180 ? 4500 : o.people > 20 && !o.up || far > 180 || (o.power === "jet" && o.payload > 60) ? 10700 : o.people > 1 && !o.up ? 2400 : o.people ? 600 : 100;
  if (!o.stall && !o.up) { if (o.people === 1 && Number.isFinite(o.empty)) o.stall = 12.4; else if (o.people && o.people <= 6 && o.payload < 1500 && !o.glide && o.power !== "jet" && o.cruise < 190 && o.pull < 7) { o.stall = 31.4; say("Slowest landing", "61 knots", "The usual limit for a light single-engined plane"); } }
  return { m: o, guessed };
}
