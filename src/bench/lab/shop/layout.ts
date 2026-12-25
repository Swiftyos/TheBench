// Layout and reach study (shop-layout): where every bay sits, whether its module fits, whether the gantry arm reaches it
// and moves parts between bays without hitting anything, and how long a transfer takes.
// The heavy part — reach, swept-path clearance and timing — runs in the Rust engine kernel (engine/src/reach.rs).
// Design: hardware/container-chopshop/A/design/01-layout-and-reach.md.
import { finding, type Finding } from "../finding";
import type { Engine, ReachAnswer, ReachJob, ReachPoint } from "../../sim/engine";
import { grid, job, readLayout, setKnobs, shapesOf, type Bay, type Grid, type Layout, type ModuleShape } from "../../shop/layout";
import type { ShopPlan } from "../../shop/plan";

type Role = ReachJob["points"][number]["role"];
type Plot = NonNullable<Finding["plots"]>[number];
type Change = Record<string, number | string>;

/** One bay in the layout table: where it is, what is in it and where the gripper meets its part. */
export type LayoutBayRow = {
  id: string;
  side: "A" | "B";
  tier: "L" | "U";
  k: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  moduleId: string | null;
  moduleKg: number | null;
  pickX: number | null;
  pickY: number | null;
  pickZ: number | null;
  state: "ok" | "warn" | "bad" | "empty";
  reachMargin: number;
};
/** One module in the module table. */
export type LayoutModuleRow = { id: string; name: string; bays: string[]; w: number; d: number; h: number; kg: number; pieces: number[]; tier: "L" | "U" | "both"; merged: boolean };
/** One transfer in the transfer table. */
export type LayoutTransferRow = { from: string; to: string; dx: number; dz: number; yaw: number; time: number; travel: number; toolChange: boolean; clear: number; blocked: boolean; pair: string };
/** A band of the cross-section, in metres: y across the box from the corridor centreline, z up from the floor. */
export type LayoutBand = { name: string; kind: "rack" | "corridor" | "beam"; y0: number; y1: number; z0: number; z1: number };
/** What the page draws: the 4 × 13 bay map coloured by state, and the cross-section bands to scale. */
export type LayoutDiagram = {
  rows: ["AL", "AU", "BL", "BU"];
  cols: number[];
  cells: { bay: string; row: "AL" | "AU" | "BL" | "BU"; k: number; module: string | null; state: LayoutBayRow["state"]; reachMargin: number }[];
  bands: LayoutBand[];
  box: { innerW: number; innerH: number; innerL: number; corridorW: number; rackD: number; tierLowZ0: number; tierLowZ1: number; tierUpZ0: number; tierUpZ1: number };
};
export type LayoutTables = { bays: LayoutBayRow[]; modules: LayoutModuleRow[]; transfers: LayoutTransferRow[] };
export type LayoutResult = { findings: Finding[]; plots: Plot[]; diagram: LayoutDiagram; answer: ReachAnswer; tables: LayoutTables };

const REF_CYCLE = 20; // brief target for a transfer, s
const REF_FLOOR = 30; // brief floor, s
const ORDER = ["bay-count", "rail-span", "bay-fit", "reach-corner", "coverage", "dead-zone", "collision", "payload-arm", "payload-sheet", "cycle", "tool-change", "walkway", "door-gauge", "module-removal", "upper-service", "sheet-column", "corridor-gauge"];
const ROLE_WORD: Record<string, string> = { pick: "pick", place: "place", tool: "tool", handoff: "hand-off", corner: "corner" };
const PART_WORD: Record<string, string> = { load: "load", upper: "upper arm", forearm: "forearm", path: "path" };

const f3 = (x: number) => (Math.abs(x) < 0.0005 ? 0 : x).toFixed(3);
const f2 = (x: number) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
const f1 = (x: number) => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1);
const nx = (x: number) => Number(x.toFixed(6));
const find = (fs: Finding[], id: string) => fs.find((f) => f.id === "shop-layout." + id);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const trap = (d: number, v: number, a: number) => (d <= 0 ? 0 : d >= (v * v) / a ? d / v + v / a : 2 * Math.sqrt(d / a));

type Pt = { i: number; bay: number; role: Role; x: number; y: number; z: number };
type Fit = { shape: ModuleShape; gap: number; dim: "width" | "depth" | "height"; span: number; clear: number; merged: boolean; upper: boolean };
type Core = {
  plan: ShopPlan;
  L: Layout;
  g: Grid;
  shapes: ModuleShape[];
  j: ReachJob;
  ans: ReachAnswer;
  pts: Pt[];
  res: Map<number, ReachPoint>;
  findings: Finding[];
  fits: Fit[];
  moduleOfBay: Map<number, ModuleShape>;
};

/** Why a point failed the screen, in words, as [what, what stopped it]. */
function byOf(core: Core, p: Pt, r: ReachPoint): [string, string] {
  const L = core.L,
    id = core.g.bays[p.bay].id,
    name = "bay " + id + " " + ROLE_WORD[p.role];
  if (r.by === "reach") return [name, "reach " + f2(core.j.arm.reach) + " m"];
  if (r.by === "Z top") return [name, "Z stroke top " + f2(L.liftZ1) + " m"];
  if (r.by === "Z bottom") return [name, "Z stroke bottom " + f2(L.liftZ0) + " m"];
  if (r.by === "inner") return [name, "inner dead zone " + f2(L.armMinReach) + " m"];
  if (r.by === "opening") return ["arm line", "bay " + id + (r.info === 3 ? " floor" : r.info === 4 ? " ceiling" : " side wall")];
  return [name, "reach " + f2(core.j.arm.reach) + " m"];
}

/** What a module's envelope leaves against its bay: the smallest of the side, depth and height gaps. */
function fitsOf(core: Core): Fit[] {
  const L = core.L,
    g = core.g,
    out: Fit[] = [];
  const at = new Map(g.bays.map((b) => [b.id, b]));
  for (const s of core.shapes) {
    if (s.bays.length === 0) continue;
    const bs = s.bays.map((id) => at.get(id));
    if (bs.some((b) => !b)) continue; // job() reports the missing bay
    const bays = bs as Bay[],
      first = bays[0];
    const merged = (first.tier === "L" && bays.some((b) => b.tier === "U")) || (first.tier === "U" && bays.some((b) => b.tier === "L"));
    const span = Math.max(...bays.map((b) => b.x1)) - Math.min(...bays.map((b) => b.x0));
    const clear = merged ? L.tierUpZ1 - L.tierLowZ0 : Math.min(...bays.map((b) => b.z1 - b.z0));
    const byW = (span - s.w) / 2,
      byD = L.rackD - s.d,
      byH = clear - s.h;
    const gap = Math.min(byW, byD, byH);
    const dim: Fit["dim"] = gap === byH ? "height" : gap === byW ? "width" : "depth";
    out.push({ shape: s, gap, dim, span, clear, merged, upper: first.tier === "U" });
  }
  return out;
}

function raw(plan: ShopPlan, e: Engine): Core {
  const L = readLayout(plan),
    g = grid(plan);
  const shapes = shapesOf(plan, L);
  const j = job(plan);
  const ans = e.shopReach(j);
  const pts: Pt[] = j.points.map((p, i) => ({ i, bay: p.bay, role: p.role, x: p.x, y: p.y, z: p.z }));
  const res = new Map(ans.points.map((r) => [r.index, r]));
  const moduleOfBay = new Map<number, ModuleShape>();
  for (const s of shapes)
    for (const id of s.bays) {
      const b = g.bays.find((x) => x.id === id);
      if (b) moduleOfBay.set(b.index, s);
    }
  const core: Core = { plan, L, g, shapes, j, ans, pts, res, findings: [], fits: [], moduleOfBay };
  core.fits = fitsOf(core);
  core.findings = findingsOf(core);
  return core;
}

