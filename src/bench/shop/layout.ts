// The container chopshop's layout: the box, two racks, a grid of bays, the gantry, the arm and the trays.
// Rules and numbers: hardware/container-chopshop/A/design/01-layout-and-reach.md. This file only reads the plan and
// builds the reach job; the sums run in the Rust kernel (engine/src/reach.rs).
import type { ReachJob } from "../sim/engine";
import type { PowerModule, ShopPlan } from "./plan";

/** Where the gripper meets a tray or part. A corner is one of the four back corners of a bay. */
export type Role = "pick" | "place" | "tool" | "handoff" | "corner";
/** One hand-off point declared by a module, in box coordinates, metres. */
export type HandOff = { bay: string; x: number; y: number; z: number; role: Exclude<Role, "corner"> };

/** Every setting of the layout study. All are metres, seconds, degrees or kilograms. */
export const DEFAULTS = {
  innerL: 11.9,
  innerW: 2.2,
  innerH: 2.55,
  doorW: 2.34,
  doorH: 2.58,
  doorClear: 0.05,
  corridorW: 0.9,
  rackD: 0.65,
  endZone: 1.0,
  bayW: 0.75,
  tierLowZ0: 0.1,
  tierLowZ1: 1.15,
  tierUpZ0: 1.2,
  tierUpZ1: 2.5,
  shelfStep: 0.05,
  bayClear: 0.02,
  railX0: 0.95,
  railX1: 10.95,
  railV: 1.5,
  railA: 2.0,
  liftZ0: 0.6,
  liftZ1: 2.0,
  liftV: 0.5,
  liftA: 1.0,
  yawMax: 180,
  yawV: 120,
  yawA: 240,
  armReach: 1.3,
  armMinReach: 0.25,
  armUpper: 0.65,
  armLower: 0.65,
  armPayload: 12,
  gripperKg: 2.5,
  sheetLoaderKg: 50,
  sheetHeadKg: 5.0,
  sheetLen: 2.44,
  sheetWid: 1.22,
  sheetThk: 0.018,
  sheetDensity: 680,
  trayW: 0.6,
  trayD: 0.45,
  loadH: 0.35,
  trayMaxKg: 12,
  trayTareKg: 1.5,
  trayGap: 0.02,
  pickRise: 0.2,
  traysPerBay: 1,
  tPick: 4,
  tStow: 2,
  tDeploy: 2,
  tPlace: 4,
  tTool: 8,
  refDx: 6.0,
  toolInset: 0.05,
  collisionClear: 0.03,
  walkwayMin: 600,
  productW: 2.2,
  productH: 2.4,
  productL: 3.0,
  pieceMax: 250,
  upperMax: 80,
  routerH: 2.4,
  routerW: 0.7,
  routerD: 0.5,
} as const;
export type Knob = keyof typeof DEFAULTS;
export type Layout = { -readonly [K in Knob]: number };

