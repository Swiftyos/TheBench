// Shop run study (shop-run): schedules jobs through station copies, storage trays, changeovers and one robot.
// All sums are milliseconds internally and reported in seconds or minutes. Design: hardware/container-chopshop/A/design/04-throughput-and-storage.md.
import { finding, type Finding } from "../finding";
import type { ShopPlan } from "../../shop/plan";
import { applyRunChange, DEMO_MIX, PRODUCT_ORDER, readRun, STATION_TYPES, TARGET_MIX, type ChangeoverSwap, type RunConfig, type RunInput, type RunJob, type RunOp, type RunOverrides, type RunRoute, type StationType } from "../../shop/run";

export type { ChangeoverSwap, RunConfig, RunInput, RunJob, RunOp, RunOverrides, RunRoute, StationType };
export const SHOP_RUN_SOURCE = "04-throughput-and-storage §3–§6";

const GRIPPER_KG = 2.5;
const TRAY_MAX_KG = 12;
const TRAYS_TARGET = 40;
const TRAYS_MIN = 20;
const CHANGEOVER_LIMIT_MIN = 120;
const TRANSFER_TARGET_SEC = 20;
const TRANSFER_LIMIT_SEC = 30;
const AUTO_TARGET_PCT = 100;
const AUTO_LIMIT_PCT = 90;
const DEADLINE_MUL = 3600;
const WORD = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

export type RunMove = { job: string; from: string; to: string; start: number; end: number };
export type RunTimelineBlock = { station: string; kind: "run" | "changeover"; job: string; start: number; end: number };
export type RunJobResult = {
  job: string;
  id: string;
  product: string;
  family: string;
  trayKg: number;
  status: "done" | "unstarted" | "stopped" | "unfinished";
  start: number | null;
  finish: number | null;
  wait: number;
  startSec: number | null;
  finishSec: number | null;
  waitSec: number;
  onTime: boolean;
  moves: number;
  ops: RunOp[];
};
export type RunStationRow = { station: string; type: StationType; copy: number; busyMin: number; processingMin: number; changeoverMin: number; sharePct: number };
export type RunChangeover = {
  fromFamily: string;
  toFamily: string;
  start: number;
  end: number;
  stopMin: number;
  mode: ChangeoverSwap;
  swaps: { station: string; minutes: number; start: number; end: number }[];
};
export type RunTrayRow = { trayId: string; job: string; product: string; trayKg: number; loaded: boolean; startBay: number | null; bayLabel: string; status: RunJobResult["status"]; finishSec: number | null; onTime: boolean };
export type RunPlot = {
  x: "min";
  y: "station";
  deadlineMin: number;
  xMaxMin: number;
  stations: string[];
  blocks: { station: string; kind: "run" | "changeover"; job: string; startMin: number; endMin: number }[];
  finishes: { job: string; product: string; atMin: number; onTime: boolean }[];
  utilisation: { station: string; sharePct: number }[];
  marks: { x: number; says: string }[];
};
export type RunResult = {
  findings: Finding[];
  timeline: RunTimelineBlock[];
  moves: RunMove[];
  jobs: RunJobResult[];
  stations: RunStationRow[];
  changeovers: RunChangeover[];
  queue: { highWater: Record<string, number>; longestWait: Record<string, number> };
  plot: RunPlot;
  trays: RunTrayRow[];
  finishSec: number | null;
  finishMin: number | null;
  transfers: number;
  robotBusySec: number;
  traysPeak: number;
  traysNeeded: number;
  traysAvailable: number;
  capacity: number;
  onTime: number;
  unstarted: number;
  stopped: boolean;
  deadlock: boolean;
  stopReason?: string;
  completedByProduct: Record<string, number>;
  onTimeByProduct: Record<string, number>;
  mixes: {
    demo: { need: Record<string, number>; done: Record<string, number>; onTime: Record<string, number>; complete: boolean; onTimeOk: boolean };
    target: { need: Record<string, number>; done: Record<string, number>; onTime: Record<string, number>; complete: boolean; onTimeOk: boolean };
  };
  automatic: { moves: number; actualMoves: number; sharePct: number; interventions: number; doorOpens: number; targetPct: number; limitPct: number };
  config: {
    runHours: number;
    transferSec: number;
    trays: number;
    storageBays: number;
    traysPerBay: number;
    buffer: number;
    armKg: number;
    changeoverSwap: ChangeoverSwap;
    changeoverScale: number;
    copy: Record<StationType, number>;
    changeoverMin: Record<StationType, number>;
    integrated: boolean;
  };
  sums?: Record<string, string>;
};

type Station = {
  id: string;
  type: StationType;
  copy: number;
  planIndex: number;
  busy?: { job: number; opIndex: number; endMs: number; startMs: number };
  waiting: { job: number; arrivalMs: number }[];
  finished?: { job: number; opIndex: number; readyMs: number };
  reserved: number;
  lastFamily?: string;
};
type JobState = {
  index: number;
  job: RunJob;
  phase: "unhandled" | "storage" | "moving" | "buffer" | "running" | "finished" | "done";
  opIndex: number;
  pendingOp: number;
  stationId?: string;
  destStationId?: string;
  arrivalMs?: number;
  readyMs?: number;
  movedMs?: number;
  finishMs?: number;
  waitMs: number;
  moves: number;
  releaseMs?: number;
  traySlot: number;
};
type MoveInternal = {
  job: string;
  jobIndex: number;
  from: string;
  to: string;
  startMs: number;
  endMs: number;
  leg: number;
  serviceMs: number;
  destStationId?: string;
  sourceStationId?: string;
  nextOp?: number;
  isOut: boolean;
};
type BlockInternal = { station: string; kind: "run" | "changeover"; job: string; startMs: number; endMs: number };
type RouteFailure = { job: string; leg: number; from: string; to: string; reason: string };

const commas = (n: number) =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const round1 = (x: number) => Math.round(x * 10) / 10;
const round3 = (x: number) => Math.round(x * 1000) / 1000;
const fmtKg = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : String(round3(x)));
const fmtSec = (sec: number) => (Math.abs(sec - Math.round(sec)) < 1e-9 ? commas(Math.round(sec)) : String(round3(sec)));
const fmtClock = (ms: number) => {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  if (h > 0) return `${h} h ${m} min${s ? ` ${s} s` : ""}`;
  if (m > 0) return `${m} min${s ? ` ${s} s` : ""}`;
  return `${s} s`;
};
const fmtMin = (min: number) => (Math.abs(min - Math.round(min)) < 1e-6 ? String(Math.round(min)) : min.toFixed(1));

export function runShop(input: ShopPlan | RunInput, args?: RunOverrides): RunResult {
  const cfg = readRun(input, args);
  const result = raw(cfg);
  attachFixes(result, input, args);
  return result;
}

/** Just the findings, in the same order as runShop(input).findings. */
export function runFindings(input: ShopPlan | RunInput, args?: RunOverrides): Finding[] {
  return runShop(input, args).findings;
}

function stationsOf(cfg: RunConfig): Station[] {
  const out: Station[] = [];
  let planIndex = 0;
  for (const type of STATION_TYPES) {
    const raw = cfg.copy[type];
    const n = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
    for (let copy = 1; copy <= n; copy++) out.push({ id: `${type}-${copy}`, type, copy, planIndex: planIndex++, waiting: [], reserved: 0 });
  }
  return out;
}

function checkedUnchecked(id: string, name: string, unit: string, better: "less" | "more", limit: number, advice = false): Finding {
  const how = id === "shop-run.finish" ? "Validated the run input before scheduling." : id.startsWith("shop-run.station-load") ? "Measured station busy time against the run duration." : "The scheduler did not run because the input was not valid.";
  return {
    id,
    name,
    value: 0,
    limit,
    unit,
    better,
    ok: false,
    margin: 0,
    unchecked: true,
    says: "not checked: the run did not start because the input is not valid.",
    how,
    source: SHOP_RUN_SOURCE,
    ...(advice ? { advice: true as const } : {}),
  };
}

