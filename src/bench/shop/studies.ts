// Shop studies: the registry the studio and the page read, one list for a ShopPlan rather than a Built machine.
import { shopPower, type PowerResult } from "../lab/shop/power";
import { shopAir, type AirResult } from "../lab/shop/air";
import { layout, type LayoutResult } from "../lab/shop/layout";
import { shopSafety, type SafetyResult } from "../lab/shop/safety";
import { shopCost, setCostKnobs, type CostResult, type Maturity } from "../lab/shop/cost";
import { runShop, type RunOverrides, type RunResult } from "../lab/shop/run";
import type { Engine } from "../sim/engine";
import { isShop, type ShopPlan } from "./plan";

export type ShopStudy = { id: string; group: "power" | "space" | "risk" | "making" | "cost" | "heat"; name: string; says: string; takes: number; advice?: boolean };

/** Every study a shop plan can be put through: power, then layout and reach. */
export function shopStudies(plan: ShopPlan): ShopStudy[] {
  if (!isShop(plan)) return [];
  return [
    { id: "shop-cost", group: "cost", name: "Shop cost", says: "Adds up what the shop costs to build and run, and says how sure it is.", takes: 0.05 },
    { id: "shop-layout", group: "space", name: "Layout and reach", says: "Checks every bay is reachable, clear and fits its module.", takes: 0.5 },
    { id: "shop-power", group: "power", name: "Power distribution", says: "Checks the site supply, the load schedule and every circuit.", takes: 0.05 },
    { id: "shop-air", group: "heat", name: "Air and heat", says: "Checks cooling, heating, make-up air, capture, pressure cascade, dust path and stratification in both seasons.", takes: 0.3 },
    { id: "shop-safety", group: "risk", name: "Safety case", says: "Checks stopping times, E-stops, interlocks, fire chain, hazard log and evidence; missing evidence fails by name.", takes: 0.01 },
    { id: "shop-run", group: "making", name: "Production run", says: "Runs the shop for a shift and checks it finishes unattended", takes: 0.01 },
  ];
}

export type ShopRunResult = RunResult & {
  data: {
    timeline: RunResult["timeline"];
    stations: RunResult["stations"];
    moves: RunResult["moves"];
    jobs: RunResult["jobs"];
    trays: RunResult["trays"];
    queue: RunResult["queue"];
    changeovers: RunResult["changeovers"];
    mixes: RunResult["mixes"];
    automatic: RunResult["automatic"];
    plot: RunResult["plot"];
    traysPeak: number;
  };
};

export type ShopStudyResult =
  | (PowerResult & { data: { schedule: PowerResult["schedule"]; singleLine: PowerResult["singleLine"] } })
  | (LayoutResult & { data: { diagram: LayoutResult["diagram"]; tables: LayoutResult["tables"]; answer: LayoutResult["answer"] } })
  | (SafetyResult & { data: { hazardLog: SafetyResult["hazardLog"]; functions: SafetyResult["functions"]; stopBudget: SafetyResult["stopBudget"]; fireChain: SafetyResult["fireChain"]; forbidden: SafetyResult["forbidden"]; checklist: SafetyResult["checklist"] } })
  | ShopRunResult
  | (AirResult & { data: { plots: AirResult["plots"]; files: AirResult["files"] } })
  | (CostResult & { data: { lines: CostResult["lines"]; groups: CostResult["groups"]; drivers: CostResult["drivers"]; totals: CostResult["totals"]; operating: CostResult["operating"]; ceiling: CostResult["ceiling"]; files: CostResult["files"] } });

export type ShopStudyArgs = { serviceAmps?: number; modules?: ShopPlan["modules"]; transfers?: unknown[]; run?: RunOverrides; maturity?: Maturity; buildCeilingUsd?: number | null; season?: "winter" | "summer"; grid?: [number, number, number] } & Partial<RunOverrides>;