function findingsOf(c: Core): Finding[] {
  const { L, g, j, ans, shapes } = c,
    out: Finding[] = [];
  const mk = (f: Omit<Finding, "ok" | "margin">) => out.push(finding(f));
  const corner = c.pts.filter((p) => p.role === "corner");
  const handoffs = c.pts.filter((p) => p.role !== "corner");
  const rOf = (p: Pt) => c.res.get(p.i) as ReachPoint;
  const bayName = (bay: number) => g.bays[bay].id;

  // 1. bay-count
  {
    const bays = g.bays.length,
      target = 48,
      floor = 40;
    mk({
      id: "shop-layout.bay-count",
      name: "Bays on the two racks",
      value: bays,
      limit: target,
      unit: "bays",
      better: "more",
      says:
        bays >= target
          ? `${bays} bays fit the box: ${g.n} positions along each side and tier, against the ${target} target${bays >= floor ? "" : " and the " + floor + " floor"}.`
          : `Only ${bays} bays fit the box: ${bays} against the ${target} target${bays >= floor ? ", still above the " + floor + " floor" : ", below the " + floor + " floor"}.`,
      how: "Positions along each row = floor((innerL − 2 × endZone) / bayW); bays = positions × 2 sides × 2 tiers.",
      sums: [
        ["Frontage", `${L.innerL} − 2 × ${L.endZone} = ${f3(g.frontage)} m`],
        ["Positions per row", `floor(${f3(g.frontage)} / ${L.bayW}) = ${g.n}`],
        ["Bays", `${g.n} × 2 sides × 2 tiers = ${bays}`],
        ["Against target", `${bays} / ${target} = ${f3(bays / target)}`],
      ],
      source: "01-layout-and-reach §6.1; brief NEED-025 (target 48, floor 40)",
      limits: "Counts full positions only; a partly usable position is not counted.",
    });
  }

  // 2. rail-span
  {
    const covered = g.bays
      .filter((b) => b.tier === "L" && b.side === "A")
      .map((b) => b.k)
      .filter((k) => {
        const b = g.bays.find((x) => x.side === "A" && x.tier === "L" && x.k === k) as Bay;
        return L.railX0 <= b.x0 + L.toolInset + 1e-12 && b.x1 - L.toolInset <= L.railX1 + 1e-12;
      });
    const n = g.n,
      value = covered.length;
    const first = g.bays.find((b) => b.side === "A" && b.tier === "L" && b.k === 0) as Bay,
      last = g.bays.find((b) => b.side === "A" && b.tier === "L" && b.k === n - 1) as Bay;
    const spareLo = first.x0 + L.toolInset - L.railX0,
      spareHi = L.railX1 - (last.x1 - L.toolInset);
    const missing = Array.from({ length: n }, (_, k) => k).filter((k) => !covered.includes(k));
    const missText = missing.length
      ? missing
          .slice(0, 4)
          .map((k) => `position ${k} reaches ${f3(k === 0 || k === n - 1 ? (k === 0 ? -spareLo : -spareHi) : 0)} m past the rail`)
          .join(", ")
      : "";
    mk({
      id: "shop-layout.rail-span",
      name: "Bay positions the rail covers",
      value,
      limit: n,
      unit: "positions",
      better: "more",
      says:
        value === n
          ? `The ${f2(L.railX1 - L.railX0)} m rail covers all ${n} bay positions: the outermost pick points keep ${f3(Math.min(spareLo, spareHi))} m to spare at each end.`
          : `The rail covers ${value} of ${n} bay positions: ${missText}. The grid needs a rail ${f2(Math.max(last.x1 - L.toolInset, L.railX1) - Math.min(first.x0 + L.toolInset, L.railX0))} m long.`,
      how: "A position is covered when its two tool-inset pick limits (x0 + toolInset and x1 − toolInset) lie between railX0 and railX1.",
      sums: [
        ["Grid span", `${f3(first.x0)} to ${f3(last.x1)} m`],
        ["Pick limits", `${f3(first.x0 + L.toolInset)} to ${f3(last.x1 - L.toolInset)} m`],
        ["Rail", `${f2(L.railX0)} to ${f2(L.railX1)} m`],
        ["Spare at each end", `${f3(spareLo)} m / ${f3(spareHi)} m`],
        ["Covered", `${value} of ${n} positions`],
      ],
      source: "01-layout-and-reach §6.1; brief NEED-007",
      limits: "Covers the rail ends only; reach along the rail is the reach-corner check.",
    });
  }

  // 3. bay-fit
  {
    const worst = c.fits.reduce<Fit | null>((a, b) => (!a || b.gap < a.gap ? b : a), null);
    const lim = L.bayClear;
    if (!worst) {
      mk({ id: "shop-layout.bay-fit", name: "Module fit in its bay", value: 0, limit: lim, unit: "m", better: "more", advice: true, says: "No module is placed in any bay, so no fit was checked.", how: "Compared each module envelope with its bay walls.", source: "01-layout-and-reach §6.1" });
    } else {
      const s = worst.shape,
        G = f3(worst.gap),
        limS = f3(lim);
      let what: string, sits: string, where: string;
      if (worst.dim === "height") {
        what = "The tallest module is " + (s.name.toLowerCase().startsWith("the ") ? s.name : "the " + s.name);
        sits = ` at ${f2(s.h)} m in a ${f2(worst.clear)} m ${worst.merged ? "two-tier column" : worst.upper ? "upper bay" : "lower bay"}`;
        where = worst.merged ? "the top beam" : "the tier above it";
      } else if (worst.dim === "width") {
        what = "The widest module is the " + s.name;
        sits = ` at ${f2(s.w)} m in a ${f2(worst.span)} m bay`;
        where = "each side wall";
      } else {
        what = "The deepest module is the " + s.name;
        sits = ` at ${f2(s.d)} m on a ${f2(L.rackD)} m rack`;
        where = "the rack face";
      }
      const verb = worst.gap < -1e-9 ? `overlaps ${where} by ${f3(-worst.gap)} m` : worst.gap <= 1e-9 ? `touches ${where}` : `clears ${where} by ${G} m`;
      mk({
        id: "shop-layout.bay-fit",
        name: "Module fit in its bay",
        value: worst.gap,
        limit: lim,
        unit: "m",
        better: "more",
        says: `${what}${sits}: it ${verb}, ${G} m gap against ${limS} m asked.`,
        how: "Smallest of (bay width − module width) / 2, rack depth − module depth and tier clear height − module height, over every module.",
        sums: [
          ["Width gap", `(${f2(worst.span)} − ${f2(s.w)}) / 2 = ${f3((worst.span - s.w) / 2)} m`],
          ["Depth gap", `${f2(L.rackD)} − ${f2(s.d)} = ${f3(L.rackD - s.d)} m`],
          ["Height gap", `${f2(worst.clear)} − ${f2(s.h)} = ${f3(worst.clear - s.h)} m`],
          ["Worst", `${s.id}: ${G} m against ${limS} m`],
        ],
        source: "01-layout-and-reach §6.1; handling allowance 0.020 m",
        limits: "Envelope boxes only: real module shapes, lifting clearances, cables and slide-out travel are not modelled.",
      });
    }
  }

  // 4. reach-corner
  {
    const w = corner.reduce<Pt | null>((a, b) => (!a || rOf(b).margin < rOf(a).margin ? b : a), null);
    if (!w) {
      mk({ id: "shop-layout.reach-corner", name: "Reach at the worst bay corner", value: 0, limit: 0.2, unit: "m", better: "more", advice: true, says: "There are no bays, so no bay corner was checked.", how: "Reach from the shoulder to each 50 mm inset bay corner.", source: "01-layout-and-reach §6.2; NEED-026" });
    } else {
      const r = rOf(w),
        reach = j.arm.reach,
        d = r.dist,
        m = r.margin;
      const target = 0.2,
        floor = 0.05;
      const tail = m >= target ? "at or above the " + f2(target) + " m target" : m >= floor ? `short of the ${f2(target)} m target, above the ${f2(floor)} m floor` : "below the " + f2(floor) + " m floor";
      const xs = clamp(w.x, L.railX0, L.railX1),
        zs = clamp(w.z, L.liftZ0, L.liftZ1);
      mk({
        id: "shop-layout.reach-corner",
        name: "Reach at the worst bay corner",
        value: m,
        limit: target,
        unit: "m",
        better: "more",
        says: m >= 0 ? `The worst bay corner sits ${f3(d)} m from the shoulder, inside the ${f2(reach)} m reach by ${f3(m)} m: ${tail}.` : `The worst bay corner sits ${f3(d)} m from the shoulder, past the ${f2(reach)} m reach by ${f3(-m)} m: ${tail}.`,
        how: "For every bay's four 50 mm inset back corners: the shoulder takes the best rail x and height it can; distance = √((x − x_s)² + y² + (z − z_s)²); margin = reach − distance. Worst corner shown.",
        sums: [
          ["Worst corner", `bay ${bayName(w.bay)}, x ${f3(w.x)}, y ${f3(w.y)}, z ${f3(w.z)} m`],
          ["Shoulder", `x ${f3(xs)}, z ${f3(zs)} m`],
          ["Distance", `√(${f3(w.x - xs)}² + ${f3(w.y)}² + ${f3(w.z - zs)}²) = ${f3(d)} m`],
          ["Margin", `${f2(reach)} − ${f3(d)} = ${f3(m)} m`],
          ["Against target", `${f3(m)} / ${f2(target)} = ${f3(m / target)}`],
        ],
        source: "01-layout-and-reach §6.2; brief NEED-026 (target 0.20 m, floor 0.05 m)",
        limits: "Radial reach screen only: no wrist orientation, joint limits or singularities. The lift stroke ends are assumed.",
        pairs: [byOf(c, w, r)],
      });
    }
  }

  // 5. coverage
  {
    const total = g.bays.length,
      pass: boolean[] = [],
      missed: string[] = [];
    let closely: { p: Pt; r: ReachPoint } | null = null;
    for (const b of g.bays) {
      const mine = handoffs.filter((p) => p.bay === b.index);
      const good =
        mine.length > 0 &&
        mine.every((p) => {
          const r = rOf(p);
          return r.reachable && r.margin >= 0.2 - 1e-12;
        });
      pass.push(good);
      if (!good) {
        if (!mine.length) missed.push(b.id + " has no pick point");
        else {
          const p = mine.reduce((a, q) => (rOf(q).margin < rOf(a).margin ? q : a));
          const r = rOf(p);
          missed.push(`${b.id}'s ${ROLE_WORD[p.role]} point is ${f3(r.dist)} m from the shoulder, ${f3(0.2 - r.margin)} m short of the 0.20 m margin`);
        }
      }
      for (const p of mine) {
        const r = rOf(p);
        if (!closely || r.margin < closely.r.margin) closely = { p, r };
      }
    }
    const n = pass.filter(Boolean).length,
      pct = (100 * n) / total;
    mk({
      id: "shop-layout.coverage",
      name: "Bays passing the hand-off screen",
      value: pct,
      limit: 100,
      unit: "%",
      better: "more",
      says:
        n === total
          ? `All ${total} bays pass the radial screen at their hand-off points; the closest has ${f3(closely ? closely.r.margin : 0)} m to spare.`
          : `${n} of ${total} bays pass the radial screen at their hand-off points (${f2(pct)} %): ${missed.slice(0, 3).join("; ")}${missed.length > 3 ? "; and " + (missed.length - 3) + " more" : ""}.`,
      how: "Every bay's hand-off points are tested for reach, the inner dead zone and the bay opening with 50 mm inset; a bay passes when it has at least one hand-off point and all of them keep 0.20 m reach margin.",
      sums: [
        ["Bays passing", `${n} of ${total}`],
        ["Coverage", `100 × ${n} / ${total} = ${f2(pct)} %`],
        ["Closest hand-off", closely ? `bay ${bayName(closely.p.bay)} at ${f3(closely.r.dist)} m, margin ${f3(closely.r.margin)} m` : "none"],
      ],
      source: "01-layout-and-reach §6.2; brief NEED-007",
      limits: "Radial and opening screen only; it does not prove a service path, approach or load rating.",
      pairs: closely ? [byOf(c, closely.p, closely.r)] : undefined,
    });
  }

  // 6. dead-zone
  {
    if (!handoffs.length) {
      mk({
        id: "shop-layout.dead-zone",
        name: "Distance to the nearest hand-off",
        value: 0,
        limit: L.armMinReach,
        unit: "m",
        better: "more",
        advice: true,
        says: "No hand-off points are declared, so the inner dead zone was not checked.",
        how: "Distance from the best shoulder to the nearest hand-off point.",
        source: "01-layout-and-reach §6.2; NEED-007",
      });
    } else {
      const near = handoffs.reduce((a, p) => (rOf(p).dist < rOf(a).dist ? p : a));
      const r = rOf(near),
        d = r.dist,
        lim = L.armMinReach;
      mk({
        id: "shop-layout.dead-zone",
        name: "Distance to the nearest hand-off",
        value: d,
        limit: lim,
        unit: "m",
        better: "more",
        says: d >= lim ? `The nearest hand-off point is ${f3(d)} m from the shoulder: ${f2(d / lim)}× the ${f2(lim)} m inner dead zone.` : `The nearest hand-off point is ${f3(d)} m from the shoulder: inside the ${f2(lim)} m inner dead zone by ${f3(lim - d)} m.`,
        how: "Shortest shoulder-to-hand-off distance over all declared hand-off points, against the inner dead-zone radius.",
        sums: [
          ["Nearest", `bay ${bayName(near.bay)} at ${f3(d)} m`],
          ["Dead zone", `${f2(lim)} m`],
          ["Ratio", `${f3(d)} / ${f2(lim)} = ${f2(d / lim)}×`],
        ],
        source: "01-layout-and-reach §6.2; brief NEED-007",
        limits: "A failed inner-radius test at the closest shoulder may admit another shoulder pose; this one is the best shoulder height and rail x only.",
      });
    }
  }

  // 7. collision
  {
    const lim = j.clearance;
    if (!ans.transfers.length) {
      mk({
        id: "shop-layout.collision",
        name: "Clearance along the transfer paths",
        value: 0,
        limit: lim,
        unit: "m",
        better: "more",
        advice: true,
        says: "No transfers are given, so no path clearance was checked.",
        how: "Swept tray box and two arm capsules against every solid along each path.",
        source: "01-layout-and-reach §6.2; brief §8 step 2",
      });
    } else {
      const obsName = (o: number): string => (o >= 0 ? (j.obstacles[o]?.name ?? "obstacle " + o) : o <= -10 ? "bay " + (g.bays[-10 - o]?.id ?? "?") + " side wall" : "missing path");
      const tr = ans.transfers;
      const worst = tr.reduce((a, b) => (b.clear < a.clear ? b : a));
      const mv = j.transfers[worst.index],
        loadName = j.loads[mv.load]?.name ?? "load";
      const part = worst.part === "load" ? loadName : PART_WORD[worst.part];
      const on = obsName(worst.obstacle);
      const C = f3(worst.clear),
        limS = f3(lim);
      const blocked = tr.filter((t) => t.blocked);
      const says = !worst.verified
        ? `A transfer path could not be checked (unreachable pose ${f2(worst.at)} m along it): it never passes and is blocked.`
        : worst.clear < 0
          ? `The ${part} overlaps ${on} by ${f3(-worst.clear)} m along the ${bayName(mv.from)} to ${bayName(mv.to)} move: the move is blocked.`
          : `The closest a moving ${loadName} gets to anything is ${C} m: the ${part} clears ${on} by ${C} m against ${limS} m asked${worst.clear < lim ? "; that blocks the move" : ""}.`;
      const tight = ans.tightest.length ? ans.tightest : tr.map((t) => t.index).sort((a, b) => tr[a].clear - tr[b].clear);
      const pairs: [string, string][] = tight.slice(0, 20).map((i) => {
        const t = tr[i],
          m = j.transfers[i];
        return [t.part === "load" ? (j.loads[m.load]?.name ?? "load") : PART_WORD[t.part], obsName(t.obstacle)];
      });
      mk({
        id: "shop-layout.collision",
        name: "Clearance along the transfer paths",
        value: worst.clear,
        limit: lim,
        unit: "m",
        better: "more",
        says,
        how: "Each transfer extracts the tray, travels along the corridor and inserts it, in steps of at most 20 mm (and the base turn in 2° steps); the tray box and two arm capsules (radius 0.06 m) are tested against every solid, and half a step is swept off each clearance.",
        sums: [
          ["Transfers checked", String(tr.length)],
          ["Blocked", String(blocked.length)],
          ["Closest", `${bayName(mv.from)} to ${bayName(mv.to)}: ${part} against ${on}, ${C} m`],
          ["Limit", limS + " m"],
        ],
        source: "01-layout-and-reach §6.2; brief §8 step 2",
        limits: "Box load and two arm capsules only; a 20 mm step can miss smaller approach and gives no sweep bound for rotating links. Gantry beam, carriage, hoses and real link shapes are not modelled.",
        pairs,
      });
    }
  }

  // 8. payload-arm
  {
    const lift = L.trayMaxKg + L.gripperKg;
    const ok = L.armPayload >= lift;
    mk({
      id: "shop-layout.payload-arm",
      name: "Arm payload for a loaded tray",
      value: L.armPayload,
      limit: lift,
      unit: "kg",
      better: "more",
      says: ok
        ? `The arm is rated ${f2(L.armPayload)} kg against ${f2(lift)} kg for a loaded tray plus the gripper: ${f2(L.armPayload / lift)}× what it has to lift.`
        : `The arm is rated ${f2(L.armPayload)} kg but a loaded tray plus the gripper weighs ${f2(lift)} kg: ${f2(L.armPayload / lift)}× what it has to lift, ${f2(lift - L.armPayload)} kg short.`,
      how: "Heaviest routine lift = heaviest loaded tray + gripper mass; compared with the arm's rated payload.",
      sums: [
        ["Loaded tray", `${f2(L.trayMaxKg)} kg`],
        ["Gripper", `${f2(L.gripperKg)} kg`],
        ["Lift needed", `${f2(L.trayMaxKg)} + ${f2(L.gripperKg)} = ${f2(lift)} kg`],
        ["Arm", `${f2(L.armPayload)} kg`],
        ["Margin", `${f2(L.armPayload)} / ${f2(lift)} = ${f2(L.armPayload / lift)}×`],
      ],
      source: "01-layout-and-reach §6.2; brief NEED-006",
      limits: "Rated payload is assumed to hold everywhere in the envelope; the real proof is a full-reach load test.",
    });
  }

  // 9. payload-sheet
  {
    const mass = L.sheetLen * L.sheetWid * L.sheetThk * L.sheetDensity;
    const net = L.armPayload - L.sheetHeadKg;
    const usesLoader = L.sheetLoaderKg > 0;
    const value = usesLoader ? L.sheetLoaderKg : net;
    mk({
      id: "shop-layout.payload-sheet",
      name: "Lift for a ply sheet",
      value,
      limit: mass,
      unit: "kg",
      better: "more",
      says: usesLoader
        ? value >= mass
          ? `A ${f2(value)} kg vacuum sheet loader lifts a ${f1(mass)} kg ply sheet: ${f2(value / mass)}× its mass.`
          : `A ${f2(value)} kg vacuum sheet loader is ${f2(mass - value)} kg short of a ${f1(mass)} kg ply sheet: ${f2(value / mass)}× its mass.`
        : value >= mass
          ? `The arm lifts the ${f1(mass)} kg ply sheet itself: ${f2(net)} kg left after its ${f1(L.sheetHeadKg)} kg vacuum head, ${f2(value / mass)}× the mass.`
          : `No vacuum sheet loader: the ${f1(L.armPayload)} kg arm less its ${f1(L.sheetHeadKg)} kg vacuum head has ${f2(net)} kg for a ${f1(mass)} kg sheet: ${f2(value / mass)}×, ${f2(mass - value)} kg short.`,
      how: "Sheet mass = length × width × thickness × density. Lift available = the vacuum sheet loader's net rating, or the arm payload less the head when there is no loader.",
      sums: [
        ["Sheet volume", `${f2(L.sheetLen)} × ${f2(L.sheetWid)} × ${f3(L.sheetThk)} = ${f3(L.sheetLen * L.sheetWid * L.sheetThk)} m³`],
        ["Sheet mass", `${f3(L.sheetLen * L.sheetWid * L.sheetThk)} × ${L.sheetDensity} = ${f3(mass)} kg`],
        ["Lift available", usesLoader ? `${f2(L.sheetLoaderKg)} kg net loader` : `${f1(L.armPayload)} − ${f1(L.sheetHeadKg)} = ${f2(net)} kg`],
        ["Margin", `${f2(value)} / ${f3(mass)} = ${f2(value / mass)}×`],
      ],
      source: "01-layout-and-reach §6.2; brief NEED-006 and NEED-003 (2440 × 1220 sheet)",
      limits: "Mass and net lift only; clamping, the feed path and whether the sheet fits the router column are separate questions.",
    });
  }

  // 10. cycle, 11. tool-change (both read the engine's reference move)
  {
    const ref = ans.reference,
      dx = L.refDx;
    const tgt = REF_CYCLE,
      flr = REF_FLOOR;
    const t = ref.time,
      trv = ref.travel,
      hand = ref.handling;
    const tail = t <= tgt ? "" : t <= flr ? `, over the ${tgt} s target but inside the ${flr} s floor` : `, over the ${tgt} s target and the ${flr} s floor`;
    mk({
      id: "shop-layout.cycle",
      name: "Reference transfer time",
      value: t,
      limit: tgt,
      unit: "s",
      better: "less",
      says: `A ${dx} m transfer takes ${f2(t)} s: ${f2(trv)} s of travel plus ${f2(hand)} s of pick and place${tail}.`,
      how: "Trapezoid move time on each axis (d/v + v/a when d ≥ v²/a, else 2√(d/a)); the axes run together, so travel = max(tX, tZ, tR); handling time is added.",
      sums: [
        ["Rail", `${dx} m at ${L.railV} m/s, ${L.railA} m/s² → ${f2(ref.tx)} s`],
        ["Lift", `${f2(Math.abs(clamp(L.tierUpZ0 + L.pickRise, L.liftZ0, L.liftZ1) - clamp(L.tierLowZ0 + L.pickRise, L.liftZ0, L.liftZ1)))} m → ${f2(ref.tz)} s`],
        ["Turn", `${L.yawMax}° at ${L.yawV} °/s, ${L.yawA} °/s² → ${f2(ref.tr)} s`],
        ["Travel", `max(${f2(ref.tx)}, ${f2(ref.tz)}, ${f2(ref.tr)}) = ${f2(trv)} s`],
        ["Handling", `${L.tPick} + ${L.tStow} + ${L.tDeploy} + ${L.tPlace} = ${f2(hand)} s`],
        ["Time", `${f2(trv)} + ${f2(hand)} = ${f2(t)} s`],
        ["Margin", `${tgt} / ${f2(t)} = ${f2(tgt / t)}×`],
      ],
      source: "01-layout-and-reach §6.2; brief NEED-027 (target 20 s, floor 30 s)",
      limits: "Timing only: repositioning, settling, grip delays, path feasibility and tool detours are not included.",
    });
    const tt = ref.toolTime,
      tool = L.tTool;
    const ttail = tt <= tgt ? "" : tt <= flr ? `, over the ${tgt} s target, inside the ${flr} s floor` : `, over the ${tgt} s target and the ${flr} s floor`;
    mk({
      id: "shop-layout.tool-change",
      name: "Reference transfer with a tool change",
      value: tt,
      limit: tgt,
      unit: "s",
      better: "less",
      says: `With a ${tool} s tool change the ${dx} m move takes ${f2(tt)} s: ${f2(t)} s plus ${f2(tool)} s${ttail}.`,
      how: "Reference transfer time plus the tool-change time.",
      sums: [
        ["Move", `${f2(t)} s`],
        ["Tool change", `${f2(tool)} s`],
        ["Total", `${f2(t)} + ${f2(tool)} = ${f2(tt)} s`],
        ["Margin", `${tgt} / ${f2(tt)} = ${f2(tgt / tt)}×`],
        ["Tool-change time that fits", `${f2(tgt - t)} s`],
      ],
      source: "01-layout-and-reach §6.2; brief NEED-027",
      limits: "Tool change is a single number; the detour to the tool rack and a slower path are not included.",
    });
  }

  // 12. walkway
  {
    const mm = L.corridorW * 1000,
      lim = L.walkwayMin;
    mk({
      id: "shop-layout.walkway",
      name: "Corridor width with modules stowed",
      value: mm,
      limit: lim,
      unit: "mm",
      better: "more",
      says:
        mm >= lim ? `The corridor is ${Math.round(mm)} mm wide with modules stowed: above the ${lim} mm target, but that is gross width only; the parked robot, uprights, controls and services still have to be subtracted.` : `The corridor is ${Math.round(mm)} mm wide with modules stowed: below the ${lim} mm target.`,
      how: "Gross corridor width = corridorW, with every module wholly inside its rack (bay-fit enforces rack depth − module depth ≥ 0.020 m).",
      sums: [
        ["Corridor", `${f2(L.corridorW)} m = ${Math.round(mm)} mm`],
        ["Target", `${lim} mm`],
        ["Gross margin", `${Math.round(mm)} / ${lim} = ${f2(mm / lim)}×`],
      ],
      source: "01-layout-and-reach §6.1; brief NEED-011 (target 600 mm, floor 500 mm)",
      limits: "Gross width only, not measured clear width: parked robot, uprights, controls, services and a pulled-out module are not subtracted.",
    });
  }

  // 13. door-gauge
  {
    const side = (L.doorW - L.productW) / 2,
      top = L.doorH - L.productH,
      value = Math.min(side, top),
      lim = L.doorClear;
    const limS = f3(lim),
      G = f3(value);
    mk({
      id: "shop-layout.door-gauge",
      name: "Target product through the door",
      value,
      limit: lim,
      unit: "m",
      better: "more",
      says: `The ${f2(L.productW)} m × ${f2(L.productH)} m product passes the ${f2(L.doorW)} m × ${f2(L.doorH)} m door with ${G} m to spare ${side <= top ? "at each side" : "above"}: ${f2(value / lim)}× the ${limS} m handling allowance.`,
      how: "Smallest of (door width − product width) / 2 and door height − product height.",
      sums: [
        ["Side clearance", `(${f2(L.doorW)} − ${f2(L.productW)}) / 2 = ${f3(side)} m`],
        ["Height clearance", `${f2(L.doorH)} − ${f2(L.productH)} = ${f3(top)} m`],
        ["Smallest", `${G} m against ${limS} m`],
      ],
      source: "01-layout-and-reach §6.1; brief NEED-022",
      limits: "The door opening only, for a rigid box; the path to the door, tilting and the corridor are separate checks.",
    });
  }

  // 14. module-removal
  {
    let best: { s: ModuleShape; kg: number } | null = null;
    for (const s of shapes) for (const kg of s.pieces) if (!best || kg > best.kg) best = { s, kg };
    const lim = L.pieceMax;
    if (!best) {
      mk({ id: "shop-layout.module-removal", name: "Heaviest single piece", value: 0, limit: lim, unit: "kg", better: "less", advice: true, says: "No modules are placed, so there are no pieces to weigh.", how: "Largest piece mass over every module.", source: "01-layout-and-reach §6.1; NEED-019" });
    } else {
      const { s, kg } = best,
        ok = kg <= lim;
      mk({
        id: "shop-layout.module-removal",
        name: "Heaviest single piece",
        value: kg,
        limit: lim,
        unit: "kg",
        better: "less",
        says: ok ? `The heaviest single piece is ${f2(kg)} kg (${s.name}), ${f2(lim - kg)} kg below the ${lim} kg one-person limit.` : `The heaviest single piece is ${f2(kg)} kg (${s.name}), ${f2(kg - lim)} kg over the ${lim} kg one-person limit.`,
        how: "Largest entry in every module's piece-mass list.",
        sums: [
          ["Heaviest piece", `${s.name}: ${f2(kg)} kg`],
          ["Limit", `${lim} kg`],
          ["Margin", `${lim} / ${f2(kg)} = ${f2(lim / kg)}×`],
        ],
        source: "01-layout-and-reach §6.1; brief NEED-019",
        limits: "Piece masses are placeholders until measured; lifting posture and access are not modelled.",
      });
    }
  }

  // 15. upper-service
  {
    let best: { s: ModuleShape; kg: number } | null = null;
    for (const s of shapes) {
      if (s.bays.length === 0) continue;
      const bs = s.bays.map((id) => g.bays.find((b) => b.id === id)).filter((b): b is Bay => !!b);
      if (!bs.length || bs.some((b) => b.tier !== "U")) continue; // merged columns are not slide-out modules
      if (!best || s.kg > best.kg) best = { s, kg: s.kg };
    }
    const lim = L.upperMax,
      flr = 120;
    if (!best) {
      mk({
        id: "shop-layout.upper-service",
        name: "Heaviest upper-tier slide-out module",
        value: 0,
        limit: lim,
        unit: "kg",
        better: "less",
        says: "No module sits on the upper tier alone, so there is no upper slide-out to weigh.",
        how: "Largest module mass among single-tier modules in upper bays.",
        sums: [["Upper modules", "none"]],
        source: "01-layout-and-reach §6.1; brief NEED-029",
      });
    } else {
      const { s, kg } = best,
        ok = kg <= lim;
      mk({
        id: "shop-layout.upper-service",
        name: "Heaviest upper-tier slide-out module",
        value: kg,
        limit: lim,
        unit: "kg",
        better: "less",
        says: ok
          ? `The heaviest module on the upper tier is ${s.name} at ${f2(kg)} kg: within the ${lim} kg target with ${f2(lim / kg)}× room.`
          : `The heaviest module on the upper tier is ${s.name} at ${f2(kg)} kg: ${f2(lim / kg)}× the ${lim} kg target${kg > flr ? `, over the ${flr} kg limit too` : `, inside the ${flr} kg limit`}.`,
        how: "Largest module mass among modules whose bays are all on the upper tier.",
        sums: [
          ["Heaviest upper module", `${s.name}: ${f2(kg)} kg`],
          ["Limit", `${lim} kg target, ${flr} kg limit`],
          ["Margin", `${lim} / ${f2(kg)} = ${f2(lim / kg)}×`],
        ],
        source: "01-layout-and-reach §6.1; brief NEED-029",
        limits: "Module mass only; pulling a module out into the corridor and working at height are not modelled.",
      });
    }
  }

  // 16. sheet-column (advice)
  {
    const router = shapes.find((s) => s.id === "router") ?? shapes.find((s) => /router/i.test(s.name));
    const lim = L.sheetLen;
    if (!router || router.bays.length === 0) {
      mk({
        id: "shop-layout.sheet-column",
        name: "Clear height at the router column",
        value: 0,
        limit: lim,
        unit: "m",
        better: "more",
        advice: true,
        says: "No router module is placed, so the clear height for an upright sheet could not be checked.",
        how: "Clear height of the router's column against the upright sheet length.",
        source: "01-layout-and-reach §6.2; brief NEED-003",
      });
    } else {
      const bs = router.bays.map((id) => g.bays.find((b) => b.id === id)).filter((b): b is Bay => !!b);
      const merged = bs.some((b) => b.tier === "L") && bs.some((b) => b.tier === "U");
      const clear = merged ? L.tierUpZ1 - L.tierLowZ0 : Math.min(...bs.map((b) => b.z1 - b.z0));
      mk({
        id: "shop-layout.sheet-column",
        name: "Clear height at the router column",
        value: clear,
        limit: lim,
        unit: "m",
        better: "more",
        advice: true,
        says:
          clear >= lim
            ? `The router column has ${f2(clear)} m clear height: an upright ${f2(lim)} m sheet fits.`
            : `The router column has ${f2(clear)} m clear height under the top beam; an upright ${f2(lim)} m sheet needs ${f2(lim - clear)} m more, and the other edge needs ${f2(L.sheetWid)} m across a ${f2(L.bayW)} m column. Reserve a multi-bay feed path and recheck the grid.`,
        how: "Clear height of the router's column: tier ceiling minus tier floor for a merged column, else the bay's clear height; compared with the upright sheet length.",
        sums: [
          ["Router column", router.bays.join(" + ")],
          ["Clear height", `${f2(clear)} m`],
          ["Upright sheet", `${f2(lim)} m`],
          ["Shortfall", `${f2(Math.max(0, lim - clear))} m`],
        ],
        source: "01-layout-and-reach §6.2; brief NEED-003 (2440 × 1220 sheet)",
        limits: "Advice only: it does not waive NEED-003. A feed path, tilting and beam removal are not proved here.",
      });
    }
  }

  // 17. corridor-gauge (advice)
  {
    const value = L.corridorW,
      lim = L.productW;
    mk({
      id: "shop-layout.corridor-gauge",
      name: "Rigid product past the rack ends",
      value,
      limit: lim,
      unit: "m",
      better: "more",
      advice: true,
      says:
        value >= lim
          ? `The corridor between the racks is ${f2(value)} m wide: the ${f2(lim)} m target product can pass the rack ends.`
          : `The corridor between the racks is ${f2(value)} m wide, less than the ${f2(lim)} m target product width: a rigid product cannot pass the rack ends. Send anything wider than the ${f2(value)} m corridor out flat-packed on trays.`,
      how: "Corridor width between the rack faces against the target product width.",
      sums: [
        ["Corridor", `${f2(value)} m`],
        ["Product width", `${f2(lim)} m`],
        ["Gap", `${f3(value - lim)} m`],
      ],
      source: "01-layout-and-reach §6.1; brief NEED-022",
      limits: "Advice only: it does not waive NEED-022. Whether a finished product is a flat-packed kit is for the brief to settle.",
    });
  }

  return out;
}

