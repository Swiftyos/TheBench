// What a part's own words say holds it. A design says "glue and 4 × 40 mm screws" or "stands loose", and this turns that into something the sums can use.
import type { GlueId } from "../../materials/joins";

/** What it's stuck with: one of the library's glues, or one of the ways to join that isn't a glue. */
export type Stuck = GlueId | "weld" | "braze" | "solder" | "mortar" | "slip" | "wax";
export type Hold = {
  /** The words themselves. */ said: string; stuck?: Stuck; /** Screws, bolts, nails, rivets, dowels and pins: how many, how thick, how long, in mm. `each` when that many go in at every place it touches. */ pins?: { n: number; d?: number; long?: number; each: boolean; kind: "screw" | "bolt" | "nail" | "rivet" | "dowel" };
  sewn?: true; tied?: true; tape?: true; /** Pushed in, clipped or slotted, so it takes a pull to get it out. */ press?: true; moves?: "hinge" | "turn" | "slide"; /** Only stands, lies or hangs there. */ rests?: true;
};
const COUNT: Record<string, number> = { a: 1, an: 1, one: 1, its: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, sixteen: 16 };
/** The library's own names for a glue come first, then plain glue, then what's only there to keep water out. */
const STICKS: [RegExp, Stuck][] = [[/\bweld-on\b|\bacrylic cement|\btensol/i, "acrylicweld"], [/\bweld(ed|s)?\b|\b(in|as) one\b|\bone piece\b/i, "weld"], [/\bbrazed?\b|\bsilver solder/i, "braze"], [/\bsolder/i, "solder"], [/\bsuper ?glue|\bcyano/i, "superglue"], [/\bhot ?-?(melt )?glue|\bhot ?melt/i, "hotmelt"], [/\bepoxy|\bresin\b|\bfibreglass/i, "epoxy"], [/\bcontact (glue|adhesive|cement)|\bimpact adhesive/i, "contact"], [/\b(construction|grab) adhesive/i, "grab"], [/\bpipe cement|\bpvc cement/i, "pvcweld"], [/\bplastic weld|\bpoly(styrene)? cement/i, "plasticweld"], [/\bpolyurethane glue|\bpu glue|\bgorilla/i, "pu"], [/\bwaterproof (wood )?glue/i, "pvawater"], [/\bfabric glue/i, "fabricglue"], [/\btile adhesive|\btile cement/i, "tilecement"], [/\bglue|\bPVA\b|\badhesive|\bstuck\b/i, "pva"], [/\bscored\b|\bslipped\b|\bslip\b/i, "slip"], [/\bmelted wax|\bmelted in/i, "wax"], [/\bconcrete|\bcement|\bmortar|\bplaster|\bpoured (round|in|over)|\bcast in/i, "mortar"], [/\bsilicone|\bsealant/i, "siliconeseal"]];
const PINS = /\b(screw(s|ed)?|bolt(s|ed)?|nail(s|ed)?|rivet(s|ed)?|dowels?|pegs?|pegged|pins?|pinned|brads?|tacks?|tacked|staples?|stapled|points|nuts?|t-nuts?|studs?)\b/i;

/** Reads what's said to hold a part. Nothing if nothing is said. */
export function read(fix: string | undefined): Hold | null {
  const said = (fix ?? "").trim(); if (!said) return null; const t = said.replace(/\b(no|without|not|never|isn't|aren't) (any )?(glued?|screws?|screwed|nails?|fixed)\b/gi, " loose "), out: Hold = { said }, stuck = STICKS.find(([re]) => re.test(t)); if (stuck) out.stuck = stuck[1];
  /* A bulb "screws into its holder": that's no screw. */ const pin = t.replace(/^(it )?screws (?=on ?to|into)/i, "turns ").match(PINS); if (pin) { const wood = t.match(/(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)/), metric = t.match(/\bM(\d+(?:\.\d+)?)(?:\s*×\s*(\d+))?/), one = t.match(/(\d+(?:\.\d+)?)\s*mm (?:dowel|pin|bolt|screw|nail|rivet|hole)/i), before = t.slice(0, pin.index), words = before.toLowerCase().match(/[a-z]+|\d+(?![\d.]*\s*(×|mm))/g) ?? [], num = words.map((w) => (/^\d+$/.test(w) ? Number(w) : COUNT[w])).filter((n): n is number => n !== undefined && n > 0 && n < 100), w = pin[0].toLowerCase();
    out.pins = { n: num.length ? num[num.length - 1] : /s$/.test(w) || /ed$/.test(w) ? 2 : 1, d: metric ? Number(metric[1]) : wood ? Number(wood[1]) : one ? Number(one[1]) : undefined, long: metric?.[2] ? Number(metric[2]) : !metric && wood ? Number(wood[2]) : undefined, each: /\b(each|every|both|either|all)\b/i.test(t), kind: /^(nail|brad|tack|staple|point|panel)/.test(w) || /panel pins|framer's points/i.test(t) ? "nail" : /^rivet/.test(w) ? "rivet" : /^(dowel|pin|peg)/.test(w) ? "dowel" : metric || /^(bolt|nut|t-nut|stud)/.test(w) ? "bolt" : "screw" }; }
  if (/\b(sewn|sewing|stitch(es|ed|ing)?|hemmed)\b/i.test(t)) out.sewn = true;
  if (/\b(tied|ties|tie|knot(ted)?|lashed|lashing|strap(s|ped)?|rubber bands?|cable ties?|string|strung|cord|looped|loops|hooked|hung (on|from)|hangs (on|from)|linked|shackles?|carabiners?|jump rings?|rings along|woven|plait(ed)?|braided|bound|twisted|laced|lacing|webbing|buckles?|through the (ears?|nose|(ear ?)?lobes?))\b/i.test(t)) out.tied = true;
  if (/\btape[ds]?\b|\bsticky\b|\bhook[- ]and[- ]loop|\bvelcro|\bmagnets?\b|\bself-adhesive/i.test(t)) out.tape = true;
  if (/\b(press(ed)?|push(ed|es)?|snaps?|clips?|clipped|wedged?|slot(s|ted)?|halved|groove|friction|tight|rolled over|tucked|folded|threaded|screws (on ?to|into)|squeezed|stretched|gripped|spring|bent (over|up|round)|held (by|in|between|under)(?! your))\b/i.test(t) || (!stuck && !pin && /\bclamp(s|ed)?\b/i.test(t))) out.press = true;
  if (/\bhinged?s?\b/i.test(t)) out.moves = "hinge"; else if (!stuck || stuck[1] === "wax") { if (/\b(slides?|sliding|slid|runners?)\b/i.test(t)) out.moves = "slide"; else if (/\b(turns?|turning|pivots?|pivoting|spins?|swivels?|rolls?|revolves?)\b/i.test(t) || /\bruns? (in|on|round)\b|\bon (a|its|their|the) (bearings?|axles?)\b/i.test(t)) out.moves = "turn"; }
  if (!out.stuck && !out.pins && !out.sewn && !out.tied && !out.tape && !out.press && !out.moves) out.rests = true; else if (/\b(stands? loose|lifts? (off|out)|lies loose|sits? loose|nothing:)/i.test(t) && !out.stuck && !out.pins) out.rests = true;
  return out;
}
/** Does it stay where it is when it's pulled? */
export const firm = (h: Hold) => !h.rests && !!(h.stuck || h.pins || h.sewn || h.tied || h.tape || h.press || h.moves);
