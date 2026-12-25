// What's kept of a mixture, and no more: what somebody said, how it's marked, and how one from a link or a file is cleaned. It's small, so the first page can load it. The larder and the sums are big, so they're fetched the first time there's a mixture to show: `await needMix()`.
import type { Family } from "../../machine/family";
import type { Plan } from "../../studio/plan";
import type { How } from "../thing";
import type { Job } from "./larder";

/** How wet it is while it's worked: water in everything, over what its dry things drink. */
export const FEEL = { "damp crumbs": 0.3, "short dough": 0.5, "stiff dough": 0.75, "soft dough": 1, "sticky dough": 1.3, "thick batter": 1.6, spreadable: 1.9, dropping: 2.1, "pouring batter": 2.5, "thin batter": 4 };
/** Sugar, and fat, as a share of everything in it. */
export const SWEET = { not: 0, trace: 0.012, barely: 0.055, lightly: 0.13, sweet: 0.2, very: 0.36, half: 0.48, mostly: 0.62, nearly: 0.82 }, RICH = { no: 0, lean: 0.02, some: 0.09, rich: 0.16, creamy: 0.19, very: 0.28, half: 0.5, mostly: 0.75 };
/** How much of the gaps between its pieces is filled. */
export const GAPS = { coats: 0.3, fills: 1, floods: 1.4 };
export type By = "kneaded" | "risen" | "baked" | "fried" | "boiled" | "simmered" | "steamed" | "grilled" | "cooked through" | "melted" | "frozen" | "churned" | "chilled" | "dried" | "whipped" | "blended" | "shaken" | "stirred" | "soaked" | "brewed" | "worked" | "cast" | "pressed" | "spread" | "rolled" | "set" | "cured" | "steeped" | "sprayed" | "grown";
export type Form = "loaf" | "cakes" | "discs" | "slab" | "block" | "balls" | "pan" | "bowl" | "jar" | "bottle" | "glass" | "tub" | "dishes" | "sheet" | "pieces" | "plate" | "tin" | "pot" | "cloth";
export type Use = "eat" | "drink" | "skin" | "animals" | "wash" | "make" | "grow";
export type Says = { feel?: keyof typeof FEEL; sweet?: keyof typeof SWEET; rich?: keyof typeof RICH; gaps?: keyof typeof GAPS; by?: By[]; form?: Form; thick?: number; /** Grams one of them, or one helping, weighs. */ each?: number; n?: number; use?: Use; /** Share of hard wax in a melt. */ firm?: number; /** Per cent alcohol it's meant to reach. */ abv?: number; /** Extra words for picking a dose. */ also?: string };

export type MixIn = { id?: string; what: string; job?: Job; /** Only if somebody settled it. */ g?: number; /** A number from memory, not from the person. */ guess?: true };
export type MixPart = { id?: string; name: string; in: MixIn[] } & Pick<Says, "feel" | "sweet" | "rich" | "gaps" | "by" | "form" | "thick">;
/** A mixture as it's stored: only what somebody has said. Amounts, order, heat, time, checks and the picture are worked out again every time. */
export type MixIdea = { name: string; ask: string; thing: string; parts: MixPart[]; use?: Use; /** How much of it: whichever they said. Size in mm. */ much?: { g?: number; ml?: number; serves?: number; n?: number; size?: number[] }; keep?: { where?: "room" | "fridge" | "freezer" | "outside"; days?: number; sealed?: boolean }; /** Who it's for, if that matters: a toddler, a dog. */ who?: string; next?: number };

