// What's kept of a design that was worked out from its jobs: the jobs, the tools it was made for, what was picked, and everything that came of it, packed small. It's small, so the first page can load it. The core is big, so it's fetched the first time there's such a design to show: `await needCore()`.
import type { Family } from "../machine/family";
import type { Step } from "../machine/model";
import { TOOL_IDS, TOOLS, type ToolId } from "../materials/tools";
import type { Finding } from "../lab/finding";
import type { Plan } from "../studio/plan";
import type { Vec } from "../sim/engine";
import type { Design, Job, Made, Sizes, Solved, Status, Use, Workshop } from "./types";

/** The way a plan is marked when its design was worked out. */
export const WORKED = "worked";
/** `out` is everything that was worked out, as `pack.ts` packs it. A link has none, and neither has a file from somebody else: it's worked out again here, so nobody can send a design that only says it's been proved. */
export type Kept = { /** What they call it: "trebuchet". */ thing: string; jobs: Job[]; shop: Workshop; picks: Record<string, string>; out?: string };
/** How one job went: as drawn, and with whatever hurts it most a bit out. */
export type Went = { job: string; got: number; worst: number; when: string };
/** Everything that was worked out. */
export type Done = {
  v: 1; /** What it was worked out from. If that has changed since, this is out of date. */ key: string; dt: number; uses: Use[]; made: Record<string, Made>;
  /** Where each part held on. A newer Bench may put things somewhere else, and then the parts don't fit any more. */ spots: Record<string, Vec[]>;
  /** Not there while it's still being worked out. */ proof?: { ready: boolean; jobs: Finding[]; open: string[]; cuts: Status["cuts"]; went: Went[]; /** How often it did its jobs in the simulator for this. */ runs: number };
  steps: Step[]; tools: string[]; /** What each part is called. */ called: Record<string, string>; tried: Record<string, Solved["tried"]>; rounds: Design["rounds"] };
export const keyOf = (k: Pick<Kept, "jobs" | "shop" | "picks">) => JSON.stringify([k.jobs.map((j) => [j.measure, j.least ?? null, j.most ?? null, Object.entries(j.with).sort()]), [...k.shop.tools].sort(), k.shop.hour, k.shop.spend ?? null, k.shop.send ?? null, k.shop.mine ?? null, Object.entries(k.picks).sort()]);

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** A plan for one. What it does is the line under its name. */
export const workedPlan = (ask: string, core: Kept, o: { log?: Plan["log"]; by?: string } = {}): Plan & { core: Kept } => ({ v: 1, ask, name: cap(core.thing).slice(0, 26), blurb: "", sort: "thing", way: WORKED, core, extras: [], works: low(core.jobs[0]?.says ?? "").replace(/\.$/, ""), tune: {}, locked: [], look: { color: "#ff501e", accent: "#ceff35", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: o.log ?? [], ...(o.by ? { by: o.by } : {}) });
export const isWorked = (p: Pick<Plan, "sort" | "way" | "core">): p is Plan & { core: Kept } => p.sort === "thing" && p.way === WORKED && !!p.core;

// ---- the big half ----
let core: { family(k: Kept): Family; /** Has it been worked out, and does that still hold? */ fresh(k: Kept): boolean } | undefined;
/** family.ts hangs itself here when it arrives. */
export const bringCore = (c: NonNullable<typeof core>) => { core = c; };
/** Call this before anything that builds a plan the core made. */
export const needCore = async (): Promise<void> => { if (!core) await import("./family"); };
export const hasCore = () => !!core;
export const worked = (k: Kept): Family => core?.family(k) ?? { id: WORKED, name: k.thing, what: k.thing, slots: [], ready: [], build: () => { throw new Error("The part of the Bench that works things out isn't loaded yet."); } };
/** Whether it has to be worked out before anybody can trust it. */
export const stale = (k: Kept): boolean => !k.out || !!core && !core.fresh(k);

// ---- whose tools it was made for ----
/** "a panel saw", "spanners". */
export const aTool = (t: ToolId): string => { const n = TOOLS[t].name, l = /^.[A-Z0-9₂]/.test(n) ? n : low(n); return /s$/.test(n) ? l : `${/^[aeiou]/i.test(n) ? "an" : "a"} ${l}`; };
/** What it takes to make this one, going by its own list, that isn't among these tools. */
export const lacking = (needs: string[] | undefined, mine: readonly ToolId[]): ToolId[] => TOOL_IDS.filter((t) => !mine.includes(t) && !!needs?.some((n) => n.split(":")[0] === TOOLS[t].name));
/** Was it worked out for a workshop with other tools than these? */
export const others = (k: Kept, mine: readonly ToolId[]): boolean => TOOL_IDS.some((t) => mine.includes(t) !== k.shop.tools.includes(t));

// ---- nothing that comes in from a link or a file is trusted ----
const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most) : ""), num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined), ID = /^[a-z][a-z0-9.-]{0,40}$/i, bare = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const sizes = (raw: unknown): Sizes => Object.fromEntries(Object.entries((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>).slice(0, 24).flatMap(([k, v]): [string, number | string][] => { if (!ID.test(k)) return []; const n = num(v, -1e6, 1e6), t = text(v, 60); return n !== undefined ? [[k, n]] : t ? [[k, t]] : []; }));
/** Every field checked, and whatever isn't known left off. Nothing at all if it has no job. `theirs`: it came from somebody else, so what they say came of it is left behind. */
export function cleanCore(raw: unknown, theirs = false): Kept | undefined {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || !Array.isArray(r.jobs)) return undefined;
  const jobs = r.jobs.slice(0, 12).flatMap((j: any): Job[] => { const measure = text(j?.measure, 40), least = num(j?.least, 0, 1e6), most = num(j?.most, 0, 1e6); return ID.test(measure) && (least !== undefined || most !== undefined) ? [bare({ id: ID.test(j.id) ? String(j.id) : measure, says: text(j.says, 200), measure, least, most, unit: text(j.unit, 12), with: sizes(j.with), set: (["said", "usual", "rule"] as const).find((x) => x === j.set) ?? "said" })] : []; }); if (!jobs.length) return undefined;
  const s = r.shop ?? {}, tools: ToolId[] = Array.isArray(s.tools) ? TOOL_IDS.filter((t) => s.tools.includes(t)) : [], mine = Object.fromEntries(TOOL_IDS.flatMap((t) => { const m = s.mine && typeof s.mine === "object" && Object.hasOwn(s.mine, t) ? Object.entries(sizes(s.mine[t])).filter((e): e is [string, number] => typeof e[1] === "number") : []; return m.length ? [[t, Object.fromEntries(m)]] : []; })) as Workshop["mine"], picks = Object.fromEntries(Object.entries(sizes(r.picks)).filter((e): e is [string, string] => typeof e[1] === "string" && ID.test(e[1])));
  return bare({ thing: text(r.thing, 60) || "project", jobs, shop: bare({ tools, hour: num(s.hour, 0, 500) ?? 15, spend: num(s.spend, 0, 1e5), send: s.send === true ? true : undefined, mine: Object.keys(mine!).length ? mine : undefined }), picks, out: !theirs && typeof r.out === "string" && r.out.length < 2e6 && /^[\w-]+$/.test(r.out) ? r.out : undefined });
}