/** The bay rows, module rows and transfer rows behind the tables and the files. */
function tablesOf(c: Core): LayoutTables {
  const { L, g, j, ans, shapes } = c;
  const gaps = new Map(c.fits.map((f) => [f.shape.id, f.gap]));
  const cornerMin = new Map<number, number>();
  for (const p of c.pts)
    if (p.role === "corner") {
      const r = c.res.get(p.i) as ReachPoint;
      cornerMin.set(p.bay, Math.min(cornerMin.get(p.bay) ?? Infinity, r.margin));
    }
  const bays: LayoutBayRow[] = g.bays.map((b) => {
    const s = c.moduleOfBay.get(b.index);
    const hp = c.pts.find((p) => p.bay === b.index && p.role !== "corner");
    const good = c.pts
      .filter((p) => p.bay === b.index && p.role !== "corner")
      .every((p) => {
        const r = c.res.get(p.i) as ReachPoint;
        return r.reachable && r.margin >= 0.2 - 1e-12;
      });
    const anyPoint = c.pts.some((p) => p.bay === b.index && p.role !== "corner");
    const rm = cornerMin.get(b.index) ?? NaN;
    let state: LayoutBayRow["state"] = s ? "ok" : "empty";
    if (s) {
      if ((gaps.get(s.id) ?? 0) < L.bayClear - 1e-12) state = "bad";
      else if (!anyPoint || !good) state = "bad";
      else if (rm < 0.2 - 1e-12) state = "warn";
    }
    return { id: b.id, side: b.side, tier: b.tier, k: b.k, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1, moduleId: s ? s.id : null, moduleKg: s ? s.kg : null, pickX: hp ? hp.x : null, pickY: hp ? hp.y : null, pickZ: hp ? hp.z : null, state, reachMargin: rm };
  });
  const modules: LayoutModuleRow[] = shapes.map((s) => {
    const bs = s.bays.map((id) => g.bays.find((b) => b.id === id)).filter((b): b is Bay => !!b);
    const tiers = new Set(bs.map((b) => b.tier));
    return { id: s.id, name: s.name, bays: [...s.bays], w: s.w, d: s.d, h: s.h, kg: s.kg, pieces: [...s.pieces], tier: tiers.size > 1 ? "both" : tiers.has("U") ? "U" : "L", merged: tiers.size > 1 };
  });
  const obsName = (o: number) => (o >= 0 ? (j.obstacles[o]?.name ?? "obstacle " + o) : o <= -10 ? "bay " + (g.bays[-10 - o]?.id ?? "?") + " side wall" : "missing path");
  const transfers: LayoutTransferRow[] = ans.transfers.map((t) => {
    const m = j.transfers[t.index],
      bf = g.bays[m.from],
      bt = g.bays[m.to];
    const p = c.pts.find((q) => q.bay === m.from && (q.role === "pick" || q.role === "handoff")),
      q = c.pts.find((x) => x.bay === m.to && (x.role === "place" || x.role === "handoff"));
    const zf = p ? p.z : bf.z0 + L.pickRise,
      zt = q ? q.z : bt.z0 + L.pickRise;
    const pair = t.blocked ? `${t.part === "load" ? (j.loads[m.load]?.name ?? "load") : PART_WORD[t.part]} / ${obsName(t.obstacle)}` : "";
    return { from: bf.id, to: bt.id, dx: Math.abs(bt.cx - bf.cx), dz: Math.abs(clamp(zt, L.liftZ0, L.liftZ1) - clamp(zf, L.liftZ0, L.liftZ1)), yaw: bf.side === bt.side ? 0 : 180, time: t.time, travel: Math.max(t.tx, t.tz, t.tr), toolChange: m.toolChange === true, clear: t.clear, blocked: t.blocked, pair };
  });
  return { bays, modules, transfers };
}

