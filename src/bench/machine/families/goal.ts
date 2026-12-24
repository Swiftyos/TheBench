// Reads what somebody wants a drone for and turns it into settings: what it carries, what it sees with, how light it must be. The kind of frame, its propellers and how many it has follow from those.
import type { Set, Value } from "../family";
import { fitting, FRAMES, USUAL_WIND } from "./scale";

export type Heard = Record<string, { v: Value; said: string }>;
const n = (s: string) => Number(s.replace(",", ".")), GRAMS: [RegExp, number][] = [[/^(kg|kgs|kilos?|kilograms?)$/, 1000], [/^(g|grams?|gr)$/, 1], [/^(lbs?|pounds?)$/, 453.6], [/^(oz|ounces?)$/, 28.35], [/^(l|litres?|liters?)$/, 1000], [/^(gal|gallons?)$/, 3785]];
const grams = (v: string, unit: string) => n(v) * (GRAMS.find(([re]) => re.test(unit))?.[1] ?? 1);
const NUM = "(\\d+(?:[.,]\\d+)?)", MASS = "(kg|kgs|kilos?|kilograms?|g|grams?|lbs?|pounds?|oz|ounces?)", WET = "(l|litres?|liters?|gal|gallons?)", GAP = "[ -]?";

/** Which camera, first match wins. The dearest and most particular come first. */
const EYE: [RegExp, string][] = [
  [/\b(cinema(?!tic)|film sets?|movies?|feature films?|hollywood|full[ -]?frame|film crews?|two operators|broadcast|netflix|tv drama)\b/, "cam-cine"],
  [/\b(thermal|heat (?:camera|signatures?|leaks?)|infra-?red|search[ -]and[ -]rescue|firefight\w*|fire (?:service|crews?|brigade)|night vision|find(?:s|ing)? (?:missing|lost) (?:people|walkers|hikers)|laser range ?finder|rangefinder)\b/, "cam-heat"],
  [/\b(mapping|maps?\b(?! of)|survey\w*|photogrammetry|orthomosaics?|3d models? of (?:sites?|buildings?|land))\b/, "cam-map"],
  [/\b(360(?:[ -]?(?:degrees?|video|camera|°))?|spherical|all[ -]round (?:video|camera|footage|view)|in every direction|reframe)\b/, "cam-round"],
  [/\b(goggles|immersive|first[ -]person)\b/, "cam-wide"],
  [/\b(selfies?|vlog\w*|palm[ -]?(?:sized|launch\w*)?|(?:films?|follows?|tracks?) me\b|(?:tiny|smallest|little) (?:flying )?camera|flying camera that (?:films|follows))/, "cam-half"],
  [/\b(flagship|100 ?mp|4\/3|four thirds|hasselblad|168 ?mm|professional (?:photo\w*|video\w*|aerial|camera)|best (?:folding )?camera|three cameras)\b/, "cam-trio"],
  [/\b(all[ -]?rounder|twin cameras?|dual cameras?|two cameras|70 ?mm|medium[ -]tele\w*|telephoto|zoom(?: (?:lens|camera))?)\b/, "cam-twin"],
  [/\b(1[ -]inch (?:sensor|camera|cmos)|one[ -]inch (?:sensor|camera)|50 ?mp|most camera)\b/, "cam-inch"],
  [/\b(first (?:camera )?drone|beginners?'?s?|easy to fly|aerial photo\w*|landscape photo\w*|holiday (?:photos?|videos?)|travel(?:l?ing)?|48 ?mp|1\/1\.3|photograph(?:y|s|er)?|low[ -]cost camera)\b/, "cam-three"],
];
const KIT: [RegExp, string][] = [
  [/\b(spray(?:s|er|ers|ing)?|crop[ -]?dust\w*|pesticides?|herbicides?|fungicides?|weed ?killer|liquid feed)\b(?! paint)/, "spray-tank"], [/\b(spread(?:s|er|ers|ing)?|sow(?:s|ing)?|seed(?:s|er|ing)?|granul\w+|fertili[sz]er|fish feed|scatter(?:s|ing)?)\b/, "dry-spreader"],
  [/\b((?:for|carr(?:y|ies|ying)|lift(?:s|ing)?|holds?) (?:large|big|bigger|heavy|heavier) sensors)\b/, "sensor-mount"], [/\b(winch(?:es)?|lowers? (?:it|the load|a load|loads|cargo|parcels?)|on a (?:line|rope|cable))\b/, "on-winch"], [/\b(cargo box(?:es)?|cargo|freight|crates?|supplies|haul(?:s|ing|age)?|heavy[ -]?(?:lift\w*|loads?|deliver\w*))\b/, "cargo-box"],
  [/\b(swap(?:s|ping|pable)? (?:sensors?|payloads?|cameras?)|(?:several|many|different|multiple|up to \w+) (?:sensors|payloads)|sensor payloads?|carr(?:y|ies|ying) (?:sensors?|instruments?|survey gear|a lidar)|inspect\w* (?:platform|payloads?)|quick[ -]release)\b/, "sensor-mount"],
];
/** "In 50 knot winds", "winds of 60 mph", "gusts up to 20 m/s". Any other speed is how fast it goes, not the wind. */
const SPEED = "(knots?|kts?|kn|mph|miles (?:an|per) hour|km ?\\/ ?h|kph|kmh|kilomet(?:re|er)s (?:an|per) hour|m ?\\/ ?s|met(?:re|er)s (?:a|per) second)", MPS: [RegExp, number][] = [[/^k(n|t)/, 0.5144], [/^m(ph|iles)/, 0.447], [/^k/, 1 / 3.6], [/^m/, 1]], AIR_ = "(?:head ?)?(?:winds?|gusts?|gales?|breezes?|storms?)";
/** The lowest wind of each force on the Beaufort scale, m/s. */ const BEAUFORT = [0, 0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
/** The wind somebody wants it to fly in, m/s. Words without a number get the bottom of what the Beaufort scale calls that. */
export function windOf(t: string): { v: number; said: string } | undefined {
  const a = t.match(new RegExp(`\\b${NUM}[ -]?${SPEED}[ -]?(?:[a-z]+ )?${AIR_}\\b`)) ?? t.match(new RegExp(`\\b${AIR_}\\b[^.\\d]{0,24}?${NUM}[ -]?${SPEED}\\b`)); if (a) return { v: n(a[1]) * MPS.find(([re]) => re.test(a[2]))![1], said: a[0] };
  const f = t.match(/\b(?:beaufort|force) (\d{1,2})\b/); if (f && BEAUFORT[Number(f[1])] !== undefined) return { v: BEAUFORT[Number(f[1])], said: f[0] };
  for (const [re, v] of [[/\b(?:hurricanes?)\b/, 32.7], [/\bstorm(?:s|y)?(?: winds?| weather)?\b/, 24.5], [/\bgales?\b/, 17.2], [/\b(?:(?:very |really )?(?:strong|high|heavy|severe|fierce) (?:winds?|gusts?)|(?:very )?windy|windproof|wind[- ]resistant)\b/, 13.9]] as [RegExp, number][]) { const m = t.match(re); if (m) return { v, said: m[0] }; } return undefined;
}
const PLAIN = /\b(rac(?:e|es|er|ing)|freestyle|acrobat\w*|tricks)\b/;

/** The settings a goal asks for, each with the words that did it. */
export function droneGoal(ask: string): Heard {
  const all = ask.toLowerCase().replace(/(\d),(\d{3})\b/g, "$1$2").replace(/[’]/g, "'"), /* "Without a camera" isn't asking for one. */ none = all.match(/\b(?:no|without|(?:don't|do not|doesn't|does not) (?:want|need|have))(?: an?| any| the)? cameras?\b/), t = none ? all.replace(none[0], " ") : all, out: Heard = {}, put = (id: string, v: Value, said: string) => { out[id] ??= { v, said: said.trim() }; };
    // ---- how light it must be: "under 249 g", "a sub-250 drone", "weighs 151 grams" ----
  const light = t.match(new RegExp(`\\b(under|below|less than|lighter than|no more than|not over|at most|max(?:imum)?(?: weight)?(?: of)?|sub)[ -]*${NUM}${GAP}(?:${MASS})?\\b(?! ?(?:minutes|mins?|mm|cm|metres|hours|%|euros|pounds sterling|payload|of payload|load))`)), says = t.match(new RegExp(`\\b(?:weigh(?:s|ing)?(?: only| about| around| just)*|total weight(?: of)?)[ ]*(?:only |about |around |~)?${NUM}${GAP}${MASS}\\b`)), bare = t.match(/\b(249|250) ?(?:g|grams?)\b(?! (?:payload|parcel|load|of))/);
  if (light && (light[3] || /^(249|250)$/.test(light[2])) && !/^(\$|£|€)/.test(light[2])) { const g = grams(light[2], light[3] ?? "g"); put("limit", Math.round(g === 250 ? 249 : g), light[0]); } else if (says) put("limit", Math.round(grams(says[1], says[2]) * 1.1), says[0]); else if (bare) put("limit", 249, bare[0]);
  const near = !out.limit ? t.match(new RegExp(`\\b(?:about|around|only|just|~) ?${NUM}${GAP}(g|grams?)\\b(?! ?(?:payload|parcel|load|of|on|under))`)) : null; if (near && !/carr|lift|deliver|payload|drop|haul/.test(t.slice(Math.max(0, near.index! - 24), near.index))) put("limit", Math.round(grams(near[1], near[2]) * 1.15), near[0]);
  const used = [light?.[0], says?.[0], bare?.[0], out.limit ? near?.[0] : undefined].filter(Boolean) as string[], rest = used.reduce((s, u) => s.replace(u, " "), t);
  // ---- what it carries ----
  /* A farm drone sprays, unless it's there to look. */ const field = /\b(?:map\w*|survey\w*|film\w*|photo\w*|video\w*|camera|inspect\w*|count\w*|watch\w*|scout\w*|monitor\w*|check\w*)\b/.test(rest) ? undefined : rest.match(/\b(?:cover(?:s|ing)?|treat(?:s|ing)?) (?:\w+ )?(?:farmland|farms?|fields?|crops?)\b|\b(?:farm(?:ing)?|crops?|agricultur\w+) drone\b/)?.[0];
  const kit = KIT.map(([re, id]) => ({ id, m: rest.match(re)?.[0] })).find((x) => x.m) ?? (field ? { id: "spray-tank" as const, m: field } : undefined), wet = rest.match(new RegExp(`\\b${NUM}${GAP}${WET}\\b`)), verb = rest.match(new RegExp(`\\b(?:carr(?:y|ies|ying)|lift(?:s|ing)?|haul(?:s|ing)?|deliver(?:s|ing)?|tak(?:e|es|ing)|drop(?:s|ping)?|mov(?:e|es|ing)|payloads?(?: of)?|loads?(?: of)?|spread(?:s|ing)?|spray(?:s|ing)?|sow(?:s|ing)?)\\b[^.\\d]{0,28}?${NUM}${GAP}${MASS}\\b`)), after = rest.match(new RegExp(`\\b${NUM}${GAP}${MASS}\\b(?=[ -]?(?:of |payload|parcel|loads?|cargo|box|crate|seed|feed|fertili|supplies))`));
  const heavy = verb ?? after, load = kit?.id === "spray-tank" && wet ? grams(wet[1], wet[2]) : heavy ? grams(heavy[1], heavy[2]) : wet && kit ? grams(wet[1], wet[2]) : 0;
  const carries = rest.match(/\b(deliver(?:s|y|ies|ing)?|parcels?|packages?|post)\b/); if (kit) { put("kit", kit.id === "cargo-box" && load > 0 && load <= 2000 ? "on-hook" : kit.id, kit.m!); } else if (load > 1500) put("kit", load > 5000 && carries ? "cargo-box" : load > 8000 ? "cargo-box" : "on-hook", (heavy ?? wet)![0]);
  if (load > 0) put("payload", Math.round(load / 50) * 50 || 50, (kit?.id === "spray-tank" && wet ? wet : heavy ?? wet)![0]);
  const farm = t.match(/\b(farm(?:s|er|ers|ing|land)?|crops?|fields?|acres?|hectares?|orchards?|vineyards?)\b/); if (!load && farm && (kit?.id === "spray-tank" || kit?.id === "dry-spreader")) put("payload", 20000, farm[0]);
  // ---- what it looks with ----
  const works = kit && kit.id !== "sensor-mount", eye = works || (!kit && load > 0) ? undefined : EYE.map(([re, id]) => ({ id, m: rest.match(re)?.[0] })).find((x) => x.m && !(PLAIN.test(t) && x.id === "cam-wide")), fpv = !eye && !works && !PLAIN.test(t) ? rest.match(/\bfpv\b/) : null, calm = t.match(/\b(newcomers?|beginners?|safe(?:ly|r)?|indoors?|guards?|guarded|ducts?|protected|around (?:people|kids|children))\b/);
  if (eye) put("eye", eye.id === "cam-three" && out.limit === undefined && /\b(flagship|professional)\b/.test(t) ? "cam-trio" : eye.id, eye.m!); else if (fpv && calm) put("eye", "cam-wide", `${fpv[0]}, ${calm[0]}`); else if (out.limit && !kit && !load && /camera|photo|film|video|4k|8k/.test(t)) put("eye", Number(out.limit.v) < 200 ? "cam-half" : "cam-three", out.limit.said); if (out.eye || out.kit) put("camera", true, (out.eye ?? out.kit).said); // whoever flies a load needs to see where it's going
  // ---- a drone for taking pictures is a proper camera drone, not a racing frame with a camera on it. "FPV" and "racing" still are ----
  const shoots = !works && !load && !PLAIN.test(t) && !/\b(?:fpv|diy|kit|hobby|freestyle)\b/.test(t) && !out.prop ? rest.match(/\b(?:camera|photos?|photograph\w*|pictures?|film(?:s|ing)?|video\w*|footage|4k|8k)\b/) : null; if (shoots && !out.eye) put("eye", "cam-three", shoots[0]); if (out.eye) put("camera", true, out.eye.said);
  const blow = windOf(t); if (blow && blow.v >= 3) { put("wind", Math.min(40, Math.ceil(blow.v)), blow.said); if (blow.v > USUAL_WIND && !kit && !load && !PLAIN.test(t)) put("frame", "folding", blow.said); }
  // ---- the frame, only where the words really name one ----
  const cage = t.match(/\b(prop(?:eller)?[ -]?guards?|full guards?|guards?|guarded|ducted|ducts|caged?|cine ?whoops?|protected propellers?|around (?:people|kids|children)|indoors?)\b/), folds = t.match(/\b(fold(?:s|ing|able|ed)?|collapsible)\b/), small = ["cam-half", "cam-wide", "cam-three", "cam-round"];
  if (!kit && !load && !PLAIN.test(t)) { if (cage && (!out.eye || small.includes(String(out.eye.v)))) put("frame", "guarded", cage[0]); else if (folds && (!out.eye || !["cam-cine"].includes(String(out.eye.v)))) put("frame", "folding", folds[0]); }
  // ---- what it has for not hitting things, how long, how many ----
  const beam = t.match(/\b(lidar|laser scann\w+)\b/), radio = t.match(/\bradar\b/), looks = t.match(/\b(avoid(?:s|ing|ance)?|obstacles?|omni-?directional|senses? (?:in )?all|doesn't (?:hit|crash))\b/); if (beam && (kit || load > 1500)) put("sense", "everything", radio ? `${beam[0]}, ${radio[0]}` : beam[0]) /* a drone that works needs its radars whatever else it has */; else if (radio && (kit || load > 1500)) put("sense", "radar", radio[0]); else if (beam) put("sense", "lidar", beam[0]); else if (looks && (out.eye || out.kit || out.frame || out.limit)) put("sense", works ? "radar" : /* the better camera drones look ahead with a laser as well, so they see in the dark */ ["cam-half", "cam-round", "cam-inch", "cam-twin", "cam-trio"].includes(String(out.eye?.v)) ? "lidar" : "see-round", looks[0]);
  const time = t.match(new RegExp(`\\b${NUM}${GAP}(minutes?|mins?|hours?|hrs?)\\b`)); if (time) { const m = n(time[1]) * (/^h/.test(time[2]) ? 60 : 1); put("minutes", Math.round(Math.min(60, Math.max(4, m))), time[0]); }
  const pairs = t.match(/\b(co-?axial|x8|4x2|pairs? of (?:propellers|rotors|motors)|one motor (?:can )?(?:fail|stop|die)s?|(?:lose|loses|survive\w*) (?:a|one|any) (?:single )?motor)\b/); if (pairs && (Number(out.payload?.v) > 5000 || (kit && works))) put("rotors", "4x2", pairs[0]);
  const wide = t.match(new RegExp(`\\b${NUM}[ -]?(?:inch|in|")[ -]?(?:propell\\w+|props?|rotors?)\\b`)); if (wide) { const all = [3, 5, 6, 7, 9, 10, 11, 16, 24, 34, 43, 48, 56, 63], v = n(wide[1]); put("prop", String(all.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))), wide[0]); }
  if (none && !out.eye && !out.kit) put("camera", false, none[0]);
  if (/\b(follow|film|track)s? me\b/.test(t) && out.eye) put("ai", true, t.match(/\b(follow|film|track)s? me\b/)![0]);
  return out;
}
/** Whether the goal says enough about the job that the size follows from it, so nobody need be asked how big. */
export const jobbed = (h: Heard) => ["kit", "eye", "limit", "frame"].some((x) => x in h) || Number(h.payload?.v) > 1500;

/** Lenses and sensors come with sizes of their own: "1-inch", "70 mm", "4/3", "48 MP", "8K". They say which camera, not how big the drone is. */
const OPTICS = /\b\d\/\d(?:\.\d)?(?:[- ]?inch|")?|\b(?:1|one)[ -]inch\b(?! prop)|\b\d{2,3}(?: ?mm)? and \d{2,3} ?mm\b|\b\d{2,3} ?mm (?=(?:medium|tele|lens|zoom|wide|camera|f\/))|\b\d+ ?(?:mp|megapixels?|k|fps)\b(?:\/\d+)?|\b(?:4k|8k) at \d+\b|\b360[ -]?(?:degrees?|°)?|\b1[45]\d ?(?:degrees?|°)/g;
/** The words that are left once the goal has had what it needs, so "249 g" and "70 mm" aren't taken for something else as well. */
export const leftOver = (ask: string, h: Heard): string => { let t = ask.toLowerCase().replace(/(\d),(\d{3})\b/g, "$1$2").replace(OPTICS, " "); for (const id of ["limit", "payload", "prop", "wind"]) if (h[id] && /\d/.test(h[id].said)) t = t.replace(h[id].said, " "); return t.replace(/\s+/g, " ").trim(); };
/** What the finished drone is held to. */
export const heldTo = (h: Heard): { id: string; label: string; op: "<=" | ">="; value: number; unit: string; words: string }[] => [...(h.limit ? [{ id: "kg", label: "Weight", op: "<=" as const, value: Number(h.limit.v) / 1000, unit: "kg", words: h.limit.said }] : []), ...(h.payload && /\d/.test(h.payload.said) ? [{ id: "payload", label: "Load to carry", op: ">=" as const, value: Number(h.payload.v), unit: "g", words: h.payload.said }] : []), ...(h.wind && h.frame?.v === "folding" && Number(h.wind.v) > USUAL_WIND ? [{ id: "wind", label: "Wind it holds still in", op: ">=" as const, value: Number(h.wind.v), unit: "m/s", words: h.wind.said }] : [])];
const COUNT: Record<string, string> = { 4: "Four", 6: "Six", 8: "Eight", "4x2": "Eight" };
/** The kind of drone this comes to, and why that kind. */
export function kindOf(now: Set, given: ReadonlySet<string>, kg: number): { pick: string; why: string } | null { const p = fitting(now, given); return p.frame === "flat-plate" || !p.why ? null : { pick: `${FRAMES[p.frame]}. ${COUNT[p.rotors]} ${p.prop} inch propellers${p.rotors === "4x2" ? ", in pairs on four arms" : ""}`, why: `It takes off at ${kg >= 10 ? Math.round(kg) : kg >= 1 ? kg.toFixed(1) : Math.round(kg * 1000)} ${kg >= 1 ? "kg" : "g"}. ${p.why}` }; }
