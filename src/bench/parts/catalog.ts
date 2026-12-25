// Real parts people can buy, each with a STEP file of the real thing. The Bench uses these in designs, so a motor or a servo is drawn as the part it really is, at its real size, weight and price.
// The list is made by scripts/parts-catalog.mjs from Adafruit's CAD Parts repository and shop pages.
// Sizes are the bounding box measured from the STEP file: deep (front to back), wide (left to right), tall (up), in mm.
import type { Vec } from "../sim/engine";
import data from "./catalog.json";
import mechanical from "./mechanical.json";

export type RealPart = {
  /** How the Bench names it, such as "adafruit-324". */
  id: string;
  name: string;
  maker: string;
  /** The maker's own product number. */
  sku: string;
  /** The shop page to buy it from. */
  url: string;
  /** Where its STEP file comes from. */
  step: string;
  licence: string;
  tags: string[];
  about: string;
  /** Deep, wide, tall in mm, measured from its STEP file. Missing when the file couldn't be read. */
  size?: Vec;
  /** Colour in the 3D view. */
  colour: string;
  /** What a shop charges. Missing for standard hardware, whose price depends on where it is bought. */
  price?: number;
  /** Kilograms, when the maker gives it. */
  kg?: number;
};

type Row = { sku: string; name: string; price: number; kg?: number; size?: number[]; colour: string; kinds?: string[]; about: string; path: string };
type MechRow = { id: string; name: string; maker: string; sku: string; kinds?: string[]; about: string; path: string; colour: string; size?: number[] };

const BASE = `https://raw.githubusercontent.com/${data.repo}/${data.commit}/`;
const LICENCE = "MIT (Adafruit CAD Parts)";
const ADA: RealPart[] = (data.parts as Row[]).map((r) => ({
  id: `adafruit-${r.sku}`,
  name: r.name,
  maker: "Adafruit",
  sku: r.sku,
  url: `https://www.adafruit.com/product/${r.sku}`,
  step: BASE + r.path.split("/").map(encodeURIComponent).join("/"),
  licence: LICENCE,
  tags: r.kinds ?? [],
  about: r.about,
  ...(r.size ? { size: [r.size[0], r.size[1], r.size[2]] as Vec } : {}),
  colour: r.colour,
  price: r.price,
  ...(r.kg === undefined ? {} : { kg: r.kg }),
}));
const mech = mechanical as { repo: string; commit: string; parts: MechRow[] };
const MECH: RealPart[] = mech.parts.map((r) => ({
  id: r.id,
  name: r.name,
  maker: r.maker || "Standard",
  sku: r.sku || "",
  url: `https://www.step.parts/parts/${r.id}`,
  step: `https://media.githubusercontent.com/media/${mech.repo}/${mech.commit}/${r.path.split("/").map(encodeURIComponent).join("/")}`,
  licence: "step.parts (see part page for licence)",
  tags: r.kinds ?? [],
  about: r.about,
  ...(r.size ? { size: [r.size[0], r.size[1], r.size[2]] as Vec } : {}),
  colour: r.colour,
}));

export const PARTS: readonly RealPart[] = [...ADA, ...MECH];

const BY_ID = new Map<string, RealPart>();
for (const p of PARTS) {
  BY_ID.set(p.id, p);
  if (p.id.startsWith("adafruit-")) BY_ID.set(p.sku, p);
}

/** One part by its id, its number, or its number with the maker in front. */
export function partById(id: string): RealPart | undefined {
  const k = id.trim().toLowerCase();
  return k ? BY_ID.get(k) : undefined;
}

const stem = (w: string) => w.replace(/([^s])s$/, "$1"),
  // Words that say nothing about a part, so "a stool for the kitchen" doesn't match parts that just happen to say "for".
  STOP = new Set(
    "a an the and or of for with to in on at by from is are be as it its this that these those your you my me our we they them their there here can could should would will just make made makes want wants need needs need have has had do does did put get got use using used add adds into than then so if but not no yes any some all also very more most less few many much".split(
      " ",
    ),
  ),
  wordsOf = (s: string) =>
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1 && !STOP.has(w))
      .map(stem);

type Indexed = { p: RealPart; i: number; name: string; nameWords: Set<string>; tagWords: Set<string>; rest: string };
let INDEX: Indexed[] | undefined;
const indexed = (): Indexed[] =>
  (INDEX ??= PARTS.map((p, i) => {
    const name = p.name.toLowerCase();
    return { p, i, name, nameWords: new Set(wordsOf(name)), tagWords: new Set(wordsOf(p.tags.join(" "))), rest: `${p.tags.join(" ")} ${p.about}`.toLowerCase() };
  }));

/** The real parts a sentence names outright: by id ("adafruit-324", "din912_socket_head_cap_screw_m3x12"), or by its whole name. */
export function partsInText(text: string): RealPart[] {
  const t = text.toLowerCase(),
    out: RealPart[] = [],
    add = (p: RealPart | undefined) => {
      if (p && !out.includes(p)) out.push(p);
    };
  for (const m of t.matchAll(/\badafruit[- ](\d+)\b/g)) add(partById(`adafruit-${m[1]}`));
  for (const m of t.matchAll(/\bpart\s+([a-z0-9][a-z0-9_-]{2,})\b/g)) add(partById(m[1]));
  for (const p of PARTS) if (p.name.length > 4 && t.includes(p.name.toLowerCase())) add(p);
  return out;
}

/** The kinds of part in the catalogue that have the most, such as "servo" or "sensor", commonest first. */
export function partKinds(most = 16): { kind: string; count: number }[] {
  const n = new Map<string, number>();
  for (const p of PARTS)
    for (const k of p.tags) {
      const one = k.trim().replace(/\s+/g, " ").toLowerCase();
      if (one.length > 2 && one !== "components & parts") n.set(one, (n.get(one) ?? 0) + 1);
    }
  return [...n]
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind))
    .slice(0, most);
}

/** The parts that best match some words, the nearest first. No words gives none. */
export function findParts(query: string, most = 8): RealPart[] {
  const q = query.trim().toLowerCase(),
    want = [...new Set(wordsOf(q))];
  if (!want.length) return [];
  const scored: { x: Indexed; score: number }[] = [];
  for (const x of indexed()) {
    const inName = want.filter((w) => x.nameWords.has(w)).length,
      inTags = want.filter((w) => x.tagWords.has(w)).length,
      anywhere = want.filter((w) => x.name.includes(w) || x.rest.includes(w)).length;
    let score = inName * 4 + inTags * 2 + anywhere;
    if (x.name.includes(q)) score += 6;
    if (x.name.startsWith(q)) score += 6;
    if (inName === want.length) score += 4;
    if (/^\d+$/.test(q) && x.p.sku === q) score += 20;
    if (score > 0) scored.push({ x, score });
  }
  scored.sort((a, b) => b.score - a.score || a.x.name.length - b.x.name.length || a.x.i - b.x.i);
  return scored.slice(0, most).map((s) => s.x.p);
}