/** What each knob means, its unit, and the range the page offers. A plan may hold values outside it; the checks still run. */
export const KNOBS: Record<Knob, { says: string; unit: string; min: number; max: number; step: number }> = {
  innerL: { says: "Inside length of the container", unit: "m", min: 11.8, max: 12.0, step: 0.01 },
  innerW: { says: "Inside width of the container", unit: "m", min: 2.1, max: 2.3, step: 0.01 },
  innerH: { says: "Inside height of the container", unit: "m", min: 2.45, max: 2.65, step: 0.01 },
  doorW: { says: "Door opening width", unit: "m", min: 2.34, max: 2.34, step: 0.01 },
  doorH: { says: "Door opening height", unit: "m", min: 2.58, max: 2.58, step: 0.01 },
  doorClear: { says: "Clearance allowed each side through the door", unit: "m", min: 0.02, max: 0.1, step: 0.01 },
  corridorW: { says: "Corridor width between the racks", unit: "m", min: 0.75, max: 1.0, step: 0.01 },
  rackD: { says: "Depth of each rack", unit: "m", min: 0.6, max: 0.72, step: 0.01 },
  endZone: { says: "End zone at each end of the racks", unit: "m", min: 0.5, max: 1.2, step: 0.05 },
  bayW: { says: "Width of one bay", unit: "m", min: 0.6, max: 0.9, step: 0.01 },
  tierLowZ0: { says: "Lower tier floor height", unit: "m", min: 0.05, max: 0.2, step: 0.05 },
  tierLowZ1: { says: "Lower tier ceiling height", unit: "m", min: 0.6, max: 1.25, step: 0.05 },
  tierUpZ0: { says: "Upper tier floor height", unit: "m", min: 1.0, max: 1.4, step: 0.05 },
  tierUpZ1: { says: "Upper tier ceiling height", unit: "m", min: 2.0, max: 2.52, step: 0.05 },
  shelfStep: { says: "Thickness of the shelf beams", unit: "m", min: 0.05, max: 0.05, step: 0.01 },
  bayClear: { says: "Clearance required inside a bay", unit: "m", min: 0.01, max: 0.05, step: 0.01 },
  railX0: { says: "Rail start along the container", unit: "m", min: 0.0, max: 11.0, step: 0.05 },
  railX1: { says: "Rail end along the container", unit: "m", min: 0.0, max: 11.9, step: 0.05 },
  railV: { says: "Rail top speed", unit: "m/s", min: 1.0, max: 2.0, step: 0.05 },
  railA: { says: "Rail acceleration", unit: "m/s2", min: 0.5, max: 4.0, step: 0.1 },
  liftZ0: { says: "Lowest shoulder height", unit: "m", min: 0.3, max: 1.0, step: 0.05 },
  liftZ1: { says: "Highest shoulder height", unit: "m", min: 1.6, max: 2.3, step: 0.05 },
  liftV: { says: "Lift top speed", unit: "m/s", min: 0.3, max: 1.0, step: 0.05 },
  liftA: { says: "Lift acceleration", unit: "m/s2", min: 0.5, max: 2.0, step: 0.1 },
  yawMax: { says: "Base turn either way", unit: "deg", min: 180, max: 180, step: 10 },
  yawV: { says: "Base turn top speed", unit: "deg/s", min: 60, max: 180, step: 5 },
  yawA: { says: "Base turn acceleration", unit: "deg/s2", min: 120, max: 480, step: 10 },
  armReach: { says: "Arm reach from the shoulder to the tool point", unit: "m", min: 1.0, max: 1.8, step: 0.01 },
  armMinReach: { says: "Inside the inner dead zone the arm cannot work", unit: "m", min: 0.15, max: 0.4, step: 0.01 },
  armUpper: { says: "Upper arm link length", unit: "m", min: 0.3, max: 1.0, step: 0.01 },
  armLower: { says: "Forearm link length", unit: "m", min: 0.3, max: 1.0, step: 0.01 },
  armPayload: { says: "Arm rated payload", unit: "kg", min: 10, max: 35, step: 1 },
  gripperKg: { says: "Gripper mass", unit: "kg", min: 1.5, max: 4.0, step: 0.1 },
  sheetLoaderKg: { says: "Vacuum sheet loader net lift (0 = none)", unit: "kg", min: 0, max: 80, step: 1 },
  sheetHeadKg: { says: "Vacuum head mass", unit: "kg", min: 3, max: 8, step: 0.1 },
  sheetLen: { says: "Sheet length", unit: "m", min: 2.44, max: 2.5, step: 0.01 },
  sheetWid: { says: "Sheet width", unit: "m", min: 1.22, max: 1.25, step: 0.01 },
  sheetThk: { says: "Sheet thickness", unit: "m", min: 0.018, max: 0.018, step: 0.001 },
  sheetDensity: { says: "Sheet density", unit: "kg/m3", min: 680, max: 680, step: 10 },
  trayW: { says: "Tray width", unit: "m", min: 0.4, max: 0.7, step: 0.01 },
  trayD: { says: "Tray depth", unit: "m", min: 0.3, max: 0.5, step: 0.01 },
  loadH: { says: "Loaded tray height", unit: "m", min: 0.2, max: 0.5, step: 0.01 },
  trayMaxKg: { says: "Heaviest loaded tray", unit: "kg", min: 5, max: 20, step: 0.5 },
  trayTareKg: { says: "Empty tray mass", unit: "kg", min: 0.5, max: 3, step: 0.1 },
  trayGap: { says: "Tray face set back from the rack face", unit: "m", min: 0, max: 0.05, step: 0.01 },
  pickRise: { says: "Tray pick point above the bay floor", unit: "m", min: 0.1, max: 0.4, step: 0.01 },
  traysPerBay: { says: "Tray positions per bay", unit: "trays", min: 1, max: 8, step: 1 },
  tPick: { says: "Time to pick a tray", unit: "s", min: 1, max: 10, step: 0.5 },
  tStow: { says: "Time to stow the tool", unit: "s", min: 1, max: 10, step: 0.5 },
  tDeploy: { says: "Time to deploy the tool", unit: "s", min: 1, max: 10, step: 0.5 },
  tPlace: { says: "Time to place a tray", unit: "s", min: 1, max: 10, step: 0.5 },
  tTool: { says: "Time for a tool change", unit: "s", min: 1, max: 10, step: 0.1 },
  refDx: { says: "Rail distance of the reference move", unit: "m", min: 3, max: 9, step: 0.5 },
  toolInset: { says: "Tool centre kept this far from bay walls", unit: "m", min: 0.03, max: 0.1, step: 0.01 },
  collisionClear: { says: "Handling clearance a moving load must keep", unit: "m", min: 0.02, max: 0.05, step: 0.005 },
  walkwayMin: { says: "Walkway width asked for", unit: "mm", min: 600, max: 600, step: 50 },
  productW: { says: "Finished product width through the door", unit: "m", min: 2.2, max: 2.2, step: 0.1 },
  productH: { says: "Finished product height through the door", unit: "m", min: 2.4, max: 2.4, step: 0.1 },
  productL: { says: "Finished product length", unit: "m", min: 3.0, max: 3.0, step: 0.1 },
  pieceMax: { says: "Heaviest single piece one person may lift", unit: "kg", min: 250, max: 250, step: 10 },
  upperMax: { says: "Heaviest slide-out module allowed upstairs", unit: "kg", min: 80, max: 80, step: 5 },
  routerH: { says: "Router envelope height", unit: "m", min: 2.2, max: 2.45, step: 0.01 },
  routerW: { says: "Router envelope width", unit: "m", min: 0.6, max: 0.74, step: 0.01 },
  routerD: { says: "Router envelope depth", unit: "m", min: 0.4, max: 0.64, step: 0.01 },
};

