// Hole sizes, how tight, and what one fixing holds: the printed tables that go with a material, picked by what its own joining lines name.
import type { Material } from "./index";
import { FIXINGS as F } from "./joins";
import type { SourceId } from "./sources";
export type Table = { id: keyof typeof IN_FEW; name: string; /** Said before the table. */ says?: string; head: readonly string[]; rows: readonly { cells: readonly string[]; from: readonly SourceId[] }[]; tip: string; /** What the table and the tip rest on, besides the rows' own pages. */ from: readonly SourceId[] };
/** Each table in a word or two, for the line you open them from. */
const IN_FEW = { screwpilot: "pilot holes", inserts: "insert holes", tapdrill: "tapping drills", bolttorque: "bolt torques", rivets: "rivets", solder: "solder", weldrod: "welding wire", stitch: "thread and needle" } as const;
export const inFew = (l: readonly Table[]) => { const w = l.map((t) => IN_FEW[t.id]), s = w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : w[0] ?? ""; return s && s[0].toUpperCase() + s.slice(1); };
const pages = (r: object) => (r as { from?: readonly SourceId[] }).from ?? [];
type More<R> = { says?: string; pick?: (r: R) => boolean; /** Sentences of the tip that aren't about this material. */ skip?: RegExp; also?: readonly SourceId[] };
const whole = (v: number) => Math.round(v).toLocaleString("en-GB"), span = (l: readonly number[]) => (l[0] === l[1] ? `${l[0]}` : `${l[0]} to ${l[1]}`), kilos = (n: number) => whole(n > 500 ? Math.round(n / 9.81 / 5) * 5 : n / 9.81);
function table<R extends object>(id: Table["id"], name: string, f: { tip: string; from: readonly SourceId[]; rows: readonly R[] }, head: string[], cells: (r: R) => (string | number | undefined)[], { says, pick, skip, also }: More<R> = {}): Table {
  const rows = f.rows.filter((r) => pick?.(r) ?? true).map((r) => ({ cells: cells(r).map((c) => String(c ?? "")), from: pages(r) })), rowed = new Set(f.rows.flatMap(pages));
  return { id, name, says, head, rows, tip: f.tip.split(/(?<=\.) (?=[A-Z0-9])/).filter((s) => s && !skip?.test(s)).join(" "), from: [...f.from.filter((s) => !rowed.has(s)), ...(also ?? [])] };
}
/** Newtons to pull one screw straight out of solid wood, across the grain: the Wood Handbook's equation 8–10a. It wants the wood's oven-dry weight, and ours are weighed at 12% damp. */
export const screwHolds = (rho: number, mm: number, thread: number) => 108.25 * (rho / 1120) ** 2 * mm * thread;
/** The same for a plain round nail, equation 8–1a. */
export const nailHolds = (rho: number, mm: number, deep: number) => 54.12 * (rho / 1120) ** 2.5 * mm * deep;
/** Which row of the welding table each metal goes by, and what the tip says that's about it. */
const WELD: Record<string, [string, RegExp]> = { steel: ["mild steel", /5083|6082|stainless/], boxsteel: ["mild steel", /5083|6082|stainless/], stainless: ["stainless 304", /5083|6082/], al: ["aluminium 6082", /5083|stainless/], extrusion: ["aluminium 6082", /5083|stainless/], al5083: ["aluminium 5083", /6082|stainless/] };