function diagramOf(c: Core, tables: LayoutTables): LayoutDiagram {
  const L = c.L,
    g = c.g,
    rows: LayoutDiagram["rows"] = ["AL", "AU", "BL", "BU"];
  const cells = tables.bays.map((b) => {
    const row = (b.side + b.tier) as LayoutDiagram["rows"][number];
    return { bay: b.id, row, k: b.k, module: b.moduleId, state: b.state, reachMargin: b.reachMargin };
  });
  const bands: LayoutBand[] = [{ name: "corridor", kind: "corridor", y0: -L.corridorW / 2, y1: L.corridorW / 2, z0: 0, z1: L.innerH }];
  for (const side of ["A", "B"] as const) {
    const sign = side === "A" ? 1 : -1,
      y0 = sign > 0 ? L.corridorW / 2 : -(L.corridorW / 2 + L.rackD),
      y1 = sign > 0 ? L.corridorW / 2 + L.rackD : -L.corridorW / 2;
    bands.push({ name: "side " + side + " lower tier", kind: "rack", y0, y1, z0: L.tierLowZ0, z1: L.tierLowZ1 });
    bands.push({ name: "side " + side + " upper tier", kind: "rack", y0, y1, z0: L.tierUpZ0, z1: L.tierUpZ1 });
    bands.push({ name: "bottom shelf " + side, kind: "beam", y0, y1, z0: 0, z1: L.tierLowZ0 });
    bands.push({ name: "shelf beam " + side, kind: "beam", y0, y1, z0: L.tierLowZ1, z1: L.tierUpZ0 });
    bands.push({ name: "top beam " + side, kind: "beam", y0, y1, z0: L.tierUpZ1, z1: L.innerH });
  }
  void g;
  return { rows, cols: Array.from({ length: g.n }, (_, k) => k), cells, bands, box: { innerW: L.innerW, innerH: L.innerH, innerL: L.innerL, corridorW: L.corridorW, rackD: L.rackD, tierLowZ0: L.tierLowZ0, tierLowZ1: L.tierLowZ1, tierUpZ0: L.tierUpZ0, tierUpZ1: L.tierUpZ1 } };
}