/** The layout knobs of a plan, defaults filled in. Throws on a knob that isn't a number. */
export function readLayout(plan: ShopPlan): Layout {
  const raw = (plan.layout ?? {}) as Record<string, unknown>,
    L = { ...DEFAULTS } as Record<Knob, number>;
  for (const k of Object.keys(DEFAULTS) as Knob[]) {
    const v = raw[k];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${k} must be a number.`);
    L[k] = v;
  }
  return L as Layout;
}

/** Checks the layout can be worked out at all. Throws a plain sentence when it cannot. */
export function assertLayout(L: Layout): void {
  if (!(L.armReach > 0)) throw new Error("armReach must be more than 0.");
  if (!(L.armUpper > 0) || !(L.armLower > 0)) throw new Error("armUpper and armLower must be more than 0.");
  if (L.railX1 < L.railX0) throw new Error("railX1 must not be less than railX0.");
  if (L.liftZ1 < L.liftZ0) throw new Error("liftZ1 must not be less than liftZ0.");
  if (!(L.bayW > 0)) throw new Error("bayW must be more than 0.");
  if (!(L.innerL > 0)) throw new Error("innerL must be more than 0.");
  if (!(L.corridorW > 0) || !(L.rackD > 0)) throw new Error("corridorW and rackD must be more than 0.");
  if (!(L.trayW > 0) || !(L.trayD > 0) || !(L.loadH > 0)) throw new Error("the tray needs a length, width and height.");
  if (L.collisionClear < 0) throw new Error("collisionClear must not be negative.");
  const n = Math.floor((L.innerL - 2 * L.endZone) / L.bayW + 1e-9);
  if (n < 1) throw new Error("endZone leaves no room for any bay.");
}

/** A copy of the plan with layout knobs changed. Throws on an unknown knob or a value that isn't a number. */
export function setKnobs(plan: ShopPlan, changes: Record<string, number | string>): ShopPlan {
  const layout: Record<string, unknown> = { ...(plan.layout ?? {}) };
  for (const [k, v] of Object.entries(changes)) {
    if (!Object.hasOwn(DEFAULTS, k)) throw new Error(`There is no layout knob called ${k}.`);
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${k} must be a number.`);
    layout[k] = v;
  }
  const next = { ...plan, layout };
  assertLayout(readLayout(next));
  return next;
}