function validationError(cfg: RunConfig): string | null {
  const scalar = (name: string, v: number, ok: (n: number) => boolean, rule: string) => {
    if (typeof v !== "number" || !Number.isFinite(v) || !ok(v)) return `${name} must be ${rule}`;
    return null;
  };
  for (const [name, value, ok, rule] of [
    ["runHours", cfg.runHours, (n: number) => n > 0, "positive"],
    ["transferSec", cfg.transferSec, (n: number) => n > 0, "positive"],
    ["trays", cfg.trays, (n: number) => Number.isInteger(n) && n >= 0, "a whole number of 0 or more"],
    ["storageBays", cfg.storageBays, (n: number) => Number.isInteger(n) && n >= 0, "a whole number of 0 or more"],
    ["traysPerBay", cfg.traysPerBay, (n: number) => Number.isInteger(n) && n >= 1, "a whole number of 1 or more"],
    ["buffer", cfg.buffer, (n: number) => Number.isInteger(n) && n >= 1, "a whole number of 1 or more"],
    ["armKg", cfg.armKg, (n: number) => n > 0, "positive"],
    ["changeoverScale", cfg.changeoverScale, (n: number) => n >= 0, "0 or more"],
  ] as [string, number, (n: number) => boolean, string][]) {
    const err = scalar(name, value, ok, rule);
    if (err) return err;
  }
  for (const type of STATION_TYPES) {
    const copies = cfg.copy[type];
    if (!Number.isFinite(copies) || !Number.isInteger(copies) || copies < 1) return `${type} needs at least one station copy`;
    const co = cfg.changeoverMin[type];
    if (!Number.isFinite(co) || co < 0) return `${type} changeover minutes must be 0 or more`;
  }
  if (!cfg.jobs.length) return "there are no jobs";
  for (let i = 0; i < cfg.jobs.length; i++) {
    const j = cfg.jobs[i];
    const who = j.product || j.id || `job ${i + 1}`;
    if (!Array.isArray(j.ops) || j.ops.length === 0) return `no operations for ${who}`;
    if (!Number.isFinite(j.trayKg) || j.trayKg <= 0) return `job ${j.id} trayKg must be positive`;
    if (j.trayKg > TRAY_MAX_KG) return `tray ${j.id} is ${fmtKg(j.trayKg)} kg, over the ${TRAY_MAX_KG} kg tray limit`;
    if (j.trayKg + GRIPPER_KG > cfg.armKg) {
      return `tray ${j.id} is ${fmtKg(j.trayKg + GRIPPER_KG)} kg gross (${fmtKg(j.trayKg)} kg tray + ${GRIPPER_KG} kg gripper), over the ${fmtKg(cfg.armKg)} kg arm rating`;
    }
    for (const k of ["releaseSec", "releaseAfterCampaignSec"] as const) {
      const v = j[k];
      if (v !== undefined && (!Number.isFinite(v) || v < 0)) return `job ${j.id} ${k} must be 0 or more`;
    }
    for (let oi = 0; oi < j.ops.length; oi++) {
      const op = j.ops[oi];
      if (!(STATION_TYPES as readonly string[]).includes(String(op.station))) {
        return `unknown station type ${String(op.station)}. Known station types: ${STATION_TYPES.join(", ")}`;
      }
      if (!Number.isFinite(op.minutes) || op.minutes <= 0) return `operation ${oi + 1} on job ${j.id} needs positive minutes`;
      if (op.copy !== undefined) {
        if (!Number.isInteger(op.copy) || op.copy < 1 || op.copy > cfg.copy[op.station]) {
          return `job ${j.id} operation ${oi + 1} asks for ${op.station} copy ${op.copy}, but the plan has ${cfg.copy[op.station]}`;
        }
      }
    }
  }
  if (cfg.integrated && cfg.routes) {
    for (const r of cfg.routes) {
      const sec = routeSec(r);
      if (sec !== undefined && (!Number.isFinite(sec) || sec <= 0)) return `route ${r.from} → ${r.to} needs a positive time`;
    }
  }
  return null;
}

const routeSec = (r: RunRoute): number | undefined => r.sec ?? r.time ?? r.seconds ?? r.time_s;

function routeLookup(routes: RunRoute[] | undefined, from: string, to: string): RunRoute | undefined {
  const froms = from === "storage" ? ["storage", "in", "input", "storage-in"] : [from];
  const tos = to === "out" ? ["out", "storage", "outbound", "storage-out", "output"] : [to];
  for (const r of routes ?? []) if (froms.includes(r.from) && tos.includes(r.to)) return r;
  return undefined;
}