/** The ways of making that end up as a mixture, if what goes in is something you can weigh. */
export const MIXES: How[] = ["food", "mix", "garden"];
/** The way a plan is marked when its design is a mixture. */
export const MIXTURE = "mixture";
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), FEELS = Object.keys(FEEL) as (keyof typeof FEEL)[], SWEETS = Object.keys(SWEET) as (keyof typeof SWEET)[], RICHES = Object.keys(RICH) as (keyof typeof RICH)[];
/** A plan for one, the way `planOf` makes one for a drawn design. */
export const mixPlan = (ask: string, mix: MixIdea, o: { works?: string; log?: Plan["log"]; by?: string; shop?: import("../../materials/shop").Shop } = {}): Plan & { mix: MixIdea } => ({ v: 1, ask, name: mix.name.length > 26 ? cap(mix.name.slice(0, 27).replace(/\s+\S*$/, "")) : mix.name, blurb: o.works ?? "", sort: "thing", way: MIXTURE, mix, extras: [], works: o.works ?? "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: o.log ?? [], ...(o.by ? { by: o.by } : {}), ...(o.shop ? { shop: o.shop } : {}) });

// ---- the big half ----
let sums: ((idea: MixIdea) => Family) | undefined;
/** mixing.ts hangs itself here when it arrives. */
export const bringMix = (f: (idea: MixIdea) => Family) => { sums = f; };
/** Call this before anything that builds a plan with a mixture in it, or shows its settings. */
export const needMix = async (): Promise<void> => { if (!sums) await import("./mixing"); };
/** A mixture as a kind of thing with settings. Until the sums are here it has none, and can't be built. */
export const mixture = (idea: MixIdea): Family => sums?.(idea) ?? { id: MIXTURE, name: idea.thing, what: idea.thing, slots: [], ready: [], build: () => { throw new Error("The mixer isn't loaded yet."); } };

// ---- nothing that comes in from a link or a file is trusted ----
const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most) : ""), num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : undefined), one_ = <T extends string>(v: unknown, l: readonly T[]) => (l.includes(v as T) ? (v as T) : undefined), bare = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const BYS: By[] = ["kneaded", "risen", "baked", "fried", "boiled", "simmered", "steamed", "grilled", "cooked through", "melted", "frozen", "churned", "chilled", "dried", "whipped", "blended", "shaken", "stirred", "soaked", "brewed", "worked", "cast", "pressed", "spread", "rolled", "set", "cured", "steeped", "sprayed", "grown"], FORMS: Form[] = ["loaf", "cakes", "discs", "slab", "block", "balls", "pan", "bowl", "jar", "bottle", "glass", "tub", "dishes", "sheet", "pieces", "plate", "tin", "pot", "cloth"], USES: Use[] = ["eat", "drink", "skin", "animals", "wash", "make", "grow"], JOBS = ["main", "liquid", "fat", "sweet", "salt", "sour", "taste", "colour", "binds", "sets", "thickens", "raises", "keeps", "starts", "pieces", "helps"] as const, ID = /^[a-z][a-z0-9-]{0,24}$/;
/** Every field checked, and whatever isn't known left off. Nothing at all if there's nothing in it. */
export function cleanMix(raw: unknown): MixIdea | undefined {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || !Array.isArray(r.parts)) return undefined;
  const parts = r.parts.slice(0, 8).flatMap((p: any): MixPart[] => { const inn = (Array.isArray(p?.in) ? p.in.slice(0, 24) : []).flatMap((i: any): MixIn[] => { const what = text(i?.what, 48); return what ? [bare({ id: ID.test(i.id) ? String(i.id) : undefined, what, job: one_(i.job, JOBS), g: num(i.g, 0.001, 1e7), guess: i.guess === true ? (true as const) : undefined })] : []; }), seen: string[] = []; return inn.length ? [bare({ id: ID.test(p.id) ? String(p.id) : undefined, name: text(p.name, 80), in: inn.filter((i: MixIn) => !seen.includes(i.what) && seen.push(i.what)), feel: one_(p.feel, FEELS), sweet: one_(p.sweet, SWEETS), rich: one_(p.rich, RICHES), gaps: one_(p.gaps, Object.keys(GAPS) as (keyof typeof GAPS)[]), by: Array.isArray(p.by) ? BYS.filter((x) => p.by.includes(x)) : undefined, form: one_(p.form, FORMS), thick: num(p.thick, 0.1, 1000) })] : []; }); if (!parts.length) return undefined;
  const thing = text(r.thing, 80) || parts[0].name || "mixture", size = Array.isArray(r.much?.size) && r.much.size.length === 3 && r.much.size.every((x: unknown) => num(x, 1, 1e4)) ? (r.much.size as number[]).map((x) => num(x, 1, 1e4)!) : undefined, n = num(r.much?.n, 1, 1000), serves = num(r.much?.serves, 1, 1000), much = bare({ g: num(r.much?.g, 0.1, 1e7), ml: num(r.much?.ml, 0.1, 1e7), n: n && Math.round(n), serves: serves && Math.round(serves), size }), keep = bare({ where: one_(r.keep?.where, ["room", "fridge", "freezer", "outside"] as const), days: num(r.keep?.days, 1, 36500), sealed: r.keep?.sealed === true ? true : undefined });
  return bare({ name: text(r.name, 40) || cap(thing).slice(0, 40), ask: text(r.ask, 1000), thing, parts, use: one_(r.use, USES), much: Object.keys(much).length ? much : undefined, keep: Object.keys(keep).length ? keep : undefined, who: text(r.who, 60) || undefined, next: num(r.next, 1, 9999) });
}