export type Bay = {
  id: string;
  index: number;
  side: "A" | "B";
  tier: "L" | "U";
  k: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number /** Bay centre x. */;
  cx: number /** True when a module spans both tiers of this column. */;
  merged: boolean;
};
export type Grid = { frontage: number; n: number; spare: number; start: number; bays: Bay[] };

/** The bay grid: rows AL, AU, BL, BU, columns 0 to n-1. */
export function grid(plan: ShopPlan): Grid {
  const L = readLayout(plan);
  assertLayout(L);
  const frontage = L.innerL - 2 * L.endZone;
  const n = Math.floor(frontage / L.bayW + 1e-9);
  const spare = frontage - n * L.bayW,
    start = L.endZone + spare / 2;
  const mergedAt = new Set<string>();
  for (const s of shapesOf(plan, L)) {
    const byCol = new Map<string, Set<string>>();
    for (const bid of s.bays) {
      const m = /^([AB])([LU])(\d+)$/.exec(bid);
      if (!m) continue;
      const col = m[1] + String(Number(m[3]));
      const set = byCol.get(col) ?? new Set<string>();
      set.add(m[2]);
      byCol.set(col, set);
    }
    for (const [col, tiers] of byCol) if (tiers.has("L") && tiers.has("U")) mergedAt.add(col);
  }
  const face = L.corridorW / 2,
    bays: Bay[] = [];
  const rows: [Bay["side"], Bay["tier"]][] = [
    ["A", "L"],
    ["A", "U"],
    ["B", "L"],
    ["B", "U"],
  ];
  for (const [side, tier] of rows) {
    for (let k = 0; k < n; k++) {
      const x0 = start + k * L.bayW,
        x1 = x0 + L.bayW;
      const y0 = side === "A" ? face : -(face + L.rackD),
        y1 = side === "A" ? face + L.rackD : -face;
      const z0 = tier === "L" ? L.tierLowZ0 : L.tierUpZ0,
        z1 = tier === "L" ? L.tierLowZ1 : L.tierUpZ1;
      bays.push({ id: `${side}${tier}${String(k).padStart(2, "0")}`, index: bays.length, side, tier, k, x0, x1, y0, y1, z0, z1, cx: (x0 + x1) / 2, merged: mergedAt.has(side + k) });
    }
  }
  return { frontage, n, spare, start, bays };
}

export type ModuleShape = { id: string; name: string; bays: string[]; w: number; d: number; h: number; kg: number; pieces: number[] /** Set when the module itself lists its hand-off points; otherwise the tray-centre default is used. */; points?: HandOff[] };