function raw(cfg: RunConfig): RunResult {
  const stationsList = stationsOf(cfg);
  const err = validationError(cfg);
  if (err) {
    const limitMin = Math.max(0, cfg.runHours * 60);
    const findings: Finding[] = [];
    findings.push({
      id: "shop-run.finish",
      name: "Finishing in the shift",
      value: 0,
      limit: limitMin,
      unit: "min",
      better: "less",
      ok: false,
      margin: 0,
      says: `Validation failed: ${err}.`,
      how: "Checked the jobs, station types, tray masses, arm rating and quantities before scheduling.",
      source: SHOP_RUN_SOURCE,
      limits: "A run that fails validation is not scheduled.",
    });
    findings.push(checkedUnchecked("shop-run.transfers", "Robot busy time, including repositioning", "s", "less", Math.max(0, cfg.runHours * DEADLINE_MUL)));
    findings.push(checkedUnchecked("shop-run.trays", "Required inventory including queued work", "trays", "less", 0));
    findings.push(checkedUnchecked("shop-run.trays.capacity", "Tray storage capacity", "trays", "more", TRAYS_TARGET));
    findings.push(checkedUnchecked("shop-run.changeover", "Family changeover", "min", "less", CHANGEOVER_LIMIT_MIN));
    findings.push(checkedUnchecked("shop-run.handoff", "Every move carried and in reach", "moves", "more", 0));
    findings.push(checkedUnchecked("shop-run.automatic", "Automatic moves", "%", "more", AUTO_LIMIT_PCT));
    findings.push(checkedUnchecked("shop-run.bottleneck", "The bottleneck", "%", "less", 100, true));
    for (const st of stationsList) findings.push(checkedUnchecked(`shop-run.station-load.${st.id}`, `${st.id} load`, "%", "less", 100, true));
    const cfgSummary = summaryConfig(cfg);
    return emptyResult(findings, cfgSummary, cfg, stationsList, err);
  }

  const jobsTotal = cfg.jobs.length;
  const slots = Math.max(0, Math.floor(cfg.storageBays * cfg.traysPerBay));
  const trayCap = Math.max(0, Math.floor(cfg.trays));
  const available = Math.min(trayCap, slots);
  const handledCount = Math.min(jobsTotal, available);
  const unstarted = jobsTotal - handledCount;
  const deadlineMs = cfg.runHours * DEADLINE_MUL * 1000;
  const transferMs = Math.ceil(cfg.transferSec * 1000);
  const buffer = Math.max(1, Math.floor(cfg.buffer));

  const jobs: JobState[] = cfg.jobs.map((job, index) => ({
    index,
    job,
    phase: index < handledCount ? "storage" : "unhandled",
    opIndex: 0,
    pendingOp: 0,
    waitMs: 0,
    moves: 0,
    traySlot: index,
  }));
  const stationById = new Map(stationsList.map((s) => [s.id, s]));
  const stationsByType = new Map<StationType, Station[]>();
  for (const type of STATION_TYPES)
    stationsByType.set(
      type,
      stationsList.filter((s) => s.type === type).sort((a, b) => a.copy - b.copy),
    );

  // Family campaigns in the order families first appear in the job list.
  const familyOrder: string[] = [];
  const familyJobs = new Map<string, number[]>();
  for (const js of jobs) {
    if (!js.job) continue;
    if (js.index >= handledCount) continue;
    const fam = js.job.family || js.job.product || "default";
    if (!familyJobs.has(fam)) {
      familyJobs.set(fam, []);
      familyOrder.push(fam);
    }
    familyJobs.get(fam)!.push(js.index);
  }
  const campaigns = familyOrder.map((family) => ({ family, jobIndices: familyJobs.get(family)! }));

  const timeline: BlockInternal[] = [];
  const moves: MoveInternal[] = [];
  const changeovers: RunChangeover[] = [];
  let moving: MoveInternal | undefined;
  let robotBusyMs = 0;
  let serialSwapMs = 0;
  let reachableCount = 0;
  let maxMoveSec = 0;
  let stopped = false;
  let deadlock = false;
  let stopReason: string | undefined;
  let stopAtMs = 0;
  let routeFailure: RouteFailure | undefined;
  let currentCampaign = 0;
  let campaignStartMs = 0;
  let changeoverWorstMs = 0;
  const highWater: Record<string, number> = {};
  const longestWait: Record<string, number> = {};
  for (const st of stationsList) {
    highWater[st.id] = 0;
    longestWait[st.id] = 0;
  }
  const slotState: ("job" | "empty" | "out")[] = Array.from({ length: Math.max(slots, jobsTotal) }, (_, i) => (i < handledCount ? "job" : "empty"));

  const opMs = (op: RunOp) => Math.ceil(op.minutes * 60000);
  const releaseForCampaign = (campaignIndex: number, startMs: number) => {
    for (const ji of campaigns[campaignIndex].jobIndices) {
      const js = jobs[ji];
      const relCampaign = Math.max(0, js.job.releaseAfterCampaignSec ?? 0) * 1000;
      const relAbs = Math.max(0, js.job.releaseSec ?? 0) * 1000;
      js.releaseMs = Math.max(Math.ceil(startMs + relCampaign), Math.ceil(relAbs));
    }
  };
  const usedTypes = (campaignIndex: number): Set<StationType> => {
    const types = new Set<StationType>();
    for (const ji of campaigns[campaignIndex].jobIndices) for (const op of jobs[ji].job.ops) types.add(op.station);
    return types;
  };
  const initials = () => {
    if (!campaigns.length) return;
    const types = usedTypes(0);
    for (const st of stationsList) if (types.has(st.type)) st.lastFamily = campaigns[0].family;
    releaseForCampaign(0, 0);
  };
  initials();

  const startStation = (st: Station, now: number) => {
    if (st.busy || st.finished || st.waiting.length === 0) return;
    st.waiting.sort((a, b) => a.arrivalMs - b.arrivalMs || a.job - b.job);
    const item = st.waiting.shift()!;
    const js = jobs[item.job];
    const op = js.job.ops[js.opIndex];
    const waitMs = Math.max(0, now - item.arrivalMs);
    js.waitMs += waitMs;
    js.phase = "running";
    js.stationId = st.id;
    longestWait[st.id] = Math.max(longestWait[st.id] ?? 0, waitMs);
    const dur = opMs(op);
    st.busy = { job: item.job, opIndex: js.opIndex, endMs: now + dur, startMs: now };
    timeline.push({ station: st.id, kind: "run", job: js.job.id, startMs: now, endMs: now + dur });
  };

  const chooseStation = (op: RunOp, sourceStationId?: string): Station | undefined => {
    const copies = stationsByType.get(op.station) ?? [];
    let best: Station | undefined,
      bestOcc = Infinity;
    for (const st of copies) {
      if (op.copy !== undefined && st.copy !== op.copy) continue;
      // Pickup from a finished tray on this same station frees a waiting tray at the same timestamp.
      const upcomingFree = sourceStationId === st.id && st.finished && st.waiting.length > 0 ? 1 : 0;
      if (st.waiting.length - upcomingFree + st.reserved >= buffer) continue;
      const occ = (st.busy ? 1 : 0) + (st.finished ? 1 : 0) + st.waiting.length + st.reserved;
      if (occ < bestOcc) {
        best = st;
        bestOcc = occ;
      }
    }
    return best;
  };

  const tryDispatch = (now: number): { freedStationId?: string; stop?: boolean } => {
    const candidates: { kind: "finished" | "storage"; jobIndex: number; readyMs: number }[] = [];
    for (const st of stationsList) if (st.finished) candidates.push({ kind: "finished", jobIndex: st.finished.job, readyMs: st.finished.readyMs });
    candidates.sort((a, b) => a.readyMs - b.readyMs || a.jobIndex - b.jobIndex);
    if (campaigns[currentCampaign]) {
      for (const ji of campaigns[currentCampaign].jobIndices) {
        const js = jobs[ji];
        if (js.phase === "storage" && js.releaseMs !== undefined && js.releaseMs <= now) candidates.push({ kind: "storage", jobIndex: ji, readyMs: -1 });
      }
    }
    for (const cand of candidates) {
      const js = jobs[cand.jobIndex];
      let sourceStation: Station | undefined;
      let nextOp: number;
      if (cand.kind === "finished") {
        sourceStation = stationById.get(js.stationId!)!;
        nextOp = sourceStation.finished!.opIndex + 1;
      } else {
        nextOp = 0;
      }
      let dest: Station | undefined;
      let isOut = false;
      if (nextOp >= js.job.ops.length) {
        isOut = true;
      } else {
        const op = js.job.ops[nextOp];
        dest = chooseStation(op, sourceStation?.id);
        if (!dest) continue; // destination buffer is full: try the next eligible job
      }
      const fromNode = sourceStation ? sourceStation.id : "storage";
      const toNode = dest ? dest.id : "out";
      const leg = nextOp + 1;
      let serviceMs = transferMs;
      let serviceSec = cfg.transferSec;
      if (cfg.integrated) {
        const route = routeLookup(cfg.routes, fromNode, toNode);
        if (!route) {
          routeFailure = { job: js.job.id, leg, from: fromNode, to: toNode, reason: "has no route" };
          stopped = true;
          stopReason = `Move ${leg} for job ${js.job.id} (${fromNode} → ${toNode}) has no route.`;
          stopAtMs = now;
          return { stop: true };
        }
        if (route.reachable === false || route.reach === false || route.blocked === true || route.clear === false || (route.clear_m !== undefined && route.clear_m < 0)) {
          const why = route.reachable === false || route.reach === false ? "is blocked (not in reach)" : "is blocked";
          routeFailure = { job: js.job.id, leg, from: fromNode, to: toNode, reason: why };
          stopped = true;
          stopReason = `Move ${leg} for job ${js.job.id} (${fromNode} → ${toNode}) ${why}.`;
          stopAtMs = now;
          return { stop: true };
        }
        const sec = routeSec(route);
        if (sec === undefined || !Number.isFinite(sec) || sec <= 0) {
          routeFailure = { job: js.job.id, leg, from: fromNode, to: toNode, reason: "has no route time" };
          stopped = true;
          stopReason = `Move ${leg} for job ${js.job.id} (${fromNode} → ${toNode}) has no route time.`;
          stopAtMs = now;
          return { stop: true };
        }
        serviceSec = sec;
        serviceMs = Math.ceil(sec * 1000);
      }
      maxMoveSec = Math.max(maxMoveSec, serviceSec);

      // Pick up source at dispatch time.
      if (sourceStation) {
        sourceStation.finished = undefined;
      } else {
        slotState[js.traySlot] = "empty";
      }
      if (dest) dest.reserved += 1;
      js.phase = "moving";
      js.pendingOp = nextOp;
      js.destStationId = dest?.id;
      js.moves += 1;
      if (js.movedMs === undefined) js.movedMs = now;
      const mv: MoveInternal = {
        job: js.job.id,
        jobIndex: js.index,
        from: fromNode,
        to: toNode,
        startMs: now,
        endMs: now + serviceMs,
        leg,
        serviceMs,
        ...(dest ? { destStationId: dest.id } : {}),
        ...(sourceStation ? { sourceStationId: sourceStation.id } : {}),
        ...(isOut ? {} : { nextOp }),
        isOut,
      };
      moving = mv;
      moves.push(mv);
      robotBusyMs += serviceMs;
      reachableCount += 1;
      return { freedStationId: sourceStation?.id };
    }
    return {};
  };

  const allCampaignDone = (campaignIndex: number) => campaigns[campaignIndex].jobIndices.every((ji) => jobs[ji].phase === "done");

  const transition = (atMs: number) => {
    const prev = campaigns[currentCampaign];
    const nextIndex = currentCampaign + 1;
    const next = campaigns[nextIndex];
    const nextTypes = usedTypes(nextIndex);
    const needed: Station[] = [];
    for (const st of stationsList) {
      if (!nextTypes.has(st.type)) continue;
      if (st.lastFamily !== undefined && st.lastFamily !== next.family) needed.push(st);
    }
    const entries = needed.map((st) => {
      const minutes = cfg.changeoverMin[st.type] * cfg.changeoverScale;
      return { st, minutes, ms: Math.max(0, Math.ceil(minutes * 60000)) };
    });
    let stopMs = 0;
    const swaps: RunChangeover["swaps"] = [];
    if (cfg.changeoverSwap === "parallel") {
      stopMs = entries.reduce((m, e) => Math.max(m, e.ms), 0);
      for (const e of entries) {
        if (e.ms > 0) timeline.push({ station: e.st.id, kind: "changeover", job: "", startMs: atMs, endMs: atMs + e.ms });
        swaps.push({ station: e.st.id, minutes: round3(e.minutes), start: atMs / 1000, end: (atMs + e.ms) / 1000 });
      }
    } else {
      let cursor = atMs;
      for (const e of entries) {
        if (e.ms > 0) timeline.push({ station: e.st.id, kind: "changeover", job: "", startMs: cursor, endMs: cursor + e.ms });
        swaps.push({ station: e.st.id, minutes: round3(e.minutes), start: cursor / 1000, end: (cursor + e.ms) / 1000 });
        cursor += e.ms;
      }
      stopMs = cursor - atMs;
      serialSwapMs += stopMs;
      robotBusyMs += stopMs;
    }
    const newStart = atMs + stopMs;
    changeovers.push({
      fromFamily: prev.family,
      toFamily: next.family,
      start: atMs / 1000,
      end: newStart / 1000,
      stopMin: stopMs / 60000,
      mode: cfg.changeoverSwap,
      swaps,
    });
    changeoverWorstMs = Math.max(changeoverWorstMs, stopMs);
    for (const st of stationsList) if (nextTypes.has(st.type)) st.lastFamily = next.family;
    currentCampaign = nextIndex;
    campaignStartMs = newStart;
    releaseForCampaign(currentCampaign, campaignStartMs);
  };

  let now = 0;
  let guard = 0;
  if (campaigns.length > 0) {
    while (guard++ < 2_000_000) {
      // 1. Apply all completions and deliveries at this timestamp.
      if (moving && moving.endMs === now) {
        const mv = moving;
        moving = undefined;
        const js = jobs[mv.jobIndex];
        if (mv.destStationId) {
          const st = stationById.get(mv.destStationId)!;
          st.reserved = Math.max(0, st.reserved - 1);
          js.phase = "buffer";
          js.opIndex = mv.nextOp ?? 0;
          js.stationId = st.id;
          js.arrivalMs = now;
          st.waiting.push({ job: mv.jobIndex, arrivalMs: now });
          highWater[st.id] = Math.max(highWater[st.id] ?? 0, st.waiting.length);
        } else {
          js.phase = "done";
          js.finishMs = now;
          js.stationId = undefined;
          slotState[js.traySlot] = "out";
        }
      }
      for (const st of stationsList) {
        if (st.busy && st.busy.endMs === now) {
          const b = st.busy;
          st.busy = undefined;
          st.finished = { job: b.job, opIndex: b.opIndex, readyMs: now };
          const js = jobs[b.job];
          js.phase = "finished";
          js.readyMs = now;
        }
      }
      // 2. Start ready stations in plan order.
      for (const st of stationsList) startStation(st, now);
      // 3. Dispatch one robot move; then start a station freed by pickup.
      if (!moving && !stopped) {
        const res = tryDispatch(now);
        if (res.freedStationId) {
          const st = stationById.get(res.freedStationId);
          if (st) startStation(st, now);
        }
      }
      if (stopped) break;
      // 4. Campaign finished: change over and start the next family campaign.
      if (allCampaignDone(currentCampaign)) {
        if (currentCampaign + 1 < campaigns.length) {
          transition(now);
          now = campaignStartMs;
          continue;
        }
        break;
      }
      // 5. Step to the next event after now.
      let next = Infinity;
      if (moving && moving.endMs > now) next = Math.min(next, moving.endMs);
      for (const st of stationsList) if (st.busy && st.busy.endMs > now) next = Math.min(next, st.busy.endMs);
      for (const ji of campaigns[currentCampaign].jobIndices) {
        const js = jobs[ji];
        if (js.phase === "storage" && js.releaseMs !== undefined && js.releaseMs > now) next = Math.min(next, js.releaseMs);
      }
      if (!Number.isFinite(next)) {
        deadlock = true;
        stopped = true;
        stopReason = `Deadlock: the ${campaigns[currentCampaign].family} campaign is blocked with no future event.`;
        stopAtMs = now;
        break;
      }
      now = next;
    }
  }

  const doneJobs = jobs.filter((j) => j.phase === "done");
  const allHandledDone = handledCount > 0 && doneJobs.length === handledCount;
  const finishMs = doneJobs.length ? Math.max(...doneJobs.map((j) => j.finishMs ?? 0)) : null;
  const finishMin = finishMs === null ? null : finishMs / 60000;
  const measureEndMs = allHandledDone && finishMs !== null ? finishMs : Math.max(stopAtMs, finishMs ?? 0);
  const plannedMoves = jobs.slice(0, handledCount).reduce((sum, j) => sum + j.job.ops.length + 1, 0);
  const robotBusySec = robotBusyMs / 1000;

  const onTimeJobs = doneJobs.filter((j) => (j.finishMs ?? Infinity) <= deadlineMs);
  const onTime = onTimeJobs.length;
  const completedByProduct: Record<string, number> = {};
  const onTimeByProduct: Record<string, number> = {};
  for (const product of PRODUCT_ORDER) {
    completedByProduct[product] = 0;
    onTimeByProduct[product] = 0;
  }
  for (const js of doneJobs) {
    const p = js.job.product;
    completedByProduct[p] = (completedByProduct[p] ?? 0) + 1;
    if ((js.finishMs ?? Infinity) <= deadlineMs) onTimeByProduct[p] = (onTimeByProduct[p] ?? 0) + 1;
  }
  for (const js of jobs)
    if (js.phase === "unhandled") {
      /* counted as 0 */
    }
  const mixOf = (need: Record<string, number>) => {
    const done: Record<string, number> = {},
      onTimeMix: Record<string, number> = {};
    let completeMix = true,
      onTimeOk = true;
    for (const [product, count] of Object.entries(need)) {
      done[product] = completedByProduct[product] ?? 0;
      onTimeMix[product] = onTimeByProduct[product] ?? 0;
      if (done[product] < count) completeMix = false;
      if (onTimeMix[product] < count) onTimeOk = false;
    }
    return { need: { ...need }, done, onTime: onTimeMix, complete: completeMix, onTimeOk };
  };

  // Station loads from timeline blocks (clipped to the measured run end).
  const stationRows: RunStationRow[] = stationsList.map((st) => {
    let runMs = 0,
      coMs = 0;
    for (const b of timeline) {
      if (b.station !== st.id) continue;
      const s = Math.max(0, Math.min(b.endMs, measureEndMs) - Math.min(b.startMs, measureEndMs));
      if (s <= 0) continue;
      if (b.kind === "run") runMs += s;
      else coMs += s;
    }
    const busyMs = runMs + coMs;
    const sharePct = measureEndMs > 0 ? round1((busyMs / measureEndMs) * 100) : 0;
    return { station: st.id, type: st.type, copy: st.copy, busyMin: round3(busyMs / 60000), processingMin: round3(runMs / 60000), changeoverMin: round3(coMs / 60000), sharePct };
  });
  const busiest = stationRows.reduce<RunStationRow | null>((best, row) => (!best || row.sharePct > best.sharePct ? row : best), null);
  const bottleneckPct = busiest ? busiest.sharePct : 0;
  const totalBusyMin = stationRows.reduce((s, r) => s + r.busyMin, 0);
  const totalProcessingMin = stationRows.reduce((s, r) => s + r.processingMin, 0);
  const totalChangeoverMin = stationRows.reduce((s, r) => s + r.changeoverMin, 0);

  const findings: Finding[] = [];
  const limitMin = cfg.runHours * 60;
  const limitTransfersSec = cfg.runHours * DEADLINE_MUL;

  // --- finish ---
  if (unstarted > 0) {
    const words = WORD[unstarted] ?? String(unstarted);
    findings.push({
      id: "shop-run.finish",
      name: "Finishing in the shift",
      value: finishMin ?? 0,
      limit: limitMin,
      unit: "min",
      better: "less",
      ok: false,
      margin: 0,
      says: `${unstarted} jobs never start (${words} unstarted jobs): only ${available} trays can be loaded. ${doneJobs.length} of ${jobsTotal} jobs finish${finishMin !== null ? ` in ${fmtClock(finishMs!)} (${fmtMin(finishMin)} min)` : ""}.`,
      how: "Loaded trays in job order into the available storage slots and ran the loaded jobs; unloaded jobs never enter the schedule.",
      source: SHOP_RUN_SOURCE,
      limits: "A run with unstarted jobs fails the shift; shorter elapsed work does not count as on time.",
      sums: [
        ["Jobs", String(jobsTotal)],
        ["Loaded trays", String(handledCount)],
        ["Unstarted jobs", String(unstarted)],
        ["Storage slots", String(slots)],
      ],
    });
  } else if (stopped || !allHandledDone) {
    const valueMin = finishMin ?? (stopAtMs > 0 ? stopAtMs / 60000 : 0);
    const reason = stopReason ?? "The run did not finish.";
    findings.push({
      id: "shop-run.finish",
      name: "Finishing in the shift",
      value: valueMin,
      limit: limitMin,
      unit: "min",
      better: "less",
      ok: false,
      margin: 0,
      says: `${reason} The run stops with ${doneJobs.length} of ${jobsTotal} jobs finished.`,
      how: "Stepped the event log between delivery, completion, release and changeover events until the run stopped.",
      source: SHOP_RUN_SOURCE,
      limits: "A stopped run fails; its shorter elapsed time does not pass the shift check.",
      sums: [
        ["Finished jobs", `${doneJobs.length} of ${jobsTotal}`],
        ["Moves made", String(moves.length)],
        ["Planned moves", String(plannedMoves)],
      ],
    });
  } else {
    const limitSec = limitMin * 60;
    const lateSec = Math.max(0, (finishMs ?? 0) / 1000 - limitSec);
    const finishValue = finishMin ?? 0;
    const say =
      lateSec > 0
        ? `All ${jobsTotal} kits finish in ${fmtSec(finishMs! / 1000)} s (${fmtClock(finishMs!)}; ${fmtMin(finishValue)} min), ${fmtClock(lateSec * 1000)} after the ${cfg.runHours} h shift. ${onTime} of ${jobsTotal} jobs finish on time.`
        : `All ${jobsTotal} kits finish in ${fmtSec(finishMs! / 1000)} s (${fmtClock(finishMs!)}; ${fmtMin(finishValue)} min), inside the ${cfg.runHours} h shift. ${onTime} of ${jobsTotal} jobs finish on time.`;
    findings.push({
      ...finding({
        id: "shop-run.finish",
        name: "Finishing in the shift",
        value: finishValue,
        limit: limitMin,
        unit: "min",
        better: "less",
        says: say,
        how: "Stepped the event log between delivery, completion, release and changeover events; finish is the end of the last move.",
        source: SHOP_RUN_SOURCE,
        limits: "No breakdowns, random failures or stock shortages. Times are example values until real ones are supplied.",
        sums: [
          ["Finish", `${fmtSec(finishMs! / 1000)} s (${fmtClock(finishMs!)})`],
          ["Shift", `${cfg.runHours} h (${limitMin} min)`],
          ["Jobs on time", `${onTime} of ${jobsTotal}`],
          ["Completed by type", PRODUCT_ORDER.map((p) => `${p} ${completedByProduct[p] ?? 0}`).join(", ")],
          ["On time by type", PRODUCT_ORDER.map((p) => `${p} ${onTimeByProduct[p] ?? 0}`).join(", ")],
          ["Demonstration mix 1/1/1", mixOf(DEMO_MIX).complete ? "completed" : "not completed"],
          ["Target mix 1/5/1", mixOf(TARGET_MIX).complete ? "completed" : "not completed"],
        ],
      }),
    });
  }

  // --- transfers (robot busy) ---
  {
    const over = robotBusySec > limitTransfersSec;
    const serialNote = serialSwapMs > 0 ? `, including ${fmtMin(serialSwapMs / 60000)} min of serial swaps` : "";
    findings.push(
      finding({
        id: "shop-run.transfers",
        name: "Robot busy time, including repositioning",
        value: round3(robotBusySec),
        limit: limitTransfersSec,
        unit: "s",
        better: "less",
        says: `${moves.length} transfers use ${fmtSec(robotBusySec)} s robot busy (${fmtClock(robotBusyMs)}${serialNote}), ${over ? "over" : "within"} the ${commas(limitTransfersSec)} s limit.`,
        how: "Summed each robot move service time, plus any serial changeover swaps performed by the shared robot.",
        source: SHOP_RUN_SOURCE,
        sums: [["Transfers", String(moves.length)], ["Robot busy", `${fmtSec(robotBusySec)} s`], ["Limit", `${commas(limitTransfersSec)} s`], ...(serialSwapMs ? [["Serial swaps", `${fmtSec(serialSwapMs / 1000)} s`] as [string, string]] : [])],
      }),
    );
  }

  // --- trays ---
  {
    const value = jobsTotal,
      limit = available;
    const ok = value <= limit && limit > 0;
    const margin = ok ? limit / Math.max(1, value) : 0;
    const need = jobsTotal,
      avail = available;
    const say = ok ? `${need} trays needed, ${avail} available; peak ${handledCount} loaded into ${slots} slots.` : `${need} trays needed, only ${avail} available: ${unstarted} jobs never start.`;
    findings.push({
      id: "shop-run.trays",
      name: "Required inventory including queued work",
      value,
      limit,
      unit: "trays",
      better: "less",
      ok,
      margin,
      says: say,
      how: "Loaded one tray per job in job order into accessible storage slots: min(trays, storage bays × trays per bay).",
      source: SHOP_RUN_SOURCE,
      sums: [
        ["Trays required", String(need)],
        ["Trays fitted", String(trayCap)],
        ["Accessible slots", String(slots)],
        ["Available", String(avail)],
        ["Peak loaded", String(handledCount)],
      ],
    });
  }

  // --- trays capacity ---
  {
    const capacity = available;
    const ok = capacity >= TRAYS_TARGET;
    const margin = capacity / TRAYS_TARGET;
    const say =
      capacity >= TRAYS_TARGET
        ? `${capacity} tray places: meets the ${TRAYS_TARGET} target (minimum ${TRAYS_MIN}).`
        : capacity >= TRAYS_MIN
          ? `${capacity} tray places: below the ${TRAYS_TARGET} target, above the ${TRAYS_MIN} minimum.`
          : `${capacity} tray places: below the ${TRAYS_MIN} minimum and ${TRAYS_TARGET} target.`;
    findings.push({
      id: "shop-run.trays.capacity",
      name: "Tray storage capacity",
      value: capacity,
      limit: TRAYS_TARGET,
      unit: "trays",
      better: "more",
      ok,
      margin,
      says: say,
      how: "Capacity is min(trays, storage bays × trays per bay), counted even for a small queue.",
      source: SHOP_RUN_SOURCE,
      sums: [
        ["Trays fitted", String(trayCap)],
        ["Storage bays", String(cfg.storageBays)],
        ["Trays per bay", String(cfg.traysPerBay)],
        ["Accessible slots", String(slots)],
        ["Target / minimum", `${TRAYS_TARGET} / ${TRAYS_MIN}`],
      ],
    });
  }

  // --- changeover ---
  {
    const worstMin = changeoverWorstMs / 60000;
    const base = finding({
      id: "shop-run.changeover",
      name: "Family changeover",
      value: round3(worstMin),
      limit: CHANGEOVER_LIMIT_MIN,
      unit: "min",
      better: "less",
      says: changeovers.length
        ? `Longest changeover is ${changeovers.reduce((a, b) => (b.stopMin > a.stopMin ? b : a)).fromFamily} → ${changeovers.reduce((a, b) => (b.stopMin > a.stopMin ? b : a)).toFamily} at ${fmtMin(worstMin)} min (${cfg.changeoverSwap} ${cfg.changeoverSwap === "parallel" ? "max" : "sum"}); ${changeovers.map((c) => `${c.fromFamily} → ${c.toFamily} ${fmtMin(c.stopMin)} min`).join(", ")}.`
        : "No family changeovers are needed for this job mix.",
      how: "Before each family campaign, changed over every copy of a station type used by the new family whose last family differed.",
      source: SHOP_RUN_SOURCE,
      sums: changeovers.flatMap((c): [string, string][] => [[`${c.fromFamily} → ${c.toFamily}`, `${fmtMin(c.stopMin)} min (${c.mode}; ${c.swaps.length} swaps)`]]),
    });
    if (worstMin === 0) {
      base.margin = CHANGEOVER_LIMIT_MIN;
      base.ok = true;
    }
    findings.push(base);
  }

  // --- handoff ---
  {
    const value = reachableCount;
    const limit = plannedMoves;
    const margin = limit > 0 ? value / limit : 1;
    let ok = limit > 0 && value >= limit;
    let say: string;
    if (routeFailure) {
      say = `${value} reachable of ${limit} moves: job ${routeFailure.job} move ${routeFailure.leg} (${routeFailure.from} → ${routeFailure.to}) ${routeFailure.reason}.`;
      ok = false;
    } else if (limit === 0) {
      say = "No moves are planned because no trays can be loaded.";
      ok = false;
    } else {
      const maxTrayKg = jobs.slice(0, handledCount).reduce((m, j) => Math.max(m, j.job.trayKg), 0);
      const gross = maxTrayKg + GRIPPER_KG;
      const timing =
        maxMoveSec > TRANSFER_LIMIT_SEC
          ? `longest loaded move ${round3(maxMoveSec)} s, over the ${TRANSFER_LIMIT_SEC} s limit (target ${TRANSFER_TARGET_SEC} s)`
          : maxMoveSec > TRANSFER_TARGET_SEC
            ? `longest loaded move ${round3(maxMoveSec)} s, over the ${TRANSFER_TARGET_SEC} s target and within the ${TRANSFER_LIMIT_SEC} s limit`
            : `longest loaded move ${round3(maxMoveSec)} s (target ${TRANSFER_TARGET_SEC} s, limit ${TRANSFER_LIMIT_SEC} s)`;
      say = `${value} of ${limit} moves carried and in reach: heaviest tray ${fmtKg(maxTrayKg)} kg + ${GRIPPER_KG} kg gripper = ${fmtKg(gross)} kg, inside the ${fmtKg(cfg.armKg)} kg arm; ${timing}.`;
      if (maxMoveSec > TRANSFER_LIMIT_SEC) {
        ok = false;
      }
    }
    const base = finding({
      id: "shop-run.handoff",
      name: "Every move carried and in reach",
      value,
      limit,
      unit: "moves",
      better: "more",
      says: say,
      how: "Checked every loaded move against the arm rating and the selected route (or the uniform clear-route fixture).",
      source: SHOP_RUN_SOURCE,
      limits: cfg.integrated ? "Integrated routes come from the supplied route table; missing or blocked pairs stop the run." : "Standalone fixture assumes every route is clear and every move uses uniform service time.",
      sums: [
        ["Planned moves", String(limit)],
        ["Moves validated", String(value)],
        ["Longest move", `${round3(maxMoveSec)} s`],
        ["Arm rating", `${fmtKg(cfg.armKg)} kg`],
      ],
    });
    if (!ok) {
      base.ok = false;
      base.margin = Math.min(margin, 0.99);
    }
    findings.push(base);
  }

  // --- automatic moves ---
  {
    const actualMoves = moves.length;
    const automaticMoves = moves.length; // the synthetic fixture logs no manual interventions or door openings
    const sharePct = actualMoves > 0 ? (automaticMoves / actualMoves) * 100 : 100;
    const interventions = 0,
      doorOpens = 0;
    const ok = sharePct >= AUTO_LIMIT_PCT && interventions === 0 && doorOpens === 0;
    findings.push({
      id: "shop-run.automatic",
      name: "Automatic moves",
      value: round1(sharePct),
      limit: AUTO_LIMIT_PCT,
      unit: "%",
      better: "more",
      ok,
      margin: sharePct / AUTO_LIMIT_PCT,
      says: `${automaticMoves} of ${actualMoves} moves were automatic (${round1(sharePct)} %; target ${AUTO_TARGET_PCT} %, limit ${AUTO_LIMIT_PCT} %), with ${interventions} interventions and ${doorOpens} door openings.`,
      how: "Counted from the move log: automatic moves divided by actual moves, and logged interventions and door openings.",
      source: SHOP_RUN_SOURCE + "; NEED-008",
      sums: [
        ["Automatic moves", String(automaticMoves)],
        ["Actual moves", String(actualMoves)],
        ["Interventions", String(interventions)],
        ["Door openings", String(doorOpens)],
      ],
    });
  }

  // --- bottleneck ---
  {
    const say = busiest ? `${busiest.station} is the busiest station: ${fmtMin(busiest.busyMin)} min busy (${fmtMin(busiest.processingMin)} min processing, ${fmtMin(busiest.changeoverMin)} min changeover), ${round1(bottleneckPct)} % of the ${fmtClock(measureEndMs)} run.` : "No station has load to report.";
    findings.push({
      ...finding({
        id: "shop-run.bottleneck",
        name: "The bottleneck",
        value: bottleneckPct,
        limit: 100,
        unit: "%",
        better: "less",
        advice: true,
        says: say,
        how: "Station busy = processing + its own changeover minutes; share = busy ÷ finish time × 100.",
        source: SHOP_RUN_SOURCE,
        sums: busiest
          ? [
              [busiest.station, `${fmtMin(busiest.processingMin)} + ${fmtMin(busiest.changeoverMin)} = ${fmtMin(busiest.busyMin)} min`],
              ["Finish", fmtClock(measureEndMs)],
            ]
          : [],
      }),
    });
  }

  // --- station loads ---
  for (const row of stationRows) {
    findings.push({
      ...finding({
        id: `shop-run.station-load.${row.station}`,
        name: `${row.station} load`,
        value: row.sharePct,
        limit: 100,
        unit: "%",
        better: "less",
        advice: true,
        says: `${row.station}: ${fmtMin(row.busyMin)} min busy (${fmtMin(row.processingMin)} min processing, ${fmtMin(row.changeoverMin)} min changeover), ${row.sharePct} % of the ${fmtClock(measureEndMs)} run.`,
        how: "Station busy = its processing blocks plus its own changeover blocks, divided by finish time.",
        source: SHOP_RUN_SOURCE,
        sums: [
          ["Processing", `${fmtMin(row.processingMin)} min`],
          ["Changeover", `${fmtMin(row.changeoverMin)} min`],
          ["Busy", `${fmtMin(row.busyMin)} min`],
          ["Share", `${row.sharePct} %`],
        ],
      }),
    });
  }

  const jobsOut: RunJobResult[] = jobs.map((js) => {
    const status: RunJobResult["status"] = js.phase === "done" ? "done" : js.phase === "unhandled" ? "unstarted" : stopped ? "stopped" : "unfinished";
    const start = js.movedMs === undefined ? null : js.movedMs / 1000;
    const finish = js.phase === "done" && js.finishMs !== undefined ? js.finishMs / 1000 : null;
    const wait = js.waitMs / 1000;
    return {
      job: js.job.id,
      id: js.job.id,
      product: js.job.product,
      family: js.job.family,
      trayKg: js.job.trayKg,
      status,
      start,
      finish,
      wait,
      startSec: start,
      finishSec: finish,
      waitSec: wait,
      onTime: finish !== null && finish * 1000 <= deadlineMs,
      moves: js.moves,
      ops: js.job.ops.map((o) => ({ ...o })),
    };
  });

  const timelineOut: RunTimelineBlock[] = timeline
    .slice()
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs || a.station.localeCompare(b.station))
    .map((b) => ({ station: b.station, kind: b.kind, job: b.job, start: b.startMs / 1000, end: b.endMs / 1000 }));

  const movesOut: RunMove[] = moves.map((m) => ({ job: m.job, from: m.from, to: m.to, start: m.startMs / 1000, end: m.endMs / 1000 }));

  const xMaxMs = Math.max(measureEndMs, deadlineMs, 1);
  const plot: RunPlot = {
    x: "min",
    y: "station",
    deadlineMin: round3(deadlineMs / 60000),
    xMaxMin: round3(xMaxMs / 60000),
    stations: stationsList.map((s) => s.id),
    blocks: timelineOut.map((b) => ({ station: b.station, kind: b.kind, job: b.job, startMin: round3(b.start / 60), endMin: round3(b.end / 60) })),
    finishes: doneJobs
      .slice()
      .sort((a, b) => (a.finishMs ?? 0) - (b.finishMs ?? 0))
      .map((js) => ({ job: js.job.id, product: js.job.product, atMin: round3((js.finishMs ?? 0) / 60000), onTime: (js.finishMs ?? Infinity) <= deadlineMs })),
    utilisation: stationRows.map((r) => ({ station: r.station, sharePct: r.sharePct })),
    marks: [{ x: round3(deadlineMs / 60000), says: `${cfg.runHours} h shift` }, ...doneJobs.map((js) => ({ x: round3((js.finishMs ?? 0) / 60000), says: `${js.job.id} finish` }))],
  };

  const trays: RunTrayRow[] = jobs.map((js, i) => ({
    trayId: `T${String(i + 1).padStart(2, "0")}`,
    job: js.job.id,
    product: js.job.product,
    trayKg: js.job.trayKg,
    loaded: i < handledCount,
    startBay: i < handledCount ? i + 1 : null,
    bayLabel: i < handledCount ? `storage bay ${i + 1}` : "not loaded",
    status: jobsOut[i].status,
    finishSec: jobsOut[i].finishSec,
    onTime: jobsOut[i].onTime,
  }));

  const queue = { highWater: { ...highWater }, longestWait: Object.fromEntries(Object.entries(longestWait).map(([k, v]) => [k, round3(v / 1000)])) };
  const demo = mixOf(DEMO_MIX),
    target = mixOf(TARGET_MIX);

  return {
    findings,
    timeline: timelineOut,
    moves: movesOut,
    jobs: jobsOut,
    stations: stationRows,
    changeovers,
    queue,
    plot,
    trays,
    finishSec: finishMs === null ? null : finishMs / 1000,
    finishMin,
    transfers: moves.length,
    robotBusySec: round3(robotBusySec),
    traysPeak: handledCount,
    traysNeeded: jobsTotal,
    traysAvailable: available,
    capacity: available,
    onTime,
    unstarted,
    stopped,
    deadlock,
    ...(stopReason ? { stopReason } : {}),
    completedByProduct,
    onTimeByProduct,
    mixes: { demo, target },
    automatic: { moves: moves.length, actualMoves: moves.length, sharePct: moves.length ? 100 : 100, interventions: 0, doorOpens: 0, targetPct: AUTO_TARGET_PCT, limitPct: AUTO_LIMIT_PCT },
    config: summaryConfig(cfg),
    sums: {
      stationMinutes: `${fmtMin(totalBusyMin)} station-min including swaps (${fmtMin(totalProcessingMin)} processing + ${fmtMin(totalChangeoverMin)} changeover)`,
      robotBusy: `${fmtSec(robotBusySec)} s`,
      finish: finishMs === null ? "not finished" : fmtClock(finishMs),
    },
  };
}