/** Two plots: reach margin by bay position, and transfer time against rail distance. */
function plotsOf(c: Core): Plot[] {
  const { L, g } = c;
  const rowsOfBays = ["AL", "AU", "BL", "BU"];
  const at = (vals: number[]): [number, number][] => vals.map((v, k) => [k, nx(v)] as [number, number]);
  const worst = (k: number, pick: (p: Pt) => boolean) => {
    let m = Infinity;
    for (const p of c.pts) if (g.bays[p.bay].k === k && pick(p)) m = Math.min(m, (c.res.get(p.i) as ReachPoint).margin);
    return m;
  };
  const line = (row: string, corner: boolean) =>
    at(
      Array.from({ length: g.n }, (_, k) => {
        const wanted = corner ? (p: Pt) => p.role === "corner" && rowsOfBays[Math.floor(p.bay / g.n)].split("")[1] === row[1] : (p: Pt) => p.role !== "corner" && rowsOfBays[Math.floor(p.bay / g.n)].split("")[1] === row[1];
        return worst(k, wanted);
      }),
    );
  const reachPlot: Plot = {
    name: "Reach margin by bay position",
    x: "Bay position k",
    y: "Reach margin, m",
    lines: [
      { name: "hand-off, lower tier", at: line("AL", false) },
      { name: "hand-off, upper tier", at: line("AU", false) },
      { name: "worst corner, lower tier", at: line("AL", true) },
      { name: "worst corner, upper tier", at: line("AU", true) },
    ],
    marks: [
      { y: 0.2, says: "target 0.20 m" },
      { y: 0.05, says: "floor 0.05 m" },
    ],
  };
  const hand = L.tPick + L.tStow + L.tDeploy + L.tPlace,
    tool = L.tTool;
  const zLow = clamp(L.tierLowZ0 + L.pickRise, L.liftZ0, L.liftZ1),
    zUp = clamp(L.tierUpZ0 + L.pickRise, L.liftZ0, L.liftZ1);
  const tz = trap(Math.abs(zUp - zLow), L.liftV, L.liftA),
    tr = trap(L.yawMax, L.yawV, L.yawA);
  const dxs = Array.from({ length: 13 }, (_, i) => i * 0.75);
  const curve = (fn: (dx: number) => number): [number, number][] => dxs.map((d) => [d, nx(fn(d))]);
  const tx = (d: number) => trap(d, L.railV, L.railA);
  const timePlot: Plot = {
    name: "Transfer time against rail distance",
    x: "Rail distance, m",
    y: "Transfer time, s",
    lines: [
      { name: "same side, same tier", at: curve((d) => hand + tx(d)) },
      { name: "other side, same tier", at: curve((d) => hand + Math.max(tx(d), tr)) },
      { name: "same side, other tier", at: curve((d) => hand + Math.max(tx(d), tz)) },
      { name: "other side and tier", at: curve((d) => hand + Math.max(tx(d), tz, tr)) },
      { name: "same tier, with tool change", at: curve((d) => hand + tx(d) + tool) },
      { name: "other side and tier, with tool change", at: curve((d) => hand + Math.max(tx(d), tz, tr) + tool) },
    ],
    marks: [
      { y: REF_CYCLE, says: "target 20 s" },
      { y: REF_FLOOR, says: "floor 30 s" },
    ],
  };
  return [reachPlot, timePlot];
}