export function holes(m: Material): Table[] {
  const said = m.joins.join(" "), has = (r: RegExp) => r.test(said), metal = m.in === "metal" || m.in === "softmetal", out: Table[] = [], rho = m.rho[0];
  if ((m.in === "timber" || m.in === "board") && has(/\bscrews?\b/i)) out.push(table("screwpilot", "Pilot holes for screws", F.screwpilot, ["Screw", "In softwood", "In hardwood", "Through the top piece"], (r) => [`${r.screw} mm`, `${r.softwood} mm`, `${r.hardwood} mm`, `${r.clearance} mm`], { also: [F.screwpull.from[0]],
    says: m.in === "timber" ? `One 4 mm screw with 25 mm of thread in this wood pulls straight out at about ${kilos(screwHolds(rho, 4, 25))} kg, by the Wood Handbook's sum${has(/\bnails?\b/i) ? `, and a 3 mm plain nail as deep at about ${kilos(nailHolds(rho, 3, 25))} kg` : ""}. If something hangs there for good, count on a sixth of that, as the handbook does for nails. In the end grain a screw holds a quarter less, and you can't rely on it.` : undefined }));
  if (m.in === "print" && has(/\binserts?\b/i)) out.push(table("inserts", "Holes for brass inserts", F.inserts, ["Insert", "Hole", "Length", "Wall round it", "Pulls out at"], (r) => [r.size, `${r.hole} mm`, `${r.length} mm`, `${r.wall} mm`, "pullPetgN" in r ? `${whole(r.pullPetgN)} N, printed PETG` : "pullAbsN" in r ? `${whole(r.pullAbsN)} N, moulded ABS` : undefined]));
  if ((metal || m.in === "plastic") && has(/\btapped\b/i)) out.push(table("tapdrill", "Drills for tapped threads", F.tapdrill, ["Thread", "Pitch", "Drill"], (r) => [r.size, `${r.pitch} mm`, `${r.drill} mm`]));
  // The torques are for steel bolts in steel. Stainless bolts and threads cut in aluminium want less, and we have no table for them.
  if (/^(box|spring)?steel$/.test(m.id) && has(/\bbolts?\b/i)) out.push(table("bolttorque", "How tight to do a bolt up", F.bolttorque, ["Class 8.8 bolt", "Dry", "Oiled", "Squeezes with"], (r) => [r.size, `${"dryMost" in r ? `${r.dry} to ${r.dryMost}` : r.dry} N·m`, "oiled" in r ? `${r.oiled} N·m` : undefined, "clampN" in r ? `${whole(r.clampN)} N` : undefined]));
  if (metal && has(/\brivets?\b/i)) out.push(table("rivets", "Blind rivets", F.rivets, ["Rivet", "Hole", "Breaks sideways", "Pulls off"], (r) => [`${r.size} mm`, `${span(r.hole)} mm`, `${whole(r.sidewaysN)} N`, `${whole(r.pullN)} N`], { skip: /^(Grip|Body) is/ }));
  // Only the kinds of solder its own lines name: silver solder would strip tinplate, and plumber's solder would melt pewter.
  const soft = has(/(soft|lead-free|tin-copper) (\S+ )?solder/i), hard = has(/silver solder|\bbraz/i);
  if (metal && (soft || hard)) { const noLead = m.id === "coppertube", lead = soft && !noLead;
    out.push(table("solder", "Solder", F.solder, ["Solder", "Melts", "Good for", "Flux"], (r) => [r.solder, `${span(r.melts)} °C`, r.for, r.flux], { pick: (r) => (r.melts[1] < 400 ? soft && !(noLead && /tin-lead/.test(r.solder)) : hard), skip: new RegExp(["aluminium", ...(/^stainless/.test(m.id) ? [] : ["^Stainless"]), ...(lead ? [] : ["last two soft", ...(noLead ? [] : ["In the UK"])]), ...(hard ? [] : ["brazed joint", "On a tube"])].join("|"), "i") })); }
  const w = WELD[m.id]; if (w && has(/\bweld|\bMIG\b|\bTIG\b/)) out.push(table("weldrod", "Filler for welding", F.weldrod, ["MIG wire and gas", "TIG rod and gas", "Stick", "The weld itself"], (r) => [`${r.mig}, under ${r.migGas}`, `${r.tig}, under ${r.tigGas}`, "stick" in r ? r.stick : undefined, `${r.weldMPa} MPa (${r.weldNote})`], { pick: (r) => r.metal === w[0], skip: w[1] }));
  if (m.in === "cloth" && m.id !== "yarn" && has(/stitch|\bsew/i)) out.push(table("stitch", "Thread and needle", F.stitch, ["Thread", "Tex", "Needle", "Breaks at"], (r) => [`Tkt ${r.ticket}`, r.tex, r.needle, `${r.threadN} N`]));
  return out;
}