const num = (v: unknown, says: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${says} must be a number.`);
  return v;
};

/** Every module's envelope, mass and hand-off points, as the layout study reads them. The router takes its size from the router knobs. */
export function shapesOf(plan: ShopPlan, L: Layout = readLayout(plan)): ModuleShape[] {
  const out: ModuleShape[] = [];
  for (const m of plan.modules as PowerModule[]) {
    if (!m || typeof m !== "object") continue;
    const id = String(m.id),
      name = String(m.name ?? id);
    const bays = typeof m.bay === "string" ? [m.bay] : Array.isArray(m.bay) ? m.bay.map(String) : [];
    const router = id === "router";
    const w = router ? L.routerW : num(m.w, `${id}: w`),
      d = router ? L.routerD : num(m.d, `${id}: d`),
      h = router ? L.routerH : num(m.h, `${id}: h`);
    const kg = num(m.kg, `${id}: kg`);
    const pieces = Array.isArray(m.pieces) ? m.pieces.map((v) => num(v, `${id}: piece`)) : [kg];
    const points = Array.isArray(m.points) ? (m.points as HandOff[]).map((p) => ({ ...p, role: p.role ?? "handoff" })) : undefined;
    out.push({ id, name, bays, w, d, h, kg, pieces, points });
  }
  return out;
}

export type Ob = { name: string; lo: [number, number, number]; hi: [number, number, number] };

/** The solids a moving tray or arm could hit: box walls, floor, ceiling, shelves and beams, and any module with no declared hand-off point. */
export function obstacles(plan: ShopPlan): Ob[] {
  const L = readLayout(plan);
  assertLayout(L);
  const g = grid(plan);
  const { innerL: xl, innerW: w, innerH: h, corridorW: c, rackD: r, endZone: e } = L,
    out: Ob[] = [];
  const xa = Math.min(e, g.start),
    xb = Math.max(xl - e, g.bays[g.bays.length - 1].x1);
  out.push({ name: "container floor", lo: [0, -w / 2, -0.05], hi: [xl, w / 2, 0] });
  out.push({ name: "container ceiling", lo: [0, -w / 2, h], hi: [xl, w / 2, h + 0.05] });
  out.push({ name: "end wall at the door", lo: [-0.05, -w / 2, 0], hi: [0, w / 2, h] });
  out.push({ name: "far end wall", lo: [xl, -w / 2, 0], hi: [xl + 0.05, w / 2, h] });
  out.push({ name: "box wall A", lo: [0, w / 2, 0], hi: [xl, w / 2 + 0.05, h] });
  out.push({ name: "box wall B", lo: [0, -w / 2 - 0.05, 0], hi: [xl, -w / 2, h] });
  for (const side of ["A", "B"] as const) {
    const y0 = side === "A" ? c / 2 : -(c / 2 + r),
      y1 = side === "A" ? c / 2 + r : -c / 2;
    out.push({ name: `bottom shelf ${side}`, lo: [xa, y0, 0], hi: [xb, y1, L.tierLowZ0] });
    if (L.tierUpZ1 < h) out.push({ name: `top beam ${side}`, lo: [xa, y0, L.tierUpZ1], hi: [xb, y1, h] });
    for (let k = 0; k < g.n; k++) {
      const bid = `${side}L${String(k).padStart(2, "0")}`,
        bay = g.bays.find((b) => b.id === bid);
      if (!bay || bay.merged || L.tierUpZ0 <= L.tierLowZ1) continue;
      out.push({ name: `shelf beam ${side}${String(k).padStart(2, "0")}`, lo: [bay.x0, y0, L.tierLowZ1], hi: [bay.x1, y1, L.tierUpZ0] });
    }
  }
  // A module with a hand-off point (declared, or the tray-centre default) is open at its bay mouth: the tray can be lifted out.
  // A module that explicitly lists no hand-off point is one solid envelope, so it blocks anything that reaches into its bay.
  for (const s of shapesOf(plan, L)) {
    if (s.bays.length === 0 || s.points === undefined || s.points.length > 0) continue;
    const bs = s.bays.map((id) => g.bays.find((b) => b.id === id));
    if (bs.some((b) => !b)) throw new Error(`module ${s.id}: no bay ${s.bays.find((id) => !g.bays.some((b) => b.id === id))}`);
    const bx = bs as Bay[],
      b0 = bx[0],
      side = b0.side === "A" ? 1 : -1;
    const cx = bx.length > 1 ? (Math.min(...bx.map((b) => b.x0)) + Math.max(...bx.map((b) => b.x1))) / 2 : b0.cx;
    const z0 = Math.min(...bx.map((b) => b.z0)),
      z1 = Math.max(...bx.map((b) => b.z1));
    const yc = side * (c / 2 + r / 2);
    if (b0.x0 > cx - s.w / 2 + 1e-9 || b0.x1 < cx + s.w / 2 - 1e-9) {
      /* wider than its bay: the bay-fit check reports it */
    }
    const ay0 = side > 0 ? Math.max(c / 2, yc - s.d / 2) : Math.min(-c / 2, yc + s.d / 2),
      ay1 = side > 0 ? Math.max(c / 2, yc + s.d / 2) : Math.min(-c / 2, yc - s.d / 2);
    out.push({ name: s.name, lo: [cx - s.w / 2, Math.min(ay0, ay1), z0], hi: [cx + s.w / 2, Math.max(ay0, ay1), Math.min(z1, z0 + s.h)] });
  }
  return out;
}

/** A transfer between bays, by bay id or by the bay's index in the grid. The load is an index into the job's load list (0: the tray). */
export type Transfer = { from: string | number; to: string | number; load?: number; toolChange?: boolean };
/** Where the tray sits by default: its centre, set back from the rack face, pickRise above the bay floor. */
export const trayPoint = (L: Layout, b: Bay): { x: number; y: number; z: number } => ({ x: b.cx, y: (b.side === "A" ? 1 : -1) * (L.corridorW / 2 + L.trayD / 2 + L.trayGap), z: b.z0 + L.pickRise });

/** Transfers of the plan, or the reference move AL02 to BU10 and its tool-change twin. */
export function planTransfers(plan: ShopPlan): Transfer[] {
  const raw = (plan as { transfers?: unknown }).transfers;
  if (Array.isArray(raw) && raw.length) return raw.map((t) => ({ ...(t as Transfer) }));
  return [
    { from: "AL02", to: "BU10" },
    { from: "AL02", to: "BU10", toolChange: true },
  ];
}

/** The reach job for one layout: bays, corners, hand-off points, loads, obstacles and transfers. */
export function job(plan: ShopPlan, transfers?: Transfer[]): ReachJob {
  const L = readLayout(plan);
  assertLayout(L);
  const g = grid(plan);
  const at = new Map(g.bays.map((b) => [b.id, b.index]));
  const points: ReachJob["points"] = [];
  for (const b of g.bays) {
    const yb = (b.side === "A" ? 1 : -1) * (L.corridorW / 2 + L.rackD - L.toolInset);
    for (const x of [b.x0 + L.toolInset, b.x1 - L.toolInset]) for (const z of [b.z0 + L.toolInset, b.z1 - L.toolInset]) points.push({ bay: b.index, x, y: yb, z, role: "corner" });
  }
  const shapes = shapesOf(plan, L);
  for (const s of shapes) for (const id of s.bays) if (!at.has(id)) throw new Error(`module ${s.id}: no bay ${id}`);
  for (const s of shapes) {
    if (s.points !== undefined) {
      for (const p of s.points) {
        const i = at.get(p.bay);
        if (i === undefined) throw new Error(`module ${s.id}: no bay ${p.bay}`);
        points.push({ bay: i, x: p.x, y: p.y, z: p.z, role: p.role });
      }
    } else {
      for (const id of s.bays) {
        const b = g.bays[at.get(id) as number],
          p = trayPoint(L, b);
        points.push({ bay: b.index, x: p.x, y: p.y, z: p.z, role: "handoff" });
      }
    }
  }
  const list = transfers ?? planTransfers(plan);
  const tr = list.map((m, i) => {
    const one = (v: string | number): number => {
      if (typeof v === "number") return v;
      const k = at.get(v);
      if (k === undefined) throw new Error(`transfer ${i}: no bay ${v}`);
      return k;
    };
    return { from: one(m.from), to: one(m.to), load: m.load ?? 0, toolChange: !!m.toolChange };
  });
  const cl = (z: number) => Math.min(L.liftZ1, Math.max(L.liftZ0, z));
  return {
    gantry: { railX0: L.railX0, railX1: L.railX1, railV: L.railV, railA: L.railA, liftZ0: L.liftZ0, liftZ1: L.liftZ1, liftV: L.liftV, liftA: L.liftA, yawMax: L.yawMax, yawV: L.yawV, yawA: L.yawA },
    arm: { reach: L.armReach, minReach: L.armMinReach, upper: L.armUpper, lower: L.armLower },
    box: { x0: 0, x1: L.innerL, y0: -L.innerW / 2, y1: L.innerW / 2, z0: 0, z1: L.innerH },
    clearance: L.collisionClear,
    toolInset: L.toolInset,
    times: { pick: L.tPick, stow: L.tStow, deploy: L.tDeploy, place: L.tPlace, tool: L.tTool },
    reference: { dx: L.refDx, dz: Math.abs(cl(L.tierUpZ0 + L.pickRise) - cl(L.tierLowZ0 + L.pickRise)), yaw: L.yawMax },
    step: 0.02,
    cycleMax: 20,
    bays: g.bays.map((b) => ({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1, side: b.side === "A" ? 1 : -1, tier: b.tier === "L" ? 0 : 1, merged: b.merged })),
    obstacles: obstacles(plan),
    points,
    loads: [{ name: "tray", w: L.trayW, d: L.trayD, h: L.loadH, kg: L.trayMaxKg }],
    transfers: tr,
  };
}