/** Applies a dotted module change (id.field) or layout knob names to a copy of the plan. */
function withChange(plan: ShopPlan, change: Change): ShopPlan {
  let next = plan;
  const pads = new Map<string, Record<string, unknown>>();
  for (const [k, v] of Object.entries(change)) {
    const dot = k.indexOf(".");
    if (dot > 0) {
      const id = k.slice(0, dot),
        field = k.slice(dot + 1);
      const m = next.modules.find((x) => x.id === id);
      if (!m) throw new Error("unknown module " + id);
      pads.set(id, { ...(pads.get(id) ?? {}), [field]: v });
    } else next = setKnobs(next, { [k]: v });
  }
  if (pads.size) next = { ...next, modules: next.modules.map((m) => (pads.has(m.id) ? { ...m, ...pads.get(m.id) } : m)) };
  return next;
}

type Cand = { says: string; change: Change };

/** Candidate changes for a failing finding, from design 01 §7 and the hand sums of §6. */
function candidates(c: Core, f: Finding): Cand[] {
  const L = c.L,
    g = c.g,
    id = f.id.replace("shop-layout.", ""),
    out: Cand[] = [];
  const up = (x: number) => Math.ceil(x * 100 - 1e-6) / 100; // round up to 0.01
  const round2 = (x: number) => Math.round(x * 100) / 100;
  if (id === "bay-fit") {
    const worst = c.fits.reduce<Fit | null>((a, b) => (!a || b.gap < a.gap ? b : a), null);
    if (!worst) return out;
    const need = L.bayClear - worst.gap,
      s = worst.shape;
    if (worst.dim === "height" && s.id === "router") out.push({ says: `Make the router ${Math.round(need * 1000)} mm shorter so it clears the top beam.`, change: { routerH: round2(worst.clear - L.bayClear) } });
    else if (worst.dim === "height" && worst.merged) out.push({ says: `Raise the top beam or lower the bottom shelf by ${Math.round(need * 1000)} mm so ${s.name} fits.`, change: { tierUpZ1: Math.min(L.innerH - 0.03, round2(L.tierUpZ1 + need)) } });
    else if (worst.dim === "height" && worst.upper) out.push({ says: `Raise the upper tier ceiling by ${Math.round(need * 1000)} mm so ${s.name} fits.`, change: { tierUpZ1: Math.min(L.innerH - 0.03, round2(L.tierUpZ1 + need)) } });
    else if (worst.dim === "height") out.push({ says: `Raise the lower tier ceiling by ${Math.round(need * 1000)} mm so ${s.name} fits.`, change: { tierLowZ1: round2(L.tierLowZ1 + need) } });
    else if (worst.dim === "width") out.push({ says: `Widen the bay to ${f2(up(s.w + 2 * L.bayClear))} m so ${s.name} fits.`, change: { bayW: up(s.w + 2 * L.bayClear) } });
    else out.push({ says: `Deepen the rack to ${round2(s.d + L.bayClear)} m so ${s.name} fits.`, change: { rackD: round2(s.d + L.bayClear) } });
    return out;
  }
  if (id === "reach-corner") {
    const w = c.pts.filter((p) => p.role === "corner").reduce((a, p) => (!a || (c.res.get(p.i) as ReachPoint).margin < (c.res.get(a.i) as ReachPoint).margin ? p : a));
    const d = (c.res.get(w.i) as ReachPoint).dist;
    const reach = up(d + 0.2);
    if (reach <= 1.8) out.push({ says: `Fit a ${f2(reach)} m arm: the worst corner then clears the 0.20 m target.`, change: { armReach: reach } });
    out.push({ says: "Lengthen the Z stroke to 1.7 m: shoulder 0.45 m to 2.15 m clears the tier-end corners.", change: { liftZ0: 0.45, liftZ1: 2.15 } });
    return out;
  }
  if (id === "coverage") {
    const hs = c.pts
      .filter((p) => p.role !== "corner")
      .map((p) => ({ p, r: c.res.get(p.i) as ReachPoint }))
      .filter((x) => !(x.r.reachable && x.r.margin >= 0.2 - 1e-12));
    if (!hs.length) return out;
    const d = hs.reduce((a, b) => (b.r.dist > a.r.dist ? b : a)).r.dist;
    const reach = up(d + 0.2);
    if (reach <= 1.8) out.push({ says: `Fit a ${f2(reach)} m arm so every hand-off point keeps 0.20 m of reach margin.`, change: { armReach: reach } });
    return out;
  }
  if (id === "dead-zone") {
    if (L.armMinReach > 0.15) out.push({ says: `Reduce the arm's inner dead zone to 0.15 m.`, change: { armMinReach: 0.15 } });
    return out;
  }
  if (id === "collision") {
    const worst = c.ans.transfers.reduce((a, b) => (b.clear < a.clear ? b : a));
    if (worst.verified && worst.clear < L.collisionClear) {
      const need = L.collisionClear - worst.clear;
      const np = up(L.pickRise + need);
      out.push({ says: `Lift the pick and place points to ${f2(np)} m above the bay floor: the swept tray then keeps ${f3(L.collisionClear)} m.`, change: { pickRise: np } });
    }
    return out;
  }
  if (id === "payload-arm") {
    const need = L.trayMaxKg + L.gripperKg;
    const pick = [20, 25, 35].filter((v) => v >= need - 1e-9);
    if (pick[0] === 20) out.push({ says: "Use the 20 kg arm; 25 kg if you want NEED-006's target too.", change: { armPayload: 20 } });
    if (pick.includes(25)) out.push({ says: "Use the 25 kg arm: it also meets NEED-006's 25 kg target.", change: { armPayload: 25 } });
    if (pick[0] === 35) out.push({ says: "Use the 35 kg arm.", change: { armPayload: 35 } });
    return out;
  }
  if (id === "payload-sheet") {
    const mass = L.sheetLen * L.sheetWid * L.sheetThk * L.sheetDensity;
    const need = Math.max(40, Math.ceil(Math.ceil(mass) / 5) * 5);
    const v = L.sheetLoaderKg >= mass ? need : 50 >= mass ? 50 : Math.min(80, need);
    out.push({ says: `Fit the vacuum sheet loader on the gantry, rated ${v} kg net; no arm in the 20–35 kg range lifts a ${Math.round(mass)} kg sheet.`, change: { sheetLoaderKg: v } });
    return out;
  }
  if (id === "tool-change") {
    const room = REF_CYCLE - c.ans.reference.time;
    const t = Math.floor(room * 10 + 1e-9) / 10;
    if (t >= 1) out.push({ says: `Make the tool change take ${f1(t)} s or less for this ${L.refDx} m move; even ${f1(t)} s fails at 9 m.`, change: { tTool: t } });
    return out;
  }
  if (id === "walkway") {
    const need = L.walkwayMin / 1000;
    if (L.corridorW < need) out.push({ says: `Widen the corridor to ${f2(need)} m so the walkway reaches ${L.walkwayMin} mm.`, change: { corridorW: round2(need) } });
    return out;
  }
  if (id === "rail-span") {
    out.push({ says: "Keep 1.0 m end zones: that gives the 13 positions the rail covers.", change: { endZone: 1.0 } });
    const lo = g.start + L.toolInset,
      hi = g.start + g.n * L.bayW - L.toolInset;
    if (lo >= 0 && hi <= L.innerL) out.push({ says: `Move the rail ends out to ${f3(lo)} m and ${f3(hi)} m so it covers all ${g.n} positions.`, change: { railX0: round2(lo), railX1: round2(hi) } });
    return out;
  }
  if (id === "bay-count") {
    out.push({ says: "Keep 1.0 m end zones so the rows hold 13 positions.", change: { endZone: 1.0 } });
    const need = Math.ceil(48 / 4);
    const bw = Math.floor(((L.innerL - 2 * L.endZone) / need) * 100) / 100;
    if (bw >= 0.6) out.push({ says: `Use ${f2(bw)} m bays so each row holds ${need} positions and the box holds 48 bays.`, change: { bayW: bw } });
    return out;
  }
  if (id === "upper-service") {
    let worst: { s: ModuleShape; kg: number } | null = null;
    for (const s of c.shapes) {
      const bs = s.bays.map((b) => g.bays.find((x) => x.id === b)).filter((b): b is Bay => !!b);
      if (!bs.length || bs.some((b) => b.tier !== "U")) continue;
      if (!worst || s.kg > worst.kg) worst = { s, kg: s.kg };
    }
    if (worst) {
      const s = worst.s;
      const lower = g.bays.find((b) => b.tier === "L" && c.moduleOfBay.get(b.index) && (c.moduleOfBay.get(b.index) as ModuleShape).bays.length === 1 && (c.moduleOfBay.get(b.index) as ModuleShape).kg <= L.upperMax && b.x1 - b.x0 >= s.w - 1e-9);
      const home = g.bays.find((b) => b.id === s.bays[0]);
      if (lower && home) {
        const occ = c.moduleOfBay.get(lower.index) as ModuleShape;
        out.push({ says: `Move ${s.name} to the lower bay ${lower.id} and put ${occ.name} upstairs in ${home.id}; both then sit under their limits.`, change: { [s.id + ".bay"]: lower.id, [occ.id + ".bay"]: home.id } });
      }
    }
    return out;
  }
  return out;
}