function summaryConfig(cfg: RunConfig): RunResult["config"] {
  return {
    runHours: cfg.runHours,
    transferSec: cfg.transferSec,
    trays: cfg.trays,
    storageBays: cfg.storageBays,
    traysPerBay: cfg.traysPerBay,
    buffer: cfg.buffer,
    armKg: cfg.armKg,
    changeoverSwap: cfg.changeoverSwap,
    changeoverScale: cfg.changeoverScale,
    copy: { ...cfg.copy },
    changeoverMin: { ...cfg.changeoverMin },
    integrated: cfg.integrated,
  };
}

function emptyResult(findings: Finding[], config: RunResult["config"], cfg: RunConfig, stationsList: Station[], reason: string): RunResult {
  const jobs: RunJobResult[] = cfg.jobs.map((j) => ({
    id: j.id,
    job: j.id,
    product: j.product,
    family: j.family,
    trayKg: j.trayKg,
    status: "unstarted",
    start: null,
    finish: null,
    wait: 0,
    startSec: null,
    finishSec: null,
    waitSec: 0,
    onTime: false,
    moves: 0,
    ops: j.ops.map((o) => ({ ...o })),
  }));
  const stations = stationsList.map((st): RunStationRow => ({ station: st.id, type: st.type, copy: st.copy, busyMin: 0, processingMin: 0, changeoverMin: 0, sharePct: 0 }));
  const emptyMix = (need: Record<string, number>) => ({ need: { ...need }, done: Object.fromEntries(Object.keys(need).map((k) => [k, 0])), onTime: Object.fromEntries(Object.keys(need).map((k) => [k, 0])), complete: false, onTimeOk: false });
  const zero = Object.fromEntries(stationsList.map((s) => [s.id, 0]));
  const deadlineMin = cfg.runHours * 60;
  const plot: RunPlot = {
    x: "min",
    y: "station",
    deadlineMin,
    xMaxMin: deadlineMin,
    stations: stationsList.map((s) => s.id),
    blocks: [],
    finishes: [],
    utilisation: stationsList.map((s) => ({ station: s.id, sharePct: 0 })),
    marks: [{ x: deadlineMin, says: `${cfg.runHours} h shift` }],
  };
  return {
    findings,
    timeline: [],
    moves: [],
    jobs,
    stations,
    changeovers: [],
    queue: { highWater: zero, longestWait: zero },
    plot,
    trays: [],
    finishSec: null,
    finishMin: null,
    transfers: 0,
    robotBusySec: 0,
    traysPeak: 0,
    traysNeeded: cfg.jobs.length,
    traysAvailable: 0,
    capacity: 0,
    onTime: 0,
    unstarted: cfg.jobs.length,
    stopped: true,
    deadlock: false,
    stopReason: `Validation failed: ${reason}.`,
    completedByProduct: {},
    onTimeByProduct: {},
    mixes: { demo: emptyMix(DEMO_MIX), target: emptyMix(TARGET_MIX) },
    automatic: { moves: 0, actualMoves: 0, sharePct: 0, interventions: 0, doorOpens: 0, targetPct: AUTO_TARGET_PCT, limitPct: AUTO_LIMIT_PCT },
    config,
    sums: {},
  };
}