/** Run one shop study. Power is plain arithmetic; layout and reach need the engine loaded (e.shopReach). */
export function shopStudy(plan: ShopPlan, e: unknown, id: "shop-power", args?: ShopStudyArgs): PowerResult & { data: { schedule: PowerResult["schedule"]; singleLine: PowerResult["singleLine"] } };
export function shopStudy(plan: ShopPlan, e: unknown, id: "shop-layout", args?: ShopStudyArgs): LayoutResult & { data: { diagram: LayoutResult["diagram"]; tables: LayoutResult["tables"]; answer: LayoutResult["answer"] } };
export function shopStudy(
  plan: ShopPlan,
  e: unknown,
  id: "shop-safety",
  args?: ShopStudyArgs,
): SafetyResult & { data: { hazardLog: SafetyResult["hazardLog"]; functions: SafetyResult["functions"]; stopBudget: SafetyResult["stopBudget"]; fireChain: SafetyResult["fireChain"]; forbidden: SafetyResult["forbidden"]; checklist: SafetyResult["checklist"] } };
export function shopStudy(plan: ShopPlan, e: unknown, id: "shop-run", args?: ShopStudyArgs): ShopRunResult;
export function shopStudy(plan: ShopPlan, e: unknown, id: "shop-air", args?: ShopStudyArgs): AirResult & { data: { plots: AirResult["plots"]; files: AirResult["files"] } };
export function shopStudy(
  plan: ShopPlan,
  e: unknown,
  id: "shop-cost",
  args?: ShopStudyArgs,
): CostResult & { data: { lines: CostResult["lines"]; groups: CostResult["groups"]; drivers: CostResult["drivers"]; totals: CostResult["totals"]; operating: CostResult["operating"]; ceiling: CostResult["ceiling"]; files: CostResult["files"] } };
export function shopStudy(plan: ShopPlan, e: unknown, id: string, args?: ShopStudyArgs): ShopStudyResult;
export function shopStudy(plan: ShopPlan, e: unknown, id: string, args?: ShopStudyArgs): ShopStudyResult {
  if (id === "shop-cost") {
    let p = plan;
    const changes: Record<string, number | string | null> = {};
    if (args && args.maturity !== undefined) changes.maturity = args.maturity;
    if (args && args.buildCeilingUsd !== undefined) changes.buildCeilingUsd = args.buildCeilingUsd;
    if (Object.keys(changes).length) p = setCostKnobs(plan, changes);
    const r = shopCost(p);
    return { ...r, data: { lines: r.lines, groups: r.groups, drivers: r.drivers, totals: r.totals, operating: r.operating, ceiling: r.ceiling, files: r.files } };
  }
  if (id === "shop-run") {
    const r = runShop(plan, (args?.run ?? args ?? {}) as RunOverrides);
    return {
      ...r,
      data: {
        timeline: r.timeline,
        stations: r.stations,
        moves: r.moves,
        jobs: r.jobs,
        trays: r.trays,
        queue: r.queue,
        changeovers: r.changeovers,
        mixes: r.mixes,
        automatic: r.automatic,
        plot: r.plot,
        traysPeak: r.traysPeak,
      },
    };
  }
  if (id === "shop-layout") {
    let p = plan;
    if (args && args.modules !== undefined) p = { ...p, modules: args.modules };
    if (args && args.transfers !== undefined) p = { ...p, transfers: args.transfers };
    const r = layout(p, e as Engine);
    return { ...r, data: { diagram: r.diagram, tables: r.tables, answer: r.answer } };
  }
  if (id === "shop-air") {
    const r = shopAir(plan, e as Engine, { ...(args?.season ? { season: args.season } : {}), ...(args?.grid ? { grid: args.grid } : {}) });
    return { ...r, data: { plots: r.plots, files: r.files } };
  }
  if (id === "shop-safety") {
    const r = shopSafety(plan);
    return { ...r, data: { hazardLog: r.hazardLog, functions: r.functions, stopBudget: r.stopBudget, fireChain: r.fireChain, forbidden: r.forbidden, checklist: r.checklist } };
  }
  if (id !== "shop-power") throw new Error('Unknown shop study "' + id + '"');
  let p = plan;
  if (args && args.serviceAmps !== undefined) {
    p = { ...plan, utilities: { ...plan.utilities, service_amps: args.serviceAmps } };
  }
  const r = shopPower(p);
  return { ...r, data: { schedule: r.schedule, singleLine: r.singleLine } };
}