function attachFixes(plan: ShopPlan, e: Engine, c: Core): void {
  for (const f of c.findings) {
    if (f.ok || f.advice) continue;
    const fixes: NonNullable<Finding["fixes"]> = [];
    for (const cand of candidates(c, f)) {
      try {
        const next = raw(withChange(plan, cand.change), e);
        const got = find(next.findings, f.id.replace("shop-layout.", ""));
        if (got && got.ok) fixes.push({ says: cand.says, change: cand.change, margin: got.margin });
      } catch {
        /* a change that breaks the layout is not a fix */
      }
    }
    fixes.sort((a, b) => b.margin - a.margin);
    if (fixes.length) f.fixes = fixes;
  }
}

/** Remembers the engine answer for each distinct job, so retesting a knob the reach job does not use costs nothing. */
function memoEngine(e: Engine): Engine {
  const seen = new Map<string, ReachAnswer>();
  return {
    shopReach: (j: ReachJob): ReachAnswer => {
      const key = JSON.stringify(j);
      const hit = seen.get(key);
      if (hit) return hit;
      const a = e.shopReach(j);
      seen.set(key, a);
      return a;
    },
  } as unknown as Engine;
}

/** Run the layout and reach study for a shop plan. Pure: the same plan and engine give the same result. */
export function layout(shop: ShopPlan, e: Engine): LayoutResult {
  if (!shop || typeof shop !== "object" || !Array.isArray(shop.modules)) throw new Error("The layout study needs a shop plan with a module list.");
  if (shop.modules.length === 0) throw new Error("The shop has no modules, so there is nothing to lay out.");
  if (!e || typeof e.shopReach !== "function") throw new Error("The layout study needs the engine loaded to run the reach check.");
  const ee = memoEngine(e);
  const c = raw(shop, ee);
  attachFixes(shop, ee, c);
  const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
  c.findings.sort((a, b) => rank(a) - rank(b) || a.margin - b.margin || ORDER.indexOf(a.id.replace("shop-layout.", "")) - ORDER.indexOf(b.id.replace("shop-layout.", "")));
  const tables = tablesOf(c);
  return { findings: c.findings, plots: plotsOf(c), diagram: diagramOf(c, tables), answer: c.ans, tables };
}

/** Just the findings, in the same order as layout(plan, e).findings. */
export function layoutFindings(shop: ShopPlan, e: Engine): Finding[] {
  return layout(shop, e).findings;
}