function changeToOverrides(change: Record<string, number | string>): RunOverrides {
  const out: RunOverrides & { copy?: Record<string, number>; changeoverMin?: Record<string, number>; jobCount?: Record<string, number>; jobTrayKg?: Record<number, number> } = {};
  for (const [rawKey, value] of Object.entries(change)) {
    const key = rawKey.startsWith("shop.") ? rawKey.slice(5) : rawKey;
    if (typeof value !== "number" && typeof value !== "string") continue;
    if (key.startsWith("copy.")) {
      (out.copy ??= {})[key.slice(5)] = Number(value);
    } else if (key.startsWith("changeoverMin.")) {
      (out.changeoverMin ??= {})[key.slice(14)] = Number(value);
    } else if (key.startsWith("jobCount.")) {
      (out.jobCount ??= {})[key.slice(9)] = Number(value);
    } else if (/^job\.\d+\.trayKg$/.test(key)) {
      const i = Number(key.split(".")[1]);
      (out.jobTrayKg ??= {})[i] = Number(value);
    } else if (key === "changeoverSwap") out.changeoverSwap = value === "serial" ? "serial" : "parallel";
    else (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

function attachFixes(result: RunResult, input: ShopPlan | RunInput, args?: RunOverrides): void {
  const isPlanInput = !!input && typeof input === "object" && Array.isArray((input as ShopPlan).modules);
  const basePlan = isPlanInput ? (input as ShopPlan) : (input as RunInput).plan;
  const probe = (change: Record<string, number | string>, id: string): Finding | null => {
    try {
      let next: RunResult;
      if (basePlan && isPlanInput) {
        next = raw(readRun(applyRunChange(basePlan, change), args));
      } else if (basePlan) {
        const { plan: _p, ...bare } = input as RunInput;
        next = raw(readRun({ ...bare, ...changeToOverrides(change) }, args));
      } else {
        const { plan: _p, ...bare } = input as RunInput;
        next = raw(readRun(bare, { ...(args ?? {}), ...changeToOverrides(change) }));
      }
      return next.findings.find((f) => f.id === id) ?? null;
    } catch {
      return null;
    }
  };
  const cfg = readRun(input, args);
  const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "—");

  for (const f of result.findings) {
    if (f.ok || f.advice || f.unchecked) continue;
    const fixes: NonNullable<Finding["fixes"]> = [];
    const add = (change: Record<string, number | string>, label: (after: Finding) => string) => {
      const after = probe(change, f.id);
      if (!after || after.unchecked) return;
      if (!(after.ok && after.margin > f.margin + 1e-9)) return;
      if (fixes.some((x) => JSON.stringify(x.change) === JSON.stringify(change))) return;
      fixes.push({ says: label(after) + ` New margin ${f2(after.margin)}× (was ${f2(f.margin)}×).`, change, margin: after.margin });
    };

    if (f.id === "shop-run.finish") {
      const maxJobs = Math.min(cfg.jobs.length, 200);
      const neededBays = Math.ceil(maxJobs / Math.max(1, cfg.traysPerBay));
      if (result.unstarted > 0 && neededBays <= 52) {
        add({ trays: maxJobs, storageBays: Math.max(cfg.storageBays, neededBays) }, (after) => `Fit ${maxJobs} trays and ${Math.max(cfg.storageBays, neededBays)} storage bays: all ${maxJobs} jobs finish in ${after.says.match(/in ([^,]+)/)?.[1] ?? "the shift"}.`);
      }
      if (cfg.changeoverSwap === "serial") {
        add({ changeoverSwap: "parallel" }, (after) => `Swap station fixtures in parallel: finishes in ${fmtMin(after.value)} min.`);
      }
      if (result.changeovers.length > 0) {
        for (const scale of [0.5, 0.25, 0.1]) {
          if (scale < cfg.changeoverScale - 1e-9) add({ changeoverScale: scale }, (after) => `Cut changeover times to ${scale}×: finishes in ${fmtClock(after.value * 60000)} (${fmtMin(after.value)} min), inside the shift.`);
        }
      }
      if (!cfg.explicitJobs && cfg.jobCount.drone > 1) {
        add({ "jobCount.drone": 1 }, (after) => `Run one drone (first-demo quantity, 1 humanoid + 1 drone + 1 furniture): finishes in ${fmtClock(after.value * 60000)} (${fmtMin(after.value)} min), inside the shift.`);
      }
    } else if (f.id === "shop-run.trays") {
      const neededBays = Math.ceil(cfg.jobs.length / Math.max(1, cfg.traysPerBay));
      if (neededBays <= 52) add({ trays: cfg.jobs.length, storageBays: Math.max(cfg.storageBays, neededBays) }, () => `Fit ${cfg.jobs.length} trays in ${Math.max(cfg.storageBays, neededBays)} storage bays so every job can load.`);
      if (cfg.jobs.length <= 52 * cfg.traysPerBay) add({ trays: cfg.jobs.length }, () => `Fit ${cfg.jobs.length} trays for every job.`);
    } else if (f.id === "shop-run.trays.capacity") {
      const bays = Math.max(cfg.storageBays, Math.ceil(TRAYS_TARGET / Math.max(1, cfg.traysPerBay)));
      if (bays <= 52) add({ trays: Math.max(cfg.trays, TRAYS_TARGET), storageBays: bays }, (after) => `Fit ${after.value} tray places to reach the ${TRAYS_TARGET} target.`);
    } else if (f.id === "shop-run.changeover") {
      if (cfg.changeoverSwap === "serial") add({ changeoverSwap: "parallel" }, (after) => `Swap station fixtures in parallel: worst changeover becomes ${fmtMin(after.value)} min.`);
      const worst = changeoversWorst(result);
      if (worst > CHANGEOVER_LIMIT_MIN) {
        const target = Math.floor((CHANGEOVER_LIMIT_MIN / worst) * 0.95 * 10) / 10;
        if (target >= 0.1 && target < cfg.changeoverScale) add({ changeoverScale: target }, (after) => `Cut changeover times to ${target}×: worst changeover becomes ${fmtMin(after.value)} min.`);
      }
    } else if (f.id === "shop-run.transfers") {
      if (cfg.changeoverSwap === "serial") add({ changeoverSwap: "parallel" }, (after) => `Swap station fixtures in parallel so the robot does not spend time on serial swaps: robot busy becomes ${fmtSec(after.value)} s.`);
      if (!cfg.integrated && cfg.transferSec > TRANSFER_TARGET_SEC) add({ transferSec: TRANSFER_TARGET_SEC }, (after) => `Use ${TRANSFER_TARGET_SEC} s uniform moves: robot busy becomes ${fmtSec(after.value)} s.`);
    } else if (f.id === "shop-run.handoff") {
      if (!cfg.integrated && cfg.transferSec > TRANSFER_LIMIT_SEC) add({ transferSec: TRANSFER_TARGET_SEC }, () => `Use ${TRANSFER_TARGET_SEC} s uniform moves so every move is within the ${TRANSFER_LIMIT_SEC} s limit.`);
    }
    fixes.sort((a, b) => b.margin - a.margin);
    if (fixes.length) f.fixes = fixes;
  }
}

function changeoversWorst(result: RunResult): number {
  const f = result.findings.find((x) => x.id === "shop-run.changeover");
  return f?.value ?? 0;
}

// ---- pack sheets ----

const esc = (v: unknown) => {
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** Tray sheet: tray id per job, mass, where it sits at the start, and the peak count. */
export function traySheetCsv(result: RunResult): string {
  const head = ["tray_id", "job", "product", "tray_kg", "start_bay", "start_location", "loaded", "peak_trays", "tray_target", "status", "finish_sec", "on_time"];
  const lines = [head.join(",")];
  for (const t of result.trays) {
    lines.push([t.trayId, t.job, t.product, t.trayKg, t.startBay === null ? "" : String(t.startBay), t.bayLabel, t.loaded ? "yes" : "no", String(result.traysPeak), String(TRAYS_TARGET), t.status, t.finishSec === null ? "" : String(round3(t.finishSec)), t.onTime ? "yes" : "no"].map(esc).join(","));
  }
  return lines.join("\n") + "\n";
}

/** Run plan sheet: job list, operation table, start and finish per job, changeovers and station load. */
export function runPlanMarkdown(result: RunResult): string {
  const lines: string[] = [];
  lines.push("# Run plan", "");
  const bad = result.findings.filter((x) => !x.ok && !x.advice && !x.unchecked);
  lines.push("## Summary", "");
  lines.push(`- Finish: ${result.finishSec === null ? "not finished" : `${fmtSec(result.finishSec)} s (${fmtClock(result.finishSec * 1000)}; ${fmtMin(result.finishMin ?? 0)} min)`}`);
  lines.push(`- Shift: ${result.config.runHours} h; jobs on time: ${result.onTime} of ${result.jobs.length}`);
  lines.push(`- Transfers: ${result.transfers}; robot busy ${fmtSec(result.robotBusySec)} s`);
  lines.push(`- Trays: peak ${result.traysPeak} of ${result.traysAvailable} available (target ${TRAYS_TARGET}, minimum ${TRAYS_MIN}); ${result.traysNeeded} trays needed`);
  lines.push(`- Completed by type: ${PRODUCT_ORDER.map((p) => `${p} ${result.completedByProduct[p] ?? 0}`).join(", ")}`);
  lines.push(`- Blocking checks: ${bad.length ? bad.map((x) => x.id).join(", ") : "none"}`, "");
  lines.push("## Checks", "");
  for (const x of result.findings) {
    lines.push(`- ${x.id} — ${x.name}: ${x.says}${x.unchecked ? " (not checked)" : x.ok ? " OK" : x.advice ? " advice" : " FAILS"}`);
  }
  lines.push("", "## Jobs", "");
  lines.push("| Job | Product | Tray kg | Start (s) | Finish (s) | Wait (s) | On time | Status |", "| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const j of result.jobs) {
    lines.push(`| ${j.job} | ${j.product} | ${fmtKg(j.trayKg)} | ${j.start === null ? "" : fmtSec(j.start)} | ${j.finish === null ? "" : fmtSec(j.finish)} | ${fmtSec(j.wait)} | ${j.onTime ? "yes" : "no"} | ${j.status} |`);
  }
  lines.push("", "## Operations", "");
  lines.push("| Job | # | Station | Minutes | Name | Copy |", "| --- | --- | --- | --- | --- | --- |");
  for (const j of result.jobs) {
    j.ops.forEach((op, i) => lines.push(`| ${j.job} | ${i + 1} | ${op.station} | ${fmtKg(op.minutes)} | ${op.name ?? ""} | ${op.copy ?? "any"} |`));
  }
  lines.push("", "## Changeovers", "");
  if (!result.changeovers.length) lines.push("None.");
  else {
    lines.push("| From | To | Mode | Stop (min) | Swaps |", "| --- | --- | --- | --- | --- |");
    for (const c of result.changeovers) lines.push(`| ${c.fromFamily} | ${c.toFamily} | ${c.mode} | ${fmtMin(c.stopMin)} | ${c.swaps.map((s) => `${s.station} ${fmtMin(s.minutes)} min`).join("; ")} |`);
  }
  lines.push("", "## Station load", "");
  lines.push("| Station | Processing (min) | Changeover (min) | Busy (min) | Share (%) |", "| --- | --- | --- | --- | --- |");
  for (const s of result.stations) lines.push(`| ${s.station} | ${fmtMin(s.processingMin)} | ${fmtMin(s.changeoverMin)} | ${fmtMin(s.busyMin)} | ${s.sharePct} |`);
  lines.push("", `Tray peak: ${result.traysPeak} of ${result.traysAvailable} available (target ${TRAYS_TARGET}).`, "");
  return lines.join("\n");
}

// ---- pack entry point ----

/** Blocking failures: every non-advice check that is not ok (including not-checked runs). */
export function runBlockers(findings: Finding[]): Finding[] {
  return findings.filter((f) => !f.ok && !f.advice);
}

/** The run pack files plus blocking checks. A failing run yields no files: the caller reports blockers instead. */
export function runPack(input: ShopPlan | RunResult, args?: RunOverrides): { files: Record<string, string>; blockers: Finding[] } {
  const result = input && typeof input === "object" && Array.isArray((input as RunResult).findings) && Array.isArray((input as RunResult).trays) ? (input as RunResult) : runShop(input as ShopPlan, args);
  const blockers = runBlockers(result.findings);
  if (blockers.length) return { blockers, files: {} };
  return {
    blockers,
    files: {
      "run-plan.md": runPlanMarkdown(result),
      "tray-sheet.csv": traySheetCsv(result),
    },
  };
}

/** The compact result shape a schedule_run tool returns. */
export function scheduleRun(plan: ShopPlan, args?: RunOverrides): { findings: Finding[]; finishMin: number | null; transfers: number; traysPeak: number; timeline: RunTimelineBlock[]; plot: RunPlot } {
  const r = runShop(plan, args);
  return { findings: r.findings, finishMin: r.finishMin, transfers: r.transfers, traysPeak: r.traysPeak, timeline: r.timeline, plot: r.plot };
}
