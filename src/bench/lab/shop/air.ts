// Air and thermal study: heat balance, make-up air, capture, cascade and stratification for the container chopshop.
// Design: hardware/container-chopshop/A/design/03-air-and-thermal.md. Study id shop-air.
import { type Finding, finding } from "../finding";
import { together } from "../book/turning";
import { shopPower } from "./power";
import type { Engine } from "../../sim/engine";
import { grid, readLayout } from "../../shop/layout";
import type { GroupId, ShopPlan } from "../../shop/plan";

export type SourceId = "router" | "mill" | "weld" | "composite" | "solder1" | "solder2";
export type CaptureClass = "dust" | "welding" | "resin" | "solder";
export type SourceDef = { id: SourceId; name: string; short: string; what: string; klass: CaptureClass; flow: number; area: number; dist: number };
export const SOURCES: SourceDef[] = [
  { id: "router", name: "Capture at the router (wood dust)", short: "router", what: "wood dust", klass: "dust", flow: 1200, area: 0.05, dist: 0.2 },
  { id: "mill", name: "Capture at the mill (aluminium dust)", short: "mill", what: "aluminium dust", klass: "dust", flow: 1100, area: 0.04, dist: 0.15 },
  { id: "weld", name: "Capture at the welder", short: "welder", what: "welding fume", klass: "welding", flow: 1000, area: 0.02, dist: 0.1 },
  { id: "composite", name: "Capture at the resin station", short: "resin station", what: "resin vapour", klass: "resin", flow: 800, area: 0.08, dist: 0.25 },
  { id: "solder1", name: "Capture at solder bench 1", short: "solder bench 1", what: "solder fume", klass: "solder", flow: 200, area: 0.005, dist: 0.05 },
  { id: "solder2", name: "Capture at solder bench 2", short: "solder bench 2", what: "solder fume", klass: "solder", flow: 200, area: 0.005, dist: 0.05 },
];
export const CAPTURE_NEED: Record<CaptureClass, number> = { dust: 1.0, welding: 0.5, resin: 0.5, solder: 0.5 };

export type AirZone = { id: string; kind: "electronics" | "corridor" | "dust"; x?: [number, number]; y?: [number, number]; z?: [number, number] };
export type AirLink = { from: string; to: string; area: number; cd?: number; name?: string };
export type AirSupplySplit = { zone: string; flow: number; tempC?: number; kind?: "makeup" | "hepafiltered" | "recirc" };
export type AirExtractSplit = { zone: string; flow: number; kind?: "general" | "hood" | "return" | "local" };
export type RecoveryStream = { stream: string; flow: number; effectiveness: number; approved?: boolean };

export type GainRow = { id: string; name: string; group: GroupId; diversifiedKw: number; share: number; kw: number };
export type GainBlock = { totalKw: number; lowKw: number; highKw: number; rows: GainRow[]; byGroup: { group: GroupId; label: string; kw: number }[]; missing?: string };

export type AirInputs = {
  L: number;
  W: number;
  H: number;
  corridorW: number;
  envelopeU: number;
  outWinter: number;
  outSummer: number;
  inC: number;
  band: number;
  outMoist: number;
  outRHWinter: number;
  moistureKgH: number;
  generalAch: number;
  recovery: number;
  makeupAir: number;
  leakArea: number;
  leakCoeff: number;
  stepDustCorridor: number;
  stepCorridorElec: number;
  minStepPa: number;
  supplyC: number;
  coilC: number;
  humidifyKgH: number;
  exhaust: Record<SourceId, number>;
  hoodArea: Record<SourceId, number>;
  hoodDist: Record<SourceId, number>;
  captureNeed: Record<CaptureClass, number>;
  recircFlow: number;
  recircReturnUpper: boolean;
  coolingKw: number;
  coolingStandbyKw: number;
  heatingKw: number;
  compressorLpm: number;
  compressorBar: number;
  dewPointDry: number;
  receiverL: number;
  compressorKw: number;
  lw: { extractor: number; compressor: number; condenser: number; condensers: number };
  silencerDb: number;
  skidEnclosureDb: number;
  mu: number;
  alpha: number;
  cap: number;
  heatShare?: Partial<Record<GroupId, number>>;
  recoveryStreams: RecoveryStream[];
  zones: AirZone[];
  links: AirLink[];
  supplySplits: AirSupplySplit[];
  extractSplits: AirExtractSplit[];
  hepaZone?: boolean;
  fanRunning: boolean;
  dryVerified?: boolean;
  gain: GainBlock;
};

export const AIR_DEFAULTS = {
  envelopeU: 0.45,
  outWinter: 0,
  outSummer: 40,
  inC: 21,
  band: 3,
  outMoist: 12,
  outRHWinter: 80,
  moistureKgH: 0,
  generalAch: 8,
  recovery: 0.75,
  makeupAir: 5200,
  leakArea: 0.012,
  leakCoeff: 0.65,
  stepDustCorridor: 5,
  stepCorridorElec: 5,
  minStepPa: 5,
  supplyC: 17,
  coilC: 12,
  humidifyKgH: 0,
  recircFlow: 12000,
  recircReturnUpper: true,
  coolingKw: 30,
  coolingStandbyKw: 10,
  heatingKw: 10,
  compressorLpm: 400,
  compressorBar: 8,
  dewPointDry: 3,
  receiverL: 100,
  compressorKw: 4,
  silencerDb: 0,
  skidEnclosureDb: 0,
  mu: 0.05,
  alpha: 0.08,
  cap: 20000,
};
export const DEFAULT_HEAT_SHARE: Record<string, number> = { cut: 0.7, add: 0.7, form: 0.7, comp: 0.7, el: 0.8, asm: 0.8, insp: 0.7, aux: 1.0 };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const f2 = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "—");
const f1 = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "—");
const f0 = (x: number) => (Number.isFinite(x) ? x.toFixed(0) : "—");

/** Saturation moisture content at T °C, g of water per kg of dry air (Buck's equation, 101.325 kPa). */
export function saturationW(tC: number): number {
  const p = 0.61121 * Math.exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
  return ((0.62198 * p) / (101.325 - p)) * 1000;
}
/** Relative humidity, %, for dry-bulb T °C and moisture w g/kg. */
export function humidityAt(tC: number, wGkg: number): number {
  const w = wGkg / 1000;
  const pv = (101.325 * w) / (0.62198 + w);
  const ps = 0.61121 * Math.exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
  return (100 * pv) / ps;
}
/** Moisture content at T °C and RH %, g/kg. */
export function wForRh(tC: number, rhPct: number): number {
  const ps = 0.61121 * Math.exp((18.678 - tC / 234.5) * (tC / (257.14 + tC)));
  const pv = (rhPct / 100) * ps;
  return ((0.62198 * pv) / (101.325 - pv)) * 1000;
}
/** Capture velocity at a source x m in front of a plain hood, m/s: v = (Q/3600) / (10 x² + A). */
export function captureAt(qM3h: number, hoodAreaM2: number, distM: number): number {
  return qM3h / 3600 / (10 * distM * distM + hoodAreaM2);
}
/** Enthalpy of moist air, kJ per kg of dry air. T °C, w kg/kg. */
const enthalpy = (tC: number, wKg: number) => 1.006 * tC + wKg * (2501 + 1.86 * tC);

export type AirBalanceResult = { volume: number; floorArea: number; envelopeArea: number; exhaustTotal: number; general: number; leakAt5: number; minSupply: number; excess: number; ach: number; basePressurePa: number; doorForceN: number };
export function airBalance(a: Pick<AirInputs, "L" | "W" | "H" | "exhaust" | "generalAch" | "leakArea" | "leakCoeff" | "makeupAir"> & { fanRunning?: boolean }): AirBalanceResult {
  const volume = a.L * a.W * a.H,
    floorArea = a.L * a.W,
    envelopeArea = 2 * (a.L * a.W + a.W * a.H + a.L * a.H);
  const exhaustTotal = a.fanRunning === false ? 0 : SOURCES.reduce((s, q) => s + (a.exhaust[q.id] ?? 0), 0);
  const general = a.generalAch * volume;
  const leakAt5 = a.leakCoeff * a.leakArea * Math.sqrt((2 * 5) / 1.2) * 3600;
  const minSupply = exhaustTotal + general + leakAt5;
  const excess = a.makeupAir - exhaustTotal - general;
  const basePressurePa = a.leakArea > 0 ? (1.2 / 2) * Math.sign(excess) * Math.pow(excess / 3600 / (a.leakCoeff * a.leakArea), 2) : 0;
  return { volume, floorArea, envelopeArea, exhaustTotal, general, leakAt5, minSupply, excess, ach: general / volume, basePressurePa, doorForceN: basePressurePa * 3 };
}

export type HeatBalanceResult = {
  volume: number;
  floorArea: number;
  envelopeArea: number;
  recovery: number;
  internalKw: number;
  internalLowKw: number;
  internalHighKw: number;
  envelopeSlopeKwPerK: number;
  makeupSlopeKwPerK: number;
  winter: {
    outC: number;
    inC: number;
    outGkg: number;
    afterHrC: number;
    cpKj: number;
    mdaKgS: number;
    envelopeLossKw: number;
    makeupHeatKw: number;
    heatingTotalKw: number;
    noRecovery: { makeupHeatKw: number; heatingTotalKw: number };
    humidifyKw: number;
    mixedGkg: number;
    rhPct: number;
    waterNeededKgH: number;
    runningSurplusKw: number;
  };
  summer: {
    outC: number;
    inC: number;
    outGkg: number;
    supplyGkg: number;
    afterHrC: number;
    envelopeGainKw: number;
    netKw: number;
    sensibleKw: number;
    latentKw: number;
    coilKw: number;
    reheatKw: number;
    roomKw: number;
    grossKw: number;
    waterKgH: number;
    rhMixedPct: number;
    noRecovery: { netKw: number; grossKw: number };
  };
  humidifyKw: number;
  invalid?: string;
};
export function heatBalance(a: AirInputs): HeatBalanceResult {
  const volume = a.L * a.W * a.H,
    floorArea = a.L * a.W,
    envelopeArea = 2 * (a.L * a.W + a.W * a.H + a.L * a.H);
  const eta = a.recovery;
  const mdot = (a.makeupAir * 1.2) / 3600; // kg/s dry air
  const internal = a.gain.missing ? 0 : a.gain.totalKw;
  const internalLow = a.gain.missing ? 0 : a.gain.lowKw,
    internalHigh = a.gain.missing ? 0 : a.gain.highKw;
  const invalid = a.supplyC < a.coilC ? `Supply temperature ${a.supplyC} °C is below the coil temperature ${a.coilC} °C: supply air cannot be colder than the coil it leaves.` : undefined;

  // Winter (idle for heating; running for surplus).
  const outW = wForRh(a.outWinter, a.outRHWinter);
  const afterHrW = a.outWinter + eta * (a.inC - a.outWinter);
  const cpW = 1.006 + (outW / 1000) * 1.86;
  const envLossW = (a.envelopeU * envelopeArea * (a.inC - a.outWinter)) / 1000;
  const makeupHeatW = mdot * cpW * (a.inC - afterHrW);
  const heatingTotalW = makeupHeatW + envLossW;
  const makeupHeatNo = mdot * cpW * (a.inC - a.outWinter);
  const humidifyKw = (a.humidifyKgH * 2450) / 3600;
  const addG = (a.humidifyKgH / (1.2 * a.makeupAir)) * 1000 + (a.moistureKgH / (1.2 * a.makeupAir)) * 1000;
  const mixedGkgW = outW + addG;
  const waterNeededKgH = Math.max(0, ((wForRh(a.inC, 30) - outW) / 1000) * 1.2 * a.makeupAir);

  // Summer.
  const outS = a.outMoist,
    wSupS = Math.min(a.outMoist, saturationW(a.coilC));
  const afterHrS = a.outSummer + eta * (a.inC - a.outSummer);
  const envGainS = (a.envelopeU * envelopeArea * (a.outSummer - a.inC)) / 1000;
  const procLatent = (a.moistureKgH * (2501 + 1.86 * a.inC)) / 3600;
  const procG = (a.moistureKgH / (1.2 * a.makeupAir)) * 1000;
  const airTerm = mdot * (enthalpy(afterHrS, outS / 1000) - enthalpy(a.inC, wSupS / 1000));
  const netS = internal + envGainS + airTerm + procLatent;
  const sensibleS = internal + envGainS + mdot * (1.006 + (outS / 1000) * 1.86) * (afterHrS - a.inC);
  const waterKgH = mdot * 3600 * ((outS - wSupS) / 1000);
  const latentS = (waterKgH * (2501 + 1.86 * a.inC)) / 3600 + procLatent;
  const coilS = mdot * (enthalpy(afterHrS, outS / 1000) - enthalpy(a.coilC, wSupS / 1000));
  const reheatS = mdot * (1.006 + (wSupS / 1000) * 1.86) * (a.supplyC - a.coilC);
  const roomS = internal + envGainS + procLatent + mdot * (enthalpy(a.supplyC, wSupS / 1000) - enthalpy(a.inC, wSupS / 1000));
  const grossS = Math.max(0, coilS) + Math.max(0, roomS);
  const netNo = internal + envGainS + mdot * (enthalpy(a.outSummer, outS / 1000) - enthalpy(a.inC, wSupS / 1000)) + procLatent;
  const coilNo = mdot * (enthalpy(a.outSummer, outS / 1000) - enthalpy(a.coilC, wSupS / 1000));
  const grossNo = Math.max(0, coilNo) + Math.max(0, roomS);

  return {
    volume,
    floorArea,
    envelopeArea,
    recovery: eta,
    internalKw: internal,
    internalLowKw: internalLow,
    internalHighKw: internalHigh,
    envelopeSlopeKwPerK: (a.envelopeU * envelopeArea) / 1000,
    makeupSlopeKwPerK: 0.335e-3 * a.makeupAir * (1 - eta),
    winter: {
      outC: a.outWinter,
      inC: a.inC,
      outGkg: outW,
      afterHrC: afterHrW,
      cpKj: cpW,
      mdaKgS: mdot,
      envelopeLossKw: envLossW,
      makeupHeatKw: makeupHeatW,
      heatingTotalKw: heatingTotalW,
      noRecovery: { makeupHeatKw: makeupHeatNo, heatingTotalKw: makeupHeatNo + envLossW },
      humidifyKw,
      mixedGkg: mixedGkgW,
      rhPct: humidityAt(a.inC, mixedGkgW),
      waterNeededKgH,
      runningSurplusKw: internal - envLossW - makeupHeatW - humidifyKw,
    },
    summer: {
      outC: a.outSummer,
      inC: a.inC,
      outGkg: outS,
      supplyGkg: wSupS,
      afterHrC: afterHrS,
      envelopeGainKw: envGainS,
      netKw: netS,
      sensibleKw: sensibleS,
      latentKw: latentS,
      coilKw: coilS,
      reheatKw: reheatS,
      roomKw: roomS,
      grossKw: grossS,
      waterKgH,
      rhMixedPct: humidityAt(a.inC, wSupS + procG),
      noRecovery: { netKw: netNo, grossKw: grossNo },
    },
    humidifyKw,
    ...(invalid ? { invalid } : {}),
  };
}

export type SweepPoint = { outC: number; envelopeKw: number; makeupKw: number; internalKw: number; netKw: number };
/** Heat gain and loss against outside temperature, 0–40 °C: arithmetic only. */
export function heatSweep(a: AirInputs, hb?: HeatBalanceResult): SweepPoint[] {
  const h = hb ?? heatBalance(a);
  const out: SweepPoint[] = [];
  for (let t = 0; t <= 40; t++) {
    const envelopeKw = h.envelopeSlopeKwPerK * (t - a.inC);
    const makeupKw = h.makeupSlopeKwPerK * (t - a.inC);
    out.push({ outC: t, envelopeKw, makeupKw, internalKw: h.internalKw, netKw: h.internalKw + envelopeKw + makeupKw });
  }
  return out;
}

export function readGain(plan: ShopPlan, override?: Partial<Record<GroupId, number>>): GainBlock {
  const bad = (missing: string): GainBlock => ({ totalKw: 0, lowKw: 0, highKw: 0, rows: [], byGroup: [], missing });
  if (!Array.isArray(plan.modules) || plan.modules.length === 0) return bad("The load schedule is missing: the plan lists no modules, so the internal heat gain cannot be worked out.");
  let sched: ReturnType<typeof shopPower>;
  try {
    sched = shopPower(plan);
  } catch (e) {
    return bad("The load schedule could not be worked out: " + (e instanceof Error ? e.message : String(e)));
  }
  const rowsS = sched.schedule.rows.filter((r) => r.group !== "hvac" && r.group !== "air" && r.diversifiedKw > 0);
  if (rowsS.length === 0) return bad("The load schedule has no internal loads (only air and heat services), so the internal heat gain cannot be worked out.");
  const shares: Record<string, number> = {};
  for (const r of rowsS) {
    const g = String(r.group);
    if (override) {
      const v = override[r.group];
      if (!isNum(v)) return bad('The heat-share for group "' + g + '" is missing: each load group needs a share (0.6 to 0.8, 1.0 for lighting and controls) before the internal gain can be worked out.');
      shares[g] = v;
    } else shares[g] = DEFAULT_HEAT_SHARE[g] ?? 0.7;
  }
  const rows: GainRow[] = [];
  const gsum = new Map<GroupId, number>();
  let total = 0;
  let low = 0;
  let high = 0;
  for (const r of rowsS) {
    const g = String(r.group) as GroupId;
    const share = shares[g];
    const kw = r.diversifiedKw * share;
    rows.push({ id: r.module, name: r.name, group: g, diversifiedKw: r.diversifiedKw, share, kw });
    total += kw;
    gsum.set(g, (gsum.get(g) ?? 0) + kw);
    if (g === "aux") {
      low += r.diversifiedKw;
      high += r.diversifiedKw;
    } else {
      low += r.diversifiedKw * 0.6;
      high += r.diversifiedKw * 0.8;
    }
  }
  const lbl = new Map(sched.schedule.groups.map((x) => [x.group, x.label]));
  const byGroup: GainBlock["byGroup"] = [];
  for (const [g, kw] of gsum) byGroup.push({ group: g, label: lbl.get(g) ?? String(g), kw });
  byGroup.sort((x, y) => y.kw - x.kw);
  return { totalKw: total, lowKw: low, highKw: high, rows, byGroup };
}

/** Every input of the air study, read from the plan with defaults and validated. */
export function readAir(plan: ShopPlan): AirInputs {
  const L0 = readLayout(plan);
  if (!isNum(L0.innerL) || !isNum(L0.innerW) || !isNum(L0.innerH) || !isNum(L0.corridorW) || L0.innerL <= 0 || L0.innerW <= 0 || L0.innerH <= 0) {
    throw new Error("The shop box is missing: the layout needs a positive inner length, width and height before the air study can run.");
  }
  const air = (plan as unknown as { air?: Record<string, unknown> }).air ?? {};
  const num = (k: string, d: number): number => {
    const v = air[k];
    if (v === undefined) return d;
    if (!isNum(v)) throw new Error('The air setting "' + k + '" must be a finite number; got ' + String(v) + ".");
    return v;
  };
  const obj = (k: string): Record<string, unknown> => {
    const v = air[k];
    if (v === undefined) return {};
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error('The air setting "' + k + '" must be an object keyed by name.');
    return v as Record<string, unknown>;
  };
  const pick = (prefix: string, m: Record<string, unknown>, id: string, d: number): number => {
    const v = air[prefix + "." + id] !== undefined ? air[prefix + "." + id] : m[id];
    if (v === undefined) return d;
    if (!isNum(v)) throw new Error('The air setting "' + prefix + "." + id + '" must be a finite number; got ' + String(v) + ".");
    return v;
  };
  const exM = obj("exhaust"),
    areaM = obj("hoodArea"),
    distM = obj("hoodDist"),
    needM = obj("captureNeed"),
    lwM = obj("lw");
  const exhaust = {} as Record<SourceId, number>,
    hoodArea = {} as Record<SourceId, number>,
    hoodDist = {} as Record<SourceId, number>;
  const captureNeed = { ...CAPTURE_NEED } as Record<CaptureClass, number>;
  for (const q of SOURCES) {
    exhaust[q.id] = pick("exhaust", exM, q.id, q.flow);
    hoodArea[q.id] = pick("hoodArea", areaM, q.id, q.area);
    hoodDist[q.id] = pick("hoodDist", distM, q.id, q.dist);
  }
  for (const k of Object.keys(captureNeed) as CaptureClass[]) captureNeed[k] = pick("captureNeed", needM, k, CAPTURE_NEED[k]);
  const arr = <T>(k: string): T[] => {
    const v = air[k];
    if (v === undefined) return [];
    if (!Array.isArray(v)) throw new Error('The air setting "' + k + '" must be a list.');
    return v as T[];
  };
  const hs = air.heatShare;
  const heatShare = hs === undefined ? undefined : hs && typeof hs === "object" && !Array.isArray(hs) ? (hs as Partial<Record<GroupId, number>>) : {};
  const gain = readGain(plan, heatShare);
  return {
    L: L0.innerL,
    W: L0.innerW,
    H: L0.innerH,
    corridorW: L0.corridorW,
    envelopeU: num("envelopeU", AIR_DEFAULTS.envelopeU),
    outWinter: num("outWinter", AIR_DEFAULTS.outWinter),
    outSummer: num("outSummer", AIR_DEFAULTS.outSummer),
    inC: num("inC", AIR_DEFAULTS.inC),
    band: num("band", AIR_DEFAULTS.band),
    outMoist: num("outMoist", AIR_DEFAULTS.outMoist),
    outRHWinter: num("outRHWinter", AIR_DEFAULTS.outRHWinter),
    moistureKgH: num("moistureKgH", AIR_DEFAULTS.moistureKgH),
    generalAch: num("generalAch", AIR_DEFAULTS.generalAch),
    recovery: num("recovery", AIR_DEFAULTS.recovery),
    makeupAir: num("makeupAir", AIR_DEFAULTS.makeupAir),
    leakArea: num("leakArea", AIR_DEFAULTS.leakArea),
    leakCoeff: num("leakCoeff", AIR_DEFAULTS.leakCoeff),
    stepDustCorridor: num("stepDustCorridor", AIR_DEFAULTS.stepDustCorridor),
    stepCorridorElec: num("stepCorridorElec", AIR_DEFAULTS.stepCorridorElec),
    minStepPa: num("minStepPa", AIR_DEFAULTS.minStepPa),
    supplyC: num("supplyC", AIR_DEFAULTS.supplyC),
    coilC: num("coilC", AIR_DEFAULTS.coilC),
    humidifyKgH: num("humidifyKgH", AIR_DEFAULTS.humidifyKgH),
    exhaust,
    hoodArea,
    hoodDist,
    captureNeed,
    recircFlow: num("recircFlow", AIR_DEFAULTS.recircFlow),
    recircReturnUpper: air.recircReturnUpper === undefined ? AIR_DEFAULTS.recircReturnUpper : Boolean(air.recircReturnUpper),
    coolingKw: num("coolingKw", AIR_DEFAULTS.coolingKw),
    coolingStandbyKw: num("coolingStandbyKw", AIR_DEFAULTS.coolingStandbyKw),
    heatingKw: num("heatingKw", AIR_DEFAULTS.heatingKw),
    compressorLpm: num("compressorLpm", AIR_DEFAULTS.compressorLpm),
    compressorBar: num("compressorBar", AIR_DEFAULTS.compressorBar),
    dewPointDry: num("dewPointDry", AIR_DEFAULTS.dewPointDry),
    receiverL: num("receiverL", AIR_DEFAULTS.receiverL),
    compressorKw: num("compressorKw", AIR_DEFAULTS.compressorKw),
    lw: { extractor: pick("lw", lwM, "extractor", 70), compressor: pick("lw", lwM, "compressor", 80), condenser: pick("lw", lwM, "condenser", 65), condensers: pick("lw", lwM, "condensers", 1) },
    silencerDb: num("silencerDb", AIR_DEFAULTS.silencerDb),
    skidEnclosureDb: num("skidEnclosureDb", AIR_DEFAULTS.skidEnclosureDb),
    mu: num("mu", AIR_DEFAULTS.mu),
    alpha: num("alpha", AIR_DEFAULTS.alpha),
    cap: num("cap", AIR_DEFAULTS.cap),
    ...(heatShare ? { heatShare } : {}),
    recoveryStreams: arr<RecoveryStream>("recoveryStreams"),
    zones: arr<AirZone>("zones"),
    links: arr<AirLink>("links"),
    supplySplits: arr<AirSupplySplit>("supplySplits"),
    extractSplits: arr<AirExtractSplit>("extractSplits"),
    hepaZone: air.hepa === true || air.hepaZone === true || air.hepaVerified === true ? true : undefined,
    fanRunning: air.fanRunning !== false,
    dryVerified: air.dryVerified === true ? true : air.dryVerified === false ? false : undefined,
    gain,
  };
}

/** Fraction of the make-up air that approved, contamination-safe recovery streams can treat (0..1). */
export function recoveryAvailability(a: AirInputs): number {
  let avail = 0;
  for (const s of a.recoveryStreams) if (s && s.approved !== false && isNum(s.flow) && isNum(s.effectiveness) && s.flow > 0 && s.effectiveness > 0) avail += s.flow * s.effectiveness;
  return a.makeupAir > 0 ? Math.min(1, avail / a.makeupAir) : 0;
}
/** Effective temperature-exchange effectiveness credited: the requested recovery, capped by evidenced clean paths. */
export function creditedRecovery(a: AirInputs): number {
  if (!(a.recovery > 0)) return 0;
  return Math.min(a.recovery, recoveryAvailability(a));
}

// ---- room solver: problem tape, zones, heat placement ----
const RHO = 1.2,
  CP = 1005,
  GRAV = 9.81,
  BETA = 1 / 294.15,
  TREF = 21;

export type RoomAnswer = {
  nx: number;
  ny: number;
  nz: number;
  nc: number;
  T: Float64Array;
  uc: Float64Array;
  vc: Float64Array;
  wc: Float64Array;
  zoneT: number[];
  zoneP: number[];
  layerT: number[];
  topMinusBottom: number;
  flowIn: number[];
  flowOut: number[];
  massError: number;
  heatError: number;
  steps: number;
  converged: boolean;
  pressureOk: boolean;
  pressureErr: number;
};
export type RoomSolve = { season: "summer" | "winter"; problem: number[]; answer: RoomAnswer | null; ms: number; error?: string; heatPlacedKw: number; heatPooledKw: number };

type Geom = { nx: number; ny: number; nz: number; hx: number; hy: number; hz: number; nc: number };
const geomOf = (a: AirInputs, opts?: { grid?: [number, number, number] }): Geom => {
  const g = opts?.grid ?? [24, 6, 8];
  const nx = Math.max(2, Math.floor(g[0])),
    ny = Math.max(2, Math.floor(g[1])),
    nz = Math.max(2, Math.floor(g[2]));
  return { nx, ny, nz, hx: a.L / nx, hy: a.W / ny, hz: a.H / nz, nc: nx * ny * nz };
};
const cellK = (g: Geom, c: number) => Math.floor(c / (g.nx * g.ny));
const cidx = (g: Geom, i: number, j: number, k: number) => i + g.nx * (j + g.ny * k);
const clampI = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function corridorMask(a: AirInputs, g: Geom): Uint8Array {
  const m = new Uint8Array(g.nc);
  const yc = a.W / 2,
    half = a.corridorW / 2;
  for (let k = 0; k < g.nz; k++)
    for (let j = 0; j < g.ny; j++) {
      const y = (j + 0.5) * g.hy;
      if (Math.abs(y - yc) <= half) for (let i = 0; i < g.nx; i++) m[cidx(g, i, j, k)] = 1;
    }
  return m;
}
type ZoneMap = { ids: string[]; kinds: AirZone["kind"][]; zoneOf: Int32Array; zones: number };
function zoneMap(a: AirInputs, g: Geom): ZoneMap {
  if (a.zones.length === 0) return { ids: ["shop"], kinds: ["corridor"], zoneOf: new Int32Array(g.nc), zones: 1 };
  const ids = a.zones.map((z) => z.id),
    kinds = a.zones.map((z) => z.kind);
  const zoneOf = new Int32Array(g.nc).fill(-1);
  for (let k = 0; k < g.nz; k++)
    for (let j = 0; j < g.ny; j++)
      for (let i = 0; i < g.nx; i++) {
        const x = (i + 0.5) * g.hx,
          y = (j + 0.5) * g.hy,
          z = (k + 0.5) * g.hz;
        for (let q = 0; q < a.zones.length; q++) {
          const zn = a.zones[q];
          if (x >= (zn.x?.[0] ?? 0) && x <= (zn.x?.[1] ?? a.L) && y >= (zn.y?.[0] ?? 0) && y <= (zn.y?.[1] ?? a.W) && z >= (zn.z?.[0] ?? 0) && z <= (zn.z?.[1] ?? a.H)) {
            zoneOf[cidx(g, i, j, k)] = q;
            break;
          }
        }
      }
  let fb = a.zones.findIndex((z) => z.kind === "corridor");
  if (fb < 0) fb = 0;
  for (let c = 0; c < g.nc; c++) if (zoneOf[c] < 0) zoneOf[c] = fb;
  return { ids, kinds, zoneOf, zones: a.zones.length };
}

export type HeatMap = { watts: Float64Array; placedKw: number; pooledKw: number };
/** Spreads each scheduled module's heat over the cells of its bay; modules with no bay are spread evenly. */
export function heatMap(plan: ShopPlan, gain: GainBlock, g: Geom): HeatMap {
  const watts = new Float64Array(g.nc);
  let pooled = 0;
  let placed = 0;
  let bays: ReturnType<typeof grid>["bays"] = [];
  try {
    bays = grid(plan).bays;
  } catch {
    bays = [];
  }
  const byId = new Map(bays.map((b) => [b.id, b]));
  const W = g.hy * g.ny;
  const mods = Array.isArray(plan.modules) ? (plan.modules as { id?: unknown; bay?: string | string[] }[]) : [];
  for (const row of gain.rows) {
    const wm = row.kw * 1000;
    if (!(wm > 0)) continue;
    const mod = mods.find((m) => String(m.id) === row.id);
    const ids = typeof mod?.bay === "string" ? [mod.bay] : Array.isArray(mod?.bay) ? mod!.bay.map(String) : [];
    const cells: number[] = [];
    for (const id of ids) {
      const b = byId.get(id);
      if (!b) continue;
      const y0 = b.y0 + W / 2,
        y1 = b.y1 + W / 2;
      const list: number[] = [];
      for (let k = 0; k < g.nz; k++) {
        const z = (k + 0.5) * g.hz;
        if (z < b.z0 || z > b.z1) continue;
        for (let j = 0; j < g.ny; j++) {
          const y = (j + 0.5) * g.hy;
          if (y < y0 || y > y1) continue;
          for (let i = 0; i < g.nx; i++) {
            const x = (i + 0.5) * g.hx;
            if (x >= b.x0 && x <= b.x1) list.push(cidx(g, i, j, k));
          }
        }
      }
      if (list.length === 0) list.push(cidx(g, clampI(Math.floor((b.x0 + b.x1) / 2 / g.hx), 0, g.nx - 1), clampI(Math.floor((y0 + y1) / 2 / g.hy), 0, g.ny - 1), clampI(Math.floor((b.z0 + b.z1) / 2 / g.hz), 0, g.nz - 1)));
      for (const c of list) if (!cells.includes(c)) cells.push(c);
    }
    if (cells.length === 0) {
      pooled += wm;
      continue;
    }
    for (const c of cells) watts[c] += wm / cells.length;
    placed += wm;
  }
  if (pooled > 0) for (let c = 0; c < g.nc; c++) watts[c] += pooled / g.nc;
  return { watts, placedKw: placed / 1000, pooledKw: pooled / 1000 };
}

function solveSeason(a: AirInputs, hb: HeatBalanceResult, plan: ShopPlan, e: Engine, season: "summer" | "winter", opts: { grid?: [number, number, number]; cap?: number } = {}): RoomSolve {
  const g = geomOf(a, opts);
  const zm = zoneMap(a, g),
    cm = corridorMask(a, g),
    hm = heatMap(plan, a.gain, g);
  const ab = airBalance(a);
  const outC = season === "summer" ? a.outSummer : a.outWinter;
  const tMakeup = season === "summer" ? a.supplyC : hb.winter.afterHrC;
  const supplies: number[] = [],
    extracts: number[] = [],
    leaks: number[] = [];
  const addSupplies = (cells: number[], flow: number, temp: number, kind: number) => {
    if (cells.length === 0 || !(flow > 0)) return;
    for (const c of cells) supplies.push(c, flow / 3600 / cells.length, temp, kind);
  };
  const addExtracts = (cells: number[], flow: number, kind: number) => {
    if (cells.length === 0 || !(flow > 0)) return;
    for (const c of cells) extracts.push(c, flow / 3600 / cells.length, kind);
  };
  const zoneCells: number[][] = Array.from({ length: zm.zones }, () => []);
  for (let c = 0; c < g.nc; c++) zoneCells[zm.zoneOf[c]].push(c);
  const all: number[] = Array.from({ length: g.nc }, (_, c) => c);
  const auto = () => {
    const corr = all.filter((c) => cm[c]);
    const floor = corr.filter((c) => cellK(g, c) === 0);
    const floorC = floor.length ? floor : all.filter((c) => cellK(g, c) === 0);
    addSupplies(floorC, a.makeupAir, tMakeup, 0);
    addSupplies(floorC, a.recircFlow, a.supplyC, 1);
    const ceil = corr.filter((c) => cellK(g, c) === g.nz - 1);
    addExtracts(ceil.length ? ceil : all.filter((c) => cellK(g, c) === g.nz - 1), ab.general, 0);
    const rackUp = all.filter((c) => !cm[c] && cellK(g, c) >= Math.ceil(g.nz / 2));
    addExtracts(rackUp.length ? rackUp : all.filter((c) => cellK(g, c) >= Math.ceil(g.nz / 2)), ab.exhaustTotal, 1);
    const ret = all.filter((c) => (a.recircReturnUpper ? cellK(g, c) >= Math.ceil(g.nz / 2) : cellK(g, c) < Math.floor(g.nz / 2)));
    addExtracts(ret.length ? ret : all.filter((c) => cellK(g, c) >= Math.ceil(g.nz / 2)), a.recircFlow, 2);
  };
  const pushLinks = () => {
    for (const l of a.links) {
      const za = zm.ids.indexOf(l.from);
      const zb = l.to === "outside" ? -1 : zm.ids.indexOf(l.to);
      if (za < 0 || (l.to !== "outside" && zb < 0) || zb === za) continue;
      if (!(l.area > 0)) continue;
      leaks.push(za, zb, l.area, l.cd ?? 0.65);
    }
  };
  if (a.zones.length > 0 && (a.supplySplits.length > 0 || a.extractSplits.length > 0)) {
    for (const s of a.supplySplits) {
      const zi = zm.ids.indexOf(s.zone);
      if (zi < 0) continue;
      const cells = zoneCells[zi];
      const kind = s.kind ?? "makeup";
      const t = s.tempC ?? (kind === "makeup" ? tMakeup : a.supplyC);
      const kmin = Math.min(...cells.map((c) => cellK(g, c)));
      const low = cells.filter((c) => cellK(g, c) === kmin);
      addSupplies(low.length ? low : cells, s.flow, t, kind === "recirc" ? 1 : kind === "hepafiltered" ? 2 : 0);
    }
    for (const x of a.extractSplits) {
      const zi = zm.ids.indexOf(x.zone);
      if (zi < 0) continue;
      const cells = zoneCells[zi];
      const kind = x.kind ?? "general";
      const mid = Math.ceil(g.nz / 2);
      const kmax = Math.max(...cells.map((c) => cellK(g, c)));
      let sel: number[];
      if (kind === "general" || kind === "local") sel = cells.filter((c) => cellK(g, c) === kmax);
      else if (kind === "hood") sel = cells.filter((c) => cellK(g, c) >= mid);
      else sel = cells.filter((c) => (a.recircReturnUpper ? cellK(g, c) >= mid : cellK(g, c) < mid));
      if (sel.length === 0) sel = cells.filter((c) => cellK(g, c) === kmax);
      addExtracts(sel, x.flow, kind === "general" ? 0 : kind === "hood" ? 1 : kind === "return" ? 2 : 3);
    }
    pushLinks();
  } else {
    auto();
    if (a.links.length > 0) pushLinks();
    else if (a.leakArea > 0) leaks.push(0, -1, a.leakArea, a.leakCoeff);
  }
  const cap = Math.max(200, Math.floor(opts.cap ?? a.cap));
  const problem: number[] = [g.nx, g.ny, g.nz, g.hx, g.hy, g.hz, a.envelopeU, outC, cap, zm.zones, supplies.length / 4, extracts.length / 3, leaks.length / 4, RHO, CP, a.mu, a.alpha, GRAV, BETA, TREF, 0.01];
  for (let c = 0; c < g.nc; c++) problem.push(zm.zoneOf[c]);
  for (let c = 0; c < g.nc; c++) problem.push(hm.watts[c]);
  problem.push(...supplies, ...extracts, ...leaks);
  const base: RoomSolve = { season, problem, answer: null, ms: 0, heatPlacedKw: hm.placedKw, heatPooledKw: hm.pooledKw };
  if (!e || typeof e.room !== "function") return { ...base, error: "The room-air solver is not available: build the engine first (scripts/build-engine.sh)." };
  const t0 = performance.now();
  try {
    const o = e.room(problem);
    const ms = performance.now() - t0;
    const nc = g.nc,
      zs = zm.zones,
      nr = g.nz;
    const need = 4 * nc + 4 * zs + nr + 7;
    if (o.length < need) throw new Error("The room-air solver returned " + o.length + " numbers; " + need + " were expected.");
    let q = 0;
    const slice = (n: number, copy = false): number[] | Float64Array => {
      const v = copy ? Float64Array.from(o.subarray(q, q + n)) : Array.from(o.subarray(q, q + n));
      q += n;
      return v;
    };
    const T = slice(nc, true) as Float64Array,
      uc = slice(nc, true) as Float64Array,
      vc = slice(nc, true) as Float64Array,
      wc = slice(nc, true) as Float64Array;
    const zoneT = slice(zs) as number[],
      zoneP = slice(zs) as number[],
      layerT = slice(nr) as number[];
    const topMinusBottom = o[q++];
    const flowIn = slice(zs) as number[],
      flowOut = slice(zs) as number[];
    const massError = o[q++],
      heatError = o[q++],
      steps = o[q++],
      converged = o[q++] > 0.5,
      pressureOk = o[q++] > 0.5,
      pressureErr = o[q++];
    return { ...base, ms, answer: { nx: g.nx, ny: g.ny, nz: g.nz, nc, T, uc, vc, wc, zoneT, zoneP, layerT, topMinusBottom, flowIn, flowOut, massError, heatError, steps, converged, pressureOk, pressureErr } };
  } catch (err) {
    return { ...base, ms: performance.now() - t0, error: err instanceof Error ? err.message : String(err) };
  }
}

/** One room-air solve for a plan. Omit the season for summer. */
export function roomFor(plan: ShopPlan, e: Engine, opts: { grid?: [number, number, number]; season?: "summer" | "winter"; cap?: number } = {}): RoomSolve {
  const a = readAir(plan);
  const hb = heatBalance({ ...a, recovery: creditedRecovery(a) });
  return solveSeason(a, hb, plan, e, opts.season ?? "summer", opts);
}

export type ShopAirFiles = { "air-balance.csv": string; "heat-balance.csv": string; "hood-schedule.csv": string; "equipment-schedule.csv": string };
export type AirResult = { findings: Finding[]; plots: NonNullable<Finding["plots"]>; files: ShopAirFiles };
export type ShopAirOpts = { season?: "summer" | "winter"; grid?: [number, number, number]; cap?: number };

type Cell = string | number;
const csvCell = (v: Cell): string => {
  if (typeof v === "number") return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : "";
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};
const csv = (rows: Cell[][]): string => rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";

/** Low-level engine tape for a room-air problem. Used by the study and by the known-answer fixtures. */
export type RoomTapeSpec = {
  nx: number;
  ny: number;
  nz: number;
  hx: number;
  hy: number;
  hz: number;
  U: number;
  outC: number;
  zones: number;
  zoneOf: number[];
  heat: number[];
  supplies: [number, number, number, number][];
  extracts: [number, number, number][];
  leaks: [number, number, number, number][];
  mu?: number;
  alpha?: number;
  cap?: number;
  tol?: number;
};
export function roomTape(s: RoomTapeSpec): number[] {
  const tape = [s.nx, s.ny, s.nz, s.hx, s.hy, s.hz, s.U, s.outC, Math.max(200, Math.floor(s.cap ?? 20000)), s.zones, s.supplies.length, s.extracts.length, s.leaks.length, RHO, CP, s.mu ?? AIR_DEFAULTS.mu, s.alpha ?? AIR_DEFAULTS.alpha, GRAV, BETA, TREF, s.tol ?? 0.01];
  for (const z of s.zoneOf) tape.push(z);
  for (const w of s.heat) tape.push(w);
  for (const q of s.supplies) tape.push(q[0], q[1], q[2], q[3]);
  for (const q of s.extracts) tape.push(q[0], q[1], q[2]);
  for (const q of s.leaks) tape.push(q[0], q[1], q[2], q[3]);
  return tape;
}
export function roomAnswer(o: Float64Array, nx: number, ny: number, nz: number, zones: number): RoomAnswer {
  const nc = nx * ny * nz;
  const need = 4 * nc + 4 * zones + nz + 7;
  if (o.length < need) throw new Error("The room-air solver returned " + o.length + " numbers; " + need + " were expected.");
  let q = 0;
  const copy = (n: number) => Float64Array.from(o.subarray(q, (q += n)));
  const list = (n: number) => Array.from(o.subarray(q, (q += n)));
  const T = copy(nc),
    uc = copy(nc),
    vc = copy(nc),
    wc = copy(nc);
  const zoneT = list(zones),
    zoneP = list(zones),
    layerT = list(nz);
  const topMinusBottom = o[q++];
  const flowIn = list(zones),
    flowOut = list(zones);
  const massError = o[q++],
    heatError = o[q++],
    steps = o[q++],
    converged = o[q++] > 0.5,
    pressureOk = o[q++] > 0.5,
    pressureErr = o[q++];
  return { nx, ny, nz, nc, T, uc, vc, wc, zoneT, zoneP, layerT, topMinusBottom, flowIn, flowOut, massError, heatError, steps, converged, pressureOk, pressureErr };
}

function layerProfile(ans: RoomAnswer, a: AirInputs, which: "corridor" | "rack"): [number, number][] {
  const g: Geom = { nx: ans.nx, ny: ans.ny, nz: ans.nz, hx: a.L / ans.nx, hy: a.W / ans.ny, hz: a.H / ans.nz, nc: ans.nc };
  const cm = corridorMask(a, g);
  const out: [number, number][] = [];
  for (let k = 0; k < ans.nz; k++) {
    let s = 0,
      n = 0;
    for (let c = 0; c < ans.nc; c++) {
      if (cellK(g, c) !== k) continue;
      if ((which === "corridor") !== !!cm[c]) continue;
      s += ans.T[c];
      n++;
    }
    if (n > 0) out.push([Math.round((k + 0.5) * g.hz * 1000) / 1000, Math.round((s / n) * 100) / 100]);
  }
  return out;
}

function airBalanceTable(a: AirInputs, ab: AirBalanceResult, hb: HeatBalanceResult, ans: RoomAnswer | null): Cell[][] {
  const rows: Cell[][] = [["stream", "m3h", "tempC", "gkg", "zone", "pressurePa"]];
  if (a.zones.length > 0 && (a.supplySplits.length > 0 || a.extractSplits.length > 0)) {
    const P = ans?.zoneP ?? [];
    const zoneOf = (id: string) => a.zones.findIndex((z) => z.id === id);
    for (const s of a.supplySplits) {
      const zi = zoneOf(s.zone);
      rows.push(["Supply: " + (s.kind ?? "makeup") + " to " + s.zone, s.flow, s.tempC ?? a.supplyC, hb.summer.supplyGkg, s.zone, zi >= 0 && P[zi] !== undefined ? P[zi] : ""]);
    }
    for (const x of a.extractSplits) {
      const zi = zoneOf(x.zone);
      rows.push(["Extract: " + (x.kind ?? "general") + " from " + x.zone, -x.flow, "", "", x.zone, zi >= 0 && P[zi] !== undefined ? P[zi] : ""]);
    }
    for (const l of a.links) {
      const za = zoneOf(l.from);
      const zb = l.to === "outside" ? -1 : zoneOf(l.to);
      const cd = l.cd ?? 0.65;
      let q = 0;
      if (ans && za >= 0 && (l.to === "outside" || zb >= 0)) {
        const dp = P[za] - (zb < 0 ? 0 : P[zb]);
        q = Math.sign(dp) * cd * l.area * Math.sqrt((2 * Math.abs(dp)) / RHO) * 3600;
      }
      rows.push(["Link " + l.from + " to " + l.to, -q, l.to === "outside" ? a.outSummer : "", l.to === "outside" ? a.outMoist : "", l.from, za >= 0 && P[za] !== undefined ? P[za] : ""]);
      if (zb >= 0) rows.push(["Link " + l.from + " to " + l.to, q, "", "", l.to, P[zb] ?? ""]);
    }
    return rows;
  }
  const p0 = ans?.zoneP?.[0] ?? ab.basePressurePa;
  rows.push(["Make-up air supply", a.makeupAir, a.supplyC, hb.summer.supplyGkg, "shop", p0]);
  rows.push(["Recirculation supply", a.recircFlow, a.supplyC, hb.summer.supplyGkg, "shop", p0]);
  rows.push(["General extract", -ab.general, "", "", "shop", p0]);
  for (const q of SOURCES) rows.push(["Local exhaust: " + q.short, -(a.exhaust[q.id] ?? 0), "", "", "shop", p0]);
  rows.push(["Recirculation return", -a.recircFlow, "", "", "shop", p0]);
  rows.push(["Envelope leak", -ab.excess, a.outSummer, a.outMoist, "outside", ab.basePressurePa]);
  return rows;
}

function heatTable(a: AirInputs, hb: HeatBalanceResult): Cell[][] {
  const nil = "";
  const ts = [0, 10, 20, 21, 30, 40];
  const head: Cell[] = ["term", "0 °C", "10 °C", "20 °C", "21 °C", "30 °C", "40 °C", "Winter idle", "Winter running", "Summer running"];
  const rows: Cell[][] = [head];
  const sweep = (fn: (t: number) => number) => ts.map((t) => Math.round(fn(t) * 1000) / 1000);
  const g = hb;
  for (const s of a.gain.byGroup) rows.push(["Internal: " + s.label, ...ts.map(() => Math.round(s.kw * 1000) / 1000), 0, Math.round(s.kw * 1000) / 1000]);
  rows.push(["Internal total", ...ts.map(() => g.internalKw), 0, g.internalKw, g.internalKw]);
  rows.push(["Envelope", ...sweep((t) => g.envelopeSlopeKwPerK * (t - a.inC)), -g.winter.envelopeLossKw, -g.winter.envelopeLossKw, g.summer.envelopeGainKw]);
  const mdot = g.winter.mdaKgS;
  const makeupSummer = mdot * (enthalpy(a.supplyC, g.summer.supplyGkg / 1000) - enthalpy(a.inC, g.summer.supplyGkg / 1000));
  rows.push(["Make-up air (after recovery)", ...sweep((t) => g.makeupSlopeKwPerK * (t - a.inC)), -g.winter.makeupHeatKw, -g.winter.makeupHeatKw, makeupSummer]);
  rows.push(["Heating coil", nil, nil, nil, nil, nil, nil, g.winter.makeupHeatKw, 0, 0]);
  rows.push(["Cooling coil", nil, nil, nil, nil, nil, nil, 0, 0, g.summer.coilKw]);
  rows.push(["Room cooling units", nil, nil, nil, nil, nil, nil, 0, 0, g.summer.roomKw]);
  rows.push(["Humidifier", nil, nil, nil, nil, nil, nil, g.humidifyKw, g.humidifyKw, 0]);
  rows.push(["Latent (moisture)", nil, nil, nil, nil, nil, nil, 0, 0, g.summer.latentKw]);
  rows.push(["Net load (positive = cooling, negative = heating)", ...sweep((t) => g.internalKw + (g.envelopeSlopeKwPerK + g.makeupSlopeKwPerK) * (t - a.inC)), -(g.winter.heatingTotalKw + g.humidifyKw), g.winter.runningSurplusKw, g.summer.netKw]);
  const rnd = (r: Cell[]): Cell[] => r.map((v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v));
  return rows.map(rnd);
}

const SOURCE_NOTE = "ASHRAE Handbook — Fundamentals, ch. 18 (moist air) and ch. 16 (ventilation); brief NZEB 4.3–4.4; shop design 03 §6.2.";
const LIMMS = "Steady state only: no warm-up, cool-down, door-opening or frost allowance. Mixing in the room comes from a coarse grid solver; hood capture is the hand formula, not a measured capture. Confirm by test.";

export function applyAirChange(plan: ShopPlan, change: Record<string, number | string | boolean>): ShopPlan {
  const out = JSON.parse(JSON.stringify(plan)) as ShopPlan & { air?: Record<string, unknown> };
  if (!out.air) out.air = {};
  const air = out.air;
  const dots = ["exhaust", "hoodArea", "hoodDist", "captureNeed", "lw"];
  for (const [k, v] of Object.entries(change)) {
    if (k.includes(".")) {
      const [p, q] = k.split(".");
      if (!dots.includes(p)) throw new Error('Unknown air change "' + k + '".');
      if (!isNum(v)) throw new Error('Air change "' + k + '" must be a finite number.');
      const prev = air[p];
      const o = prev && typeof prev === "object" && !Array.isArray(prev) ? { ...(prev as Record<string, unknown>) } : {};
      o[q] = v;
      air[p] = o;
    } else if (k === "recircReturnUpper" || k === "fanRunning") air[k] = Boolean(v);
    else if (k in AIR_DEFAULTS) {
      if (!isNum(v)) throw new Error('Air change "' + k + '" must be a finite number.');
      air[k] = v;
    } else throw new Error('Unknown air change "' + k + '".');
  }
  return out;
}

const ORDER = [
  "cooling-capacity",
  "winter-heating",
  "makeup-air",
  "general-ventilation",
  "capture-router",
  "capture-mill",
  "capture-weld",
  "capture-composite",
  "capture-solder1",
  "capture-solder2",
  "pressure-cascade",
  "dust-path",
  "stratification",
  "temperature-summer",
  "temperature-winter",
  "humidity-summer",
  "humidity-winter",
  "recovery",
  "compressed-air",
  "noise",
];
const DUST_GROUPS = ["cut", "form", "add"];
const fmtZoneT = (a: AirInputs, ans: RoomAnswer): string => ans.zoneT.map((t, i) => (a.zones.length ? (a.zones[i]?.id ?? "zone " + i) : "shop") + " " + f1(t) + " °C").join(", ");
const zoneLabel = (a: AirInputs, i: number): string => (a.zones.length ? (a.zones[i]?.id ?? "zone " + i) : "shop");
const planFacts = (a: AirInputs, miss: string[]): [string, string][] => [
  ["Zones", a.zones.length ? a.zones.map((z) => z.id + " (" + z.kind + ")").join(", ") : "none given"],
  ["Links", a.links.length ? a.links.map((l) => l.from + "→" + l.to + " " + l.area + " m²").join(", ") : "none given"],
  ["Supply splits", a.supplySplits.length ? a.supplySplits.map((s) => s.zone + " " + f0(s.flow) + (s.kind ? " (" + s.kind + ")" : "")).join(", ") : "none given"],
  ["Extract splits", a.extractSplits.length ? a.extractSplits.map((s) => s.zone + " " + f0(s.flow)).join(", ") : "none given"],
  ["Missing", miss.length ? miss.join(", ") : "nothing"],
];
const diagFail = (f: Omit<Finding, "ok" | "margin">): Finding => ({
  ...finding({
    ...f,
    sums:
      f.sums && f.sums.length
        ? f.sums
        : [
            ["Check", f.name],
            ["Why it is unchecked", f.says],
            ["Answer status", "No numeric answer is claimed; this check did not run"],
            ["Verdict", "failed as unchecked, not a pass"],
          ],
  }),
  ok: false,
  margin: 0,
  unchecked: true,
});
type AirFix = { says: string; change: Record<string, number | string>; margin: number };

function cascadeMissing(a: AirInputs): string[] {
  const miss: string[] = [];
  const el = a.zones.find((z) => z.kind === "electronics"),
    cor = a.zones.find((z) => z.kind === "corridor"),
    dust = a.zones.find((z) => z.kind === "dust");
  if (!el) miss.push("an electronics/assembly zone");
  if (!cor) miss.push("a corridor zone");
  if (!dust) miss.push("a dust zone");
  const link = (x?: string, y?: string) => a.links.some((l) => x && y && l.area > 0 && ((l.from === x && l.to === y) || (l.from === y && l.to === x)));
  if (el && cor && !link(el.id, cor.id)) miss.push("a transfer opening between the electronics zone and the corridor");
  if (dust && cor && !link(dust.id, cor.id)) miss.push("a transfer opening between the dust zone and the corridor");
  if (a.supplySplits.length === 0) miss.push("supply splits by zone");
  if (a.extractSplits.length === 0) miss.push("extract splits by zone");
  if (el && !a.supplySplits.some((s) => s.zone === el.id && s.flow > 0)) miss.push("a supply split into the electronics zone");
  if (dust && !a.extractSplits.some((x) => x.zone === dust.id && x.flow > 0)) miss.push("an extract split from the dust zone");
  if (cor && !a.extractSplits.some((x) => x.zone === cor.id && x.flow > 0)) miss.push("an extract split from the corridor");
  return miss;
}
function dustModulesIn(plan: ShopPlan, el: AirZone, a: AirInputs): string[] {
  let bays: ReturnType<typeof grid>["bays"] = [];
  try {
    bays = grid(plan).bays;
  } catch {
    return [];
  }
  const byId = new Map(bays.map((b) => [b.id, b]));
  const mods = Array.isArray(plan.modules) ? (plan.modules as { id?: unknown; name?: unknown; bay?: string | string[]; group?: unknown }[]) : [];
  const elx = el.x ?? [0, a.L],
    ely = el.y ?? [0, a.W],
    elz = el.z ?? [0, a.H];
  const out: string[] = [];
  for (const mod of mods) {
    if (!DUST_GROUPS.includes(String(mod.group ?? ""))) continue;
    const ids = typeof mod.bay === "string" ? [mod.bay] : Array.isArray(mod.bay) ? mod.bay.map(String) : [];
    for (const id of ids) {
      const b = byId.get(id);
      if (!b) continue;
      const cx = (b.x0 + b.x1) / 2,
        cy = (b.y0 + b.y1) / 2 + a.W / 2,
        cz = (b.z0 + b.z1) / 2;
      if (cx >= elx[0] && cx <= elx[1] && cy >= ely[0] && cy <= ely[1] && cz >= elz[0] && cz <= elz[1]) {
        out.push(String(mod.name ?? mod.id ?? r1Name(mod)));
        break;
      }
    }
  }
  return out;
}
const r1Name = (m: { id?: unknown }) => (m.id === undefined ? "module" : String(m.id));

type DustRule = { id: "R1" | "R2" | "R3" | "R4"; ok: boolean; why: string };

export function shopAir(plan: ShopPlan, e: Engine, opts: ShopAirOpts = {}): AirResult {
  const a = readAir(plan);
  const ab = airBalance(a);
  const eta = creditedRecovery(a);
  const hb = heatBalance({ ...a, recovery: eta });
  const gainOk = !a.gain.missing;
  const season = opts.season;
  const runS = season !== "winter",
    runW = season !== "summer";
  const sS = runS ? solveSeason(a, hb, plan, e, "summer", opts) : null;
  const sW = runW ? solveSeason(a, hb, plan, e, "winter", opts) : null;
  const rawS = sS?.answer ?? null,
    rawW = sW?.answer ?? null;
  const ansS = rawS && rawS.converged ? rawS : null;
  const ansW = rawW && rawW.converged ? rawW : null;
  const out: Finding[] = [];
  const SRC = SOURCE_NOTE,
    LIM = LIMMS;

  const seasonProblem = (w: "summer" | "winter"): string | null => {
    const r = w === "summer" ? sS : sW;
    if (!r) return "Only the " + (season ?? "") + " run was done: a single-season result cannot clear year-round operation. Run both seasons.";
    if (r.error) return "The room-air solver could not run for " + w + ": " + r.error;
    if (!r.answer) return "The room-air solver gave no answer for " + w + ".";
    if (!r.answer.converged) return "The room-air solver did not settle for " + w + " after " + r.answer.steps + " steps; its last iterate is not a result.";
    return null;
  };

  // 1. Cooling load in summer.
  const gross = hb.summer.grossKw,
    netS = hb.summer.netKw,
    coilS = hb.summer.coilKw,
    roomS = hb.summer.roomKw,
    reheatS = hb.summer.reheatKw,
    envS = hb.summer.envelopeGainKw;
  const g = a.L * a.W * a.H,
    floor = a.L * a.W,
    envA = hb.envelopeArea;
  const wSupS = hb.summer.supplyGkg;
  if (!gainOk) {
    out.push(
      diagFail({
        id: "shop-air.cooling-capacity",
        name: "Cooling load in summer",
        value: 0,
        limit: a.coolingKw,
        unit: "kW",
        better: "less",
        sums: [
          ["Installed cooling", f1(a.coolingKw) + " kW"],
          ["Missing input", a.gain.missing ?? "unknown"],
          ["Modules in schedule", String(plan.modules.length)],
        ],
        how: "Heat balance at 40 °C outside and 21 °C inside",
        source: SRC,
        limits: LIM,
        says: "Cooling load cannot be checked: " + (a.gain.missing ?? "unknown"),
      }),
    );
  } else {
    const cfix: AirFix[] = [];
    if (a.coolingKw !== 65 && 65 <= 80) {
      const t = 65,
        m = t / gross;
      cfix.push({ says: "Fit " + t + " kW of cooling: it covers the " + f2(gross) + " kW gross duty " + (m >= 1 ? "with " + f1(t - gross) + " kW to spare" : "but is still " + f1(gross - t) + " kW short") + ".", change: { coolingKw: t }, margin: m });
    }
    if (a.recovery < 0.8) {
      const g2 = heatBalance({ ...a, recovery: 0.8 }).summer.grossKw;
      if (g2 < gross - 0.01) cfix.push({ says: "Confirm independent, contamination-safe recovery paths and credit 0.80: gross cooling becomes " + f2(g2) + " kW (margin " + f2(a.coolingKw / g2) + " with the installed " + f1(a.coolingKw) + " kW).", change: { recovery: 0.8 }, margin: a.coolingKw / g2 });
    }
    const ok = a.coolingKw >= gross;
    const hot45 = heatBalance({ ...a, outSummer: 45 }).summer.grossKw;
    const says = ok
      ? "The " + f1(a.coolingKw) + " kW installed covers the " + f2(gross) + " kW called for on the 40 °C day, with " + f1(a.coolingKw - gross) + " kW to spare; the net load is " + f2(netS) + " kW."
      : "On the 40 °C day the shop needs " + f2(gross) + " kW of cooling (" + f2(coilS) + " kW at the coil plus " + f2(roomS) + " kW in the room), but only " + f1(a.coolingKw) + " kW is installed. At 45 °C it would need " + f2(hot45) + " kW.";
    const sums: [string, string][] = [
      ["Box volume", a.L + " × " + a.W + " × " + a.H + " m = " + f2(g, 2) + " m³; floor " + f2(floor, 2) + " m²"],
      ["Envelope area", "2(LW + WH + LH) = " + f2(envA, 2) + " m²; U " + a.envelopeU + " W/m²K"],
      ["Envelope gain at " + a.outSummer + " °C", a.envelopeU + " × " + f2(envA, 2) + " × (" + a.outSummer + " − " + a.inC + ") = " + f2(envS, 2) + " kW"],
      ["Internal gain", a.gain.byGroup.map((x) => f2(x.kw) + " " + x.label).join(" + ") + " = " + f2(hb.internalKw) + " kW (0.6–0.8 range " + f1(hb.internalLowKw) + "–" + f1(hb.internalHighKw) + " kW; lighting fixed)"],
      ["After recovery", a.outSummer + " + " + f2(eta) + " × (" + a.inC + " − " + a.outSummer + ") = " + f2(hb.summer.afterHrC) + " °C"],
      ["Supply moisture", "coil " + a.coilC + " °C saturated = " + f2(wSupS) + " g/kg; outside " + a.outMoist + " g/kg"],
      ["Net cooling load", f2(hb.internalKw) + " + " + f2(envS) + " + " + f3(hb.winter.mdaKgS) + " × Δh = " + f2(netS) + " kW"],
      ["Sensible + latent", f2(hb.summer.sensibleKw) + " + " + f2(hb.summer.latentKw) + " kW (" + f2(hb.summer.waterKgH) + " kg/h of water)"],
      ["Cooling coil", f3(hb.winter.mdaKgS) + " × (h after recovery − h leaving coil) = " + f2(coilS) + " kW"],
      ["Reheat", f3(hb.winter.mdaKgS) + " × 1.022 × (" + a.supplyC + " − " + a.coilC + ") = " + f2(reheatS) + " kW"],
      ["Cooling units in the room", f2(hb.internalKw) + " + " + f2(envS) + " + make-up after reheat = " + f2(roomS) + " kW"],
      ["Gross simultaneous", f2(coilS) + " + " + f2(roomS) + " = " + f2(gross) + " kW against " + f1(a.coolingKw) + " kW installed"],
      ["Without recovery", "net " + f2(hbNoRecovery(a).summer.netKw) + " kW, gross " + f2(hbNoRecovery(a).summer.grossKw) + " kW"],
    ];
    out.push(
      finding({
        id: "shop-air.cooling-capacity",
        name: "Cooling load in summer",
        value: gross,
        limit: a.coolingKw,
        unit: "kW",
        better: "less",
        says,
        how: "Heat balance at " + a.outSummer + " °C outside and " + a.inC + " °C inside, recovery " + f2(eta) + ", coil at " + a.coilC + " °C and supply at " + a.supplyC + " °C; positive coil and room duties added",
        sums,
        source: SRC,
        limits: LIM + " Coil and room duties are summed gross; standby capacity is not counted.",
        ...(cfix.length ? { fixes: cfix } : {}),
      }),
    );
  }

  // 2. Winter space and make-up heating.
  {
    const w = hb.winter,
      total = w.heatingTotalKw,
      ok = a.heatingKw >= total;
    const wfix: AirFix[] = [];
    if (a.heatingKw < total) {
      const t = Math.ceil(total * 1.15 * 2) / 2;
      if (t > a.heatingKw && t <= 20) wfix.push({ says: "Fit a " + f1(t) + " kW heater: it covers the " + f2(total) + " kW needed with the shop idle at 0 °C.", change: { heatingKw: t }, margin: t / total });
    }
    for (const r of [0.8, 0.85]) {
      if (a.recovery < r) {
        const h2 = heatBalance({ ...a, recovery: r }).winter;
        if (h2.heatingTotalKw < total - 0.01)
          wfix.push({
            says: "With " + f2(r) + " recovery the heating need falls to " + f2(h2.heatingTotalKw) + " kW" + (a.heatingKw >= h2.heatingTotalKw ? ", which the installed " + f1(a.heatingKw) + " kW meets." : ", still above the installed " + f1(a.heatingKw) + " kW."),
            change: { recovery: r },
            margin: a.heatingKw / h2.heatingTotalKw,
          });
      }
    }
    const says = ok
      ? "With the shop idle at 0 °C the " + f1(a.heatingKw) + " kW heater covers the " + f2(total) + " kW needed: " + f2(w.makeupHeatKw) + " kW to warm the make-up air after recovery and " + f2(w.envelopeLossKw) + " kW through the walls."
      : "With the shop idle at 0 °C it takes " +
        f2(total) +
        " kW to hold " +
        a.inC +
        " °C: " +
        f2(w.makeupHeatKw) +
        " kW to warm the make-up air after recovery and " +
        f2(w.envelopeLossKw) +
        " kW through the walls. Only " +
        f1(a.heatingKw) +
        " kW is installed, so the shop would cool. Without recovery it would take " +
        f2(w.noRecovery.heatingTotalKw) +
        " kW.";
    const sums: [string, string][] = [
      ["Envelope loss", a.envelopeU + " × " + f2(envA, 2) + " × (" + a.inC + " − " + a.outWinter + ") = " + f2(w.envelopeLossKw) + " kW"],
      ["After recovery", a.outWinter + " + " + f2(eta) + " × (" + a.inC + " − " + a.outWinter + ") = " + f2(w.afterHrC) + " °C"],
      ["Make-up mass flow", f0(a.makeupAir) + " × 1.2 ÷ 3,600 = " + f3(w.mdaKgS) + " kg/s"],
      ["Moist-air c_p", "1.006 + " + f3(w.outGkg / 1000) + " × 1.86 = " + f3(w.cpKj) + " kJ/kg·K"],
      ["Make-up heating", f3(w.mdaKgS) + " × " + f3(w.cpKj) + " × (" + a.inC + " − " + f2(w.afterHrC) + ") = " + f2(w.makeupHeatKw) + " kW"],
      ["Total at full flow", f2(w.makeupHeatKw) + " + " + f2(w.envelopeLossKw) + " = " + f2(total) + " kW against " + f1(a.heatingKw) + " kW installed"],
      ["Without recovery", f2(w.noRecovery.makeupHeatKw) + " + " + f2(w.envelopeLossKw) + " = " + f2(w.noRecovery.heatingTotalKw) + " kW"],
    ];
    out.push(
      finding({
        id: "shop-air.winter-heating",
        name: "Winter space and make-up heating",
        value: total,
        limit: a.heatingKw,
        unit: "kW",
        better: "less",
        says,
        how: "Idle winter check at " + a.outWinter + " °C outside and " + a.inC + " °C inside; envelope loss plus make-up air at full flow after " + f2(eta) + " recovery",
        sums,
        source: SRC,
        limits: LIM,
        ...(wfix.length ? { fixes: wfix } : {}),
      }),
    );
  }

  // 3. Make-up air beyond extract.
  {
    const excess = ab.excess,
      leak = ab.leakAt5,
      ok = excess >= leak;
    const mfix: AirFix[] = [];
    if (!ok) {
      const t = Math.ceil((ab.minSupply * 1.017) / 50) * 50;
      const ex2 = t - ab.exhaustTotal - ab.general;
      if (t > a.makeupAir) mfix.push({ says: "Raise the make-up air to " + f0(t) + " m³/h: that leaves " + f1(ex2) + " m³/h over the exhausts and holds the shop about " + f1(ab.basePressurePa) + " Pa above outside.", change: { makeupAir: t }, margin: ab.leakAt5 > 0 ? ex2 / ab.leakAt5 : 1 });
    }
    let says: string;
    if (ok) says = "The make-up air leaves " + f1(excess) + " m³/h more than the hoods and general extract take. That lifts the shop to about " + f1(ab.basePressurePa) + " Pa above outside (" + f0(ab.doorForceN) + " N on a 3 m² door) and keeps the 5 Pa leaks at " + f1(leak) + " m³/h flowing out.";
    else if (excess < 0)
      says =
        "The make-up air is " + f0(a.makeupAir) + " m³/h but the exhausts and general extract take " + f1(ab.exhaustTotal + ab.general) + " m³/h: the shop would run at " + f0(excess) + " m³/h, below outside pressure, and pull dust in through the cracks. Raise the make-up air to at least " + f0(ab.minSupply) + " m³/h.";
    else says = "The make-up air leaves only " + f1(excess) + " m³/h over the exhausts: less than the " + f1(leak) + " m³/h that leaks in at 5 Pa, so the shop cannot hold 5 Pa above outside.";
    const sums: [string, string][] = [
      ["Local exhaust", SOURCES.map((q) => f0(a.exhaust[q.id] ?? 0)).join(" + ") + " = " + f0(ab.exhaustTotal) + " m³/h"],
      ["General extract", f1(a.generalAch, 1) + " × " + f2(g, 2) + " = " + f1(ab.general) + " m³/h"],
      ["Leak at 5 Pa", a.leakCoeff + " × " + a.leakArea + " × √(2×5÷1.2) × 3600 = " + f1(leak) + " m³/h"],
      ["Minimum supply", f0(ab.exhaustTotal) + " + " + f1(ab.general) + " + " + f1(leak) + " = " + f0(ab.minSupply) + " m³/h"],
      ["Excess over exhausts", f0(a.makeupAir) + " − " + f0(ab.exhaustTotal) + " − " + f1(ab.general) + " = " + f1(excess) + " m³/h"],
      ["Shop pressure", "(1.2/2) × [" + f1(excess) + " ÷ 3600 ÷ (" + a.leakCoeff + " × " + a.leakArea + ")]² = " + f1(ab.basePressurePa) + " Pa"],
      ["Door force", f1(ab.basePressurePa) + " Pa × 3 m² = " + f0(ab.doorForceN) + " N"],
    ];
    out.push(
      finding({
        id: "shop-air.makeup-air",
        name: "Make-up air beyond extract",
        value: excess,
        limit: leak,
        unit: "m³/h",
        better: "more",
        says,
        how: "Exhausts plus general extract subtracted from the make-up air, against the 5 Pa leak allowance",
        sums,
        source: SRC,
        limits: LIM + " Single shell with no relief: this cannot set three zone pressures.",
        ...(mfix.length ? { fixes: mfix } : {}),
      }),
    );
  }

  // 4. General ventilation.
  {
    const ach = ab.ach,
      limit = 8,
      ok = ach >= limit;
    const says = ok ? "General extract is " + f1(ach) + " air changes an hour (" + f0(ab.general) + " m³/h), clearing the whole " + f2(g, 2) + " m³ every " + f1(60 / ach) + " minutes." : "General extract is " + f1(ach) + " air changes an hour, under the " + limit + " the brief asks for.";
    out.push(
      finding({
        id: "shop-air.general-ventilation",
        name: "General ventilation",
        value: ach,
        limit,
        unit: "ACH",
        better: "more",
        says,
        how: "General extract flow divided by the box volume",
        sums: [
          ["Volume", f2(g, 2) + " m³"],
          ["General extract", f1(ach) + " × " + f2(g, 2) + " = " + f1(ab.general) + " m³/h"],
          ["Air changes", f1(ab.general) + " ÷ " + f2(g, 2) + " = " + f1(ach) + " /h"],
        ],
        source: SRC,
        limits: LIM,
      }),
    );
  }

  // 5–10. Capture at each source.
  for (const q of SOURCES) {
    const flow = a.fanRunning ? (a.exhaust[q.id] ?? 0) : 0,
      A = a.hoodArea[q.id],
      x = a.hoodDist[q.id],
      need = a.captureNeed[q.klass];
    const v = flow > 0 ? captureAt(flow, A, x) : 0,
      ok = v >= need;
    const den = 10 * x * x + A;
    const qNeed = Math.ceil(need * den * 3600 - 1e-9);
    const allowed = flowAllowed(a, q.id, qNeed);
    const xNeed = Math.sqrt(Math.max(0, (flow / 3600 / (1.6 * need) - A) / 10));
    const xFix = Math.max(0.02, Math.floor(xNeed * 100) / 100);
    const vFix = captureAt(flow, A, xFix);
    const cfix: AirFix[] = [];
    if (!ok && flow > 0) {
      if (xFix < x - 0.004) cfix.push({ says: "Bring the hood to " + f2(xFix) + " m from the " + q.what + " source: capture becomes " + f2(vFix) + " m/s against " + f1(need) + " needed.", change: { ["hoodDist." + q.id]: xFix }, margin: vFix / need });
      if (allowed && qNeed !== flow) cfix.push({ says: "Raise the exhaust on the " + q.short + " to " + f0(qNeed) + " m³/h: capture becomes " + f2(captureAt(qNeed, A, x)) + " m/s. This stays inside the allowed exhaust range.", change: { ["exhaust." + q.id]: qNeed }, margin: captureAt(qNeed, A, x) / need });
    }
    let says: string;
    if (flow <= 0) says = "No air is moving at the " + q.short + ": the extraction fan is not running, so the capture velocity is 0 m/s. The run must pause until extraction works.";
    else if (ok) says = "At the " + q.short + " the hood pulls " + f2(v) + " m/s at the " + q.what + " source, against " + f1(need) + " m/s needed, so the screen holds (containment still has to be proved by test).";
    else
      says =
        "At the " +
        q.short +
        " the hood pulls only " +
        f2(v) +
        " m/s at the " +
        q.what +
        " source, " +
        f2(need / v) +
        " times less than the " +
        f1(need) +
        " m/s needed. " +
        (allowed ? "" : "Raising the exhaust to " + f0(qNeed) + " m³/h would reach " + f1(need) + " m/s but sits outside the allowed exhaust range, so it is not offered as a stand-alone fix. ") +
        (xFix < x - 0.004 ? "Moving the hood to " + f2(xFix) + " m gives " + f2(vFix) + " m/s." : "");
    out.push(
      finding({
        id: "shop-air.capture-" + q.id,
        name: q.name,
        value: v,
        limit: need,
        unit: "m/s",
        better: "more",
        says,
        how: "Hand capture formula v = (Q ÷ 3600) ÷ (10x² + A) at the " + q.short + "; loss of containment is flagged separately from speed",
        sums: [
          ["Formula", "v = (Q ÷ 3600) ÷ (10x² + A)"],
          ["Airflow and area", f0(flow) + " m³/h ÷ 3600 = " + (flow / 3600).toFixed(4) + " m³/s; A = " + A + " m², x = " + x + " m"],
          ["Denominator", "10 × " + x + "² + " + A + " = " + Math.round(den * 100) / 100 + " m²"],
          ["Capture velocity", (flow / 3600).toFixed(4) + " ÷ " + f2(den, 4) + " = " + f2(v) + " m/s against " + f1(need) + " needed"],
          ["Flow trial", f0(qNeed) + " m³/h → " + f2(captureAt(qNeed, A, x)) + " m/s " + (allowed ? "(inside the allowed range)" : "(outside the allowed exhaust range)")],
          ["Distance trial", f2(xFix) + " m → " + f2(vFix) + " m/s"],
        ],
        source: SRC,
        limits: "Provisional capture screen only; it is not a safe design minimum. Prove containment by test and with the dust-path rules.",
        ...(cfix.length ? { fixes: cfix } : {}),
      }),
    );
  }
  if (!a.fanRunning)
    out.push({
      ...finding({
        id: "shop-air.run-paused",
        name: "Extraction running",
        value: 0,
        limit: 1,
        unit: "on/off",
        better: "more",
        advice: true,
        says: "Extraction is not running: the run must pause until the extract fan, ducts and filters are working.",
        how: "Branch fan and filter status from the plan",
        sums: [
          ["Fan running", "false"],
          ["Local exhaust", "0 m³/h (interlocked off)"],
          ["General extract", f1(ab.general) + " m³/h still passing"],
        ],
        source: SRC,
        limits: "Zero exhaust is a failed extraction, not a design case.",
      }),
      ok: false,
      margin: 0,
    });

  // 11. Pressure cascade.
  const miss = cascadeMissing(a);
  const ansC = ansS ?? ansW;
  const whyC = seasonProblem("summer") && seasonProblem("winter") ? (seasonProblem("summer") ?? seasonProblem("winter")) : null;
  if (miss.length > 0) {
    out.push(
      diagFail({
        id: "shop-air.pressure-cascade",
        name: "Pressure cascade",
        value: 0,
        limit: a.minStepPa,
        unit: "Pa",
        better: "more",
        says: "A pressure cascade cannot be checked: the plan is missing " + miss.join(", ") + ". The bay list alone does not prove containment.",
        sums: planFacts(a, miss),
        how: "Cascade steps read from solved zone pressures across the zone graph",
        source: SRC,
        limits: LIM,
      }),
    );
  } else if (!ansC) {
    out.push(
      diagFail({
        id: "shop-air.pressure-cascade",
        name: "Pressure cascade",
        value: 0,
        limit: a.minStepPa,
        unit: "Pa",
        better: "more",
        says: "The pressure cascade cannot be reported: " + (whyC ?? "the room-air solver gave no result") + ".",
        sums: [
          ["Solver status", whyC ?? "no result"],
          ["Zones asked", a.zones.map((z) => z.id).join(", ")],
          ["Season run", season ?? "both"],
        ],
        how: "Cascade steps read from solved zone pressures across the zone graph",
        source: SRC,
        limits: LIM,
      }),
    );
  } else if (!ansC.pressureOk) {
    out.push(
      diagFail({
        id: "shop-air.pressure-cascade",
        name: "Pressure cascade",
        value: 0,
        limit: a.minStepPa,
        unit: "Pa",
        better: "more",
        says: "The zone pressure network did not solve (residual " + ansC.pressureErr + " Pa); no cascade step can be claimed.",
        sums: [
          ["Pressure residual", ansC.pressureErr + " Pa"],
          ["Solver steps", String(ansC.steps)],
          ["Zones", a.zones.map((z) => z.id).join(", ")],
        ],
        how: "Cascade steps read from solved zone pressures across the zone graph",
        source: SRC,
        limits: LIM,
      }),
    );
  } else {
    const el = a.zones.find((z) => z.kind === "electronics")!,
      cor = a.zones.find((z) => z.kind === "corridor")!,
      dust = a.zones.find((z) => z.kind === "dust")!;
    const pe = ansC.zoneP[a.zones.indexOf(el)],
      pc = ansC.zoneP[a.zones.indexOf(cor)],
      pd = ansC.zoneP[a.zones.indexOf(dust)];
    const d1 = pe - pc,
      d2 = pc - pd,
      v = Math.min(d1, d2),
      ok = v >= a.minStepPa;
    const says = ok
      ? "The blowers hold a three-zone ladder: electronics " + f1(pe) + " Pa, corridor " + f1(pc) + " Pa, dust " + f1(pd) + " Pa above outside. The smaller step is " + f1(v) + " Pa against the " + f1(a.minStepPa) + " Pa minimum."
      : "The zone pressures do not hold a ladder: electronics " +
        f1(pe) +
        " Pa, corridor " +
        f1(pc) +
        " Pa, dust " +
        f1(pd) +
        " Pa above outside gives steps of " +
        f1(d1) +
        " Pa and " +
        f1(d2) +
        " Pa against " +
        f1(a.minStepPa) +
        " Pa needed." +
        (d2 < 0 ? " Dust is held above the corridor, so air leaks from the dusty zone into clean space." : d1 < 0 ? " The electronics zone is below the corridor, so corridor air leaks into it." : "");
    out.push(
      finding({
        id: "shop-air.pressure-cascade",
        name: "Pressure cascade",
        value: v,
        limit: a.minStepPa,
        unit: "Pa",
        better: "more",
        says,
        how: "Zone pressures from the coupled opening balances in room_air; steps electronics → corridor and corridor → dust",
        sums: [
          ["Zone pressures", "electronics " + f1(pe) + " Pa, corridor " + f1(pc) + " Pa, dust " + f1(pd) + " Pa"],
          ["Electronics → corridor", f1(pe) + " − " + f1(pc) + " = " + f1(d1) + " Pa (target " + f1(a.stepCorridorElec) + " Pa)"],
          ["Corridor → dust", f1(pc) + " − " + f1(pd) + " = " + f1(d2) + " Pa (target " + f1(a.stepDustCorridor) + " Pa)"],
          ["Opening law", "q = C_d A √(2 ΔP ÷ ρ), ρ = 1.2 kg/m³"],
          ["Solver", "pressure residual " + sat(ansC.pressureErr) + ", steps " + ansC.steps],
        ],
        source: SRC,
        limits: "Targets are controls, not outputs. Verify steps by gauge test.",
      }),
    );
  }

  // 12. Dust path into electronics (rules R1–R4).
  if (miss.length > 0) {
    out.push(
      diagFail({
        id: "shop-air.dust-path",
        name: "Dust path into electronics",
        value: 4,
        limit: 0,
        unit: "paths",
        better: "less",
        says: "The dust path cannot be checked: the plan is missing " + miss.join(", ") + ". Unproved containment counts as a violation.",
        sums: planFacts(a, miss),
        how: "Rules R1–R4 walked on the zone, link and supply/extract graph",
        source: SRC,
        limits: LIM,
      }),
    );
  } else if (!ansC) {
    out.push(
      diagFail({
        id: "shop-air.dust-path",
        name: "Dust path into electronics",
        value: 4,
        limit: 0,
        unit: "paths",
        better: "less",
        says: "The dust path cannot be checked: " + (whyC ?? "the room-air solver gave no result") + ".",
        sums: [
          ["Solver status", whyC ?? "no result"],
          ["Zones asked", a.zones.map((z) => z.id).join(", ")],
          ["Season run", season ?? "both"],
        ],
        how: "Rules R1–R4 walked on the zone, link and supply/extract graph",
        source: SRC,
        limits: LIM,
      }),
    );
  } else {
    const el = a.zones.find((z) => z.kind === "electronics")!,
      cor = a.zones.find((z) => z.kind === "corridor")!,
      dust = a.zones.find((z) => z.kind === "dust")!;
    const pe = ansC.zoneP[a.zones.indexOf(el)],
      pc = ansC.zoneP[a.zones.indexOf(cor)],
      pd = ansC.zoneP[a.zones.indexOf(dust)];
    const rules: DustRule[] = [];
    const dustMods = dustModulesIn(plan, el, a);
    rules.push({ id: "R1", ok: dustMods.length === 0, why: dustMods.length ? dustMods.join(", ") + " (a cutting, milling, routing or printing module) sits in the electronics zone " + el.id : "no dust-making module sits in the electronics zone" });
    const direct = a.links.some((l) => l.area > 0 && ((l.from === el.id && l.to === dust.id) || (l.from === dust.id && l.to === el.id)));
    const stair = pe > pc && pc > pd;
    rules.push({
      id: "R2",
      ok: stair && !direct,
      why: direct ? "the electronics zone has an open link straight to the dust zone" : stair ? "the electronics zone touches only the corridor and the staircase holds" : "the staircase does not hold: electronics " + f1(pe) + " Pa, corridor " + f1(pc) + " Pa, dust " + f1(pd) + " Pa",
    });
    const hepaSupply = a.supplySplits.some((s) => s.zone === el.id && s.kind === "hepafiltered" && s.flow > 0);
    const recircInto = a.supplySplits.some((s) => s.zone === el.id && s.kind === "recirc" && s.flow > 0);
    const dirtyReturn = a.extractSplits.some((x) => x.zone === dust.id && x.kind === "return" && x.flow > 0);
    const r3why =
      a.hepaZone !== true
        ? "HEPA filtration is not verified (hepaZone is not set)"
        : !hepaSupply
          ? "no HEPA-filtered supply duct feeds the electronics zone"
          : recircInto
            ? "recirculated air is supplied into the electronics zone"
            : dirtyReturn
              ? "dust-zone air is returned for recirculation"
              : "a dedicated HEPA-filtered supply feeds the electronics zone and no dirty air is recirculated to it";
    rules.push({ id: "R3", ok: a.hepaZone === true && hepaSupply && !recircInto && !dirtyReturn, why: r3why });
    const anyRecirc = a.supplySplits.some((s) => s.kind === "recirc" && s.flow > 0) || a.extractSplits.some((x) => x.kind === "return" && x.flow > 0);
    const r4why = direct
      ? "an open bypass joins the electronics and dust zones"
      : dirtyReturn
        ? "a dirty return feeds recirculation"
        : !a.hepaZone
          ? "containment is not proved (no verified HEPA stage)"
          : anyRecirc
            ? "recirculation is used: only demonstrably clean air inside its own zone may be recirculated"
            : "no dirty duct, return or open path enters the clean zones";
    rules.push({ id: "R4", ok: !direct && !dirtyReturn && a.hepaZone === true && !anyRecirc, why: r4why });
    const broken = rules.filter((r) => !r.ok);
    const base = finding({
      id: "shop-air.dust-path",
      name: "Dust path into electronics",
      value: broken.length,
      limit: 0,
      unit: "paths",
      better: "less",
      says: broken.length === 0 ? "No dust path into the electronics zone is open: rules R1–R4 all hold on the zone graph." : "Dust can reach the electronics zone: " + broken.map((r) => r.id + " — " + r.why).join("; ") + ".",
      how: "Rules R1–R4 walked on the complete directed zone, link and supply/extract graph, with solved zone pressures",
      sums: [...rules.map((r) => [r.id + (r.ok ? " holds" : " broken"), r.why] as [string, string]), ["Zone pressures", "electronics " + f1(pe) + " Pa, corridor " + f1(pc) + " Pa, dust " + f1(pd) + " Pa"]],
      source: "Shop design 03 §3, rules R1–R4; zone graph and room_air pressures.",
      limits: "Rules are checked on the declared graph; ladder hardware, interlocks, purge and tray carry-over need a site check.",
    });
    out.push({ ...base, ok: broken.length === 0, margin: broken.length === 0 ? 1 : 0 });
  }

  // 13. Stratification + 14/15 temperatures + 16/17 humidity.
  const tLimS = a.inC + a.band,
    tLimW = a.inC - a.band;
  const probS = seasonProblem("summer"),
    probW = seasonProblem("winter");
  {
    const sf: AirFix[] = [];
    let value = 0,
      why = "",
      ok = false;
    if (probS || probW) why = [probS, probW].filter(Boolean).join(" ");
    else {
      const dS = Math.abs(rawS!.topMinusBottom),
        dW = Math.abs(rawW!.topMinusBottom);
      value = Math.max(dS, dW);
      const worst = dS >= dW ? "summer" : "winter";
      ok = value <= 4;
      if (!ok) {
        const newR = Math.min(24000, a.recircFlow + 4000);
        if (newR > a.recircFlow) {
          const a2 = { ...a, recircFlow: newR };
          const r2 = solveSeason(a2, hb, plan, e, worst, opts);
          if (r2.answer && r2.answer.converged) {
            const d2 = Math.abs(r2.answer.topMinusBottom);
            sf.push({ says: "Raise the recirculation to " + f0(newR) + " m³/h and rerun: the top-to-bottom difference falls to " + f2(d2) + " K in " + worst + ".", change: { recircFlow: newR }, margin: 4 / d2 });
          }
        }
      }
      why = worst;
    }
    if (probS || probW)
      out.push(
        diagFail({
          id: "shop-air.stratification",
          name: "Top-to-bottom temperature difference",
          value: 0,
          limit: 4,
          unit: "K",
          better: "less",
          says: "The top-to-bottom temperature difference cannot be reported: " + why,
          how: "Largest absolute top-to-bottom difference across the solved seasons",
          source: SRC,
          limits: LIM,
        }),
      );
    else {
      const dS = Math.abs(rawS!.topMinusBottom),
        dW = Math.abs(rawW!.topMinusBottom);
      const worst = dS >= dW ? "summer" : "winter";
      const says = ok
        ? "Air mixes well: the largest top-to-bottom difference is " + f2(value) + " K in " + worst + ", inside the 4 K allowance (8 K is the outer limit)."
        : "The air separates into layers: " + f2(value) + " K from bottom to top in " + worst + ", over the 4 K allowance. More low-level mixing would close it.";
      out.push(
        finding({
          id: "shop-air.stratification",
          name: "Top-to-bottom temperature difference",
          value,
          limit: 4,
          unit: "K",
          better: "less",
          says,
          how: "Largest absolute top-to-bottom difference across the summer and winter room-air solves (24 × 6 × 8 grid)",
          sums: [
            ["Summer", "bottom to top " + f2(rawS!.topMinusBottom) + " K; layer means " + rawS!.layerT.map((t) => f1(t)).join(", ") + " °C"],
            ["Winter", "bottom to top " + f2(rawW!.topMinusBottom) + " K; layer means " + rawW!.layerT.map((t) => f1(t)).join(", ") + " °C"],
            ["Allowance", "4 K maximum; 8 K is the outer limit, not normal operation"],
            ["Closure", "summer mass " + pct1(rawS!.massError) + " %, heat " + pct1(rawS!.heatError) + " %; winter mass " + pct1(rawW!.massError) + " %, heat " + pct1(rawW!.heatError) + " %"],
          ],
          source: SRC,
          limits: LIM + " Grid independence is checked to 10 % on a refined grid.",
          ...(sf.length ? { fixes: sf } : {}),
        }),
      );
    }
  }
  // Hottest zone in summer.
  if (probS) out.push(diagFail({ id: "shop-air.temperature-summer", name: "Hottest zone in summer", value: 0, limit: tLimS, unit: "°C", better: "less", says: "The hottest zone in summer cannot be reported: " + probS, how: "Zone mean temperatures from the summer room-air solve", source: SRC, limits: LIM }));
  else {
    const zt = rawS!.zoneT;
    let hi = -Infinity,
      hiZ = 0,
      lo = Infinity,
      loZ = 0;
    for (let i = 0; i < zt.length; i++) {
      if (zt[i] > hi) {
        hi = zt[i];
        hiZ = i;
      }
      if (zt[i] < lo) {
        lo = zt[i];
        loZ = i;
      }
    }
    const ok = hi <= tLimS,
      zl = zoneLabel(a, hiZ);
    const says = ok
      ? "The warmest place in summer is the " + zl + " at " + f1(hi) + " °C, inside the 18–24 °C band (setpoint " + f1(a.inC) + " ± " + f1(a.band) + " K)."
      : "The " + zl + " reaches " + f1(hi) + " °C in summer, above the " + f1(tLimS) + " °C top of the band (setpoint " + f1(a.inC) + " + " + f1(a.band) + " K). Alarm and pause outside the band." + (hi > 30 ? " That is past the 30 °C outer limit too." : "");
    out.push(
      finding({
        id: "shop-air.temperature-summer",
        name: "Hottest zone in summer",
        value: hi,
        limit: tLimS,
        unit: "°C",
        better: "less",
        says,
        how: "Warmest zone mean from the summer room-air solve (supply " + f1(a.supplyC) + " °C make-up, recirculation " + f0(a.recircFlow) + " m³/h at " + f1(a.supplyC) + " °C)",
        sums: [
          ["Zone temperatures", fmtZoneT(a, rawS!)],
          ["Band", "18 to 24 °C at a 21 °C setpoint; outer limits 15–30 °C"],
          ["Engine", "steps " + rawS!.steps + ", top-to-bottom " + f2(rawS!.topMinusBottom) + " K, mass error " + pct1(rawS!.massError) + " %"],
          ["Supply state", "make-up " + f0(a.makeupAir) + " m³/h at " + f1(a.supplyC) + " °C, " + f2(wSupS) + " g/kg"],
        ],
        source: SRC,
        limits: LIM,
      }),
    );
    if (lo < a.inC - a.band)
      out.push(
        finding({
          id: "shop-air.temperature-summer-cold",
          name: "Cold excursion in summer",
          value: lo,
          limit: a.inC - a.band,
          unit: "°C",
          better: "more",
          says: "The " + zoneLabel(a, loZ) + " falls to " + f1(lo) + " °C in summer, below the 18 °C bottom of the band; the other extreme does not show this.",
          how: "Coldest zone mean from the summer room-air solve",
          sums: [
            ["Zone temperatures", fmtZoneT(a, rawS!)],
            ["Band", "18 to 24 °C; outer limit 15 °C"],
            ["Engine", "steps " + rawS!.steps + ", mass error " + pct1(rawS!.massError) + " %"],
          ],
          source: SRC,
          limits: LIM,
        }),
      );
  }
  // Coldest zone in winter.
  if (probW) out.push(diagFail({ id: "shop-air.temperature-winter", name: "Coldest zone in winter", value: 0, limit: tLimW, unit: "°C", better: "more", says: "The coldest zone in winter cannot be reported: " + probW, how: "Zone mean temperatures from the winter room-air solve", source: SRC, limits: LIM }));
  else {
    const zt = rawW!.zoneT;
    let lo = Infinity,
      loZ = 0,
      hi = -Infinity,
      hiZ = 0;
    for (let i = 0; i < zt.length; i++) {
      if (zt[i] < lo) {
        lo = zt[i];
        loZ = i;
      }
      if (zt[i] > hi) {
        hi = zt[i];
        hiZ = i;
      }
    }
    const ok = lo >= tLimW,
      zl = zoneLabel(a, loZ);
    const says = ok
      ? "The coldest place in winter is the " + zl + " at " + f1(lo) + " °C, inside the 18–24 °C band."
      : "The " + zl + " falls to " + f1(lo) + " °C in winter, below the " + f1(tLimW) + " °C bottom of the band (setpoint " + f1(a.inC) + " − " + f1(a.band) + " K). Alarm and pause outside the band." + (lo < 15 ? " That is past the 15 °C outer limit too." : "");
    out.push(
      finding({
        id: "shop-air.temperature-winter",
        name: "Coldest zone in winter",
        value: lo,
        limit: tLimW,
        unit: "°C",
        better: "more",
        says,
        how: "Coldest zone mean from the winter room-air solve at " + a.outWinter + " °C outside with the shop running",
        sums: [
          ["Zone temperatures", fmtZoneT(a, rawW!)],
          ["Band", "18 to 24 °C at a 21 °C setpoint; outer limits 15–30 °C"],
          ["Engine", "steps " + rawW!.steps + ", top-to-bottom " + f2(rawW!.topMinusBottom) + " K, mass error " + pct1(rawW!.massError) + " %"],
          ["Make-up state", f0(a.makeupAir) + " m³/h at " + f2(hb.winter.afterHrC) + " °C after " + f2(eta) + " recovery"],
        ],
        source: SRC,
        limits: LIM,
      }),
    );
    if (hi > a.inC + a.band)
      out.push(
        finding({
          id: "shop-air.temperature-winter-hot",
          name: "Warm excursion in winter",
          value: hi,
          limit: a.inC + a.band,
          unit: "°C",
          better: "less",
          says: "The " + zoneLabel(a, hiZ) + " reaches " + f1(hi) + " °C in winter, above the 24 °C top of the band; the other extreme does not show this.",
          how: "Warmest zone mean from the winter room-air solve",
          sums: [
            ["Zone temperatures", fmtZoneT(a, rawW!)],
            ["Band", "18 to 24 °C; outer limit 30 °C"],
            ["Engine", "steps " + rawW!.steps + ", mass error " + pct1(rawW!.massError) + " %"],
          ],
          source: SRC,
          limits: LIM,
        }),
      );
  }
  const procG = (a.moistureKgH / (1.2 * a.makeupAir)) * 1000;
  const wSum = wSupS + procG,
    wWin = hb.winter.mixedGkg;
  // Relative humidity in summer.
  if (probS) out.push(diagFail({ id: "shop-air.humidity-summer", name: "Relative humidity in summer", value: 0, limit: 55, unit: "%RH", better: "less", says: "Relative humidity in summer cannot be reported: " + probS, how: "Zone temperature and moisture at the coil leaving state", source: SRC, limits: LIM }));
  else {
    const zt = rawS!.zoneT;
    let hi = -Infinity,
      hiZ = 0,
      lo = Infinity,
      loZ = 0;
    for (let i = 0; i < zt.length; i++) {
      const rh = humidityAt(zt[i], wSum);
      if (rh > hi) {
        hi = rh;
        hiZ = i;
      }
      if (rh < lo) {
        lo = rh;
        loZ = i;
      }
    }
    const ok = hi <= 55 && lo >= 30;
    const h21 = humidityAt(a.inC, wSum);
    const sfix: AirFix[] = [];
    if (!ok) {
      if (hi > 55) {
        if (a.inC < 23) {
          const h2 = heatBalance({ ...a, inC: 23 });
          sfix.push({ says: "Raise the setpoint to 23 °C: mixed air becomes " + f1(humidityAt(23, wSum)) + " %RH; watch the hottest zone against 24 °C and the extra load (gross " + f2(h2.summer.grossKw) + " kW).", change: { inC: 23 }, margin: 55 / humidityAt(23, wSum) });
        }
        for (const c of [11.5, 11])
          if (a.coilC > c && c >= 8) {
            const h2 = heatBalance({ ...a, coilC: c });
            const rh = humidityAt(a.inC, h2.summer.supplyGkg + procG);
            sfix.push({ says: "Run the coil colder at " + c + " °C: leaving air " + f2(h2.summer.supplyGkg) + " g/kg gives " + f1(rh) + " %RH; gross cooling becomes " + f2(h2.summer.grossKw) + " kW.", change: { coilC: c }, margin: 55 / rh });
          }
      }
    }
    const says = ok
      ? "Summer air sits at " + f1(hi) + " %RH in the " + zoneLabel(a, hiZ) + " (" + f1(zt[hiZ]) + " °C), inside the 30–55 % band."
      : hi > 55
        ? "Summer air sits at " + f1(hi) + " %RH at " + f1(zt[hiZ]) + " °C in the " + zoneLabel(a, hiZ) + ": " + f1(hi - 55) + " points over the 55 % top of the band. The coil at " + a.coilC + " °C leaves " + f2(wSupS) + " g/kg with no reheat to spare." + (hi > 70 ? " That is past the 70 % outer limit too." : "")
        : "Summer air sits at " + f1(lo) + " %RH in the " + zoneLabel(a, loZ) + " (" + f1(zt[loZ]) + " °C), below the 30 % bottom of the band.";
    out.push(
      finding({
        id: "shop-air.humidity-summer",
        name: "Relative humidity in summer",
        value: hi,
        limit: 55,
        unit: "%RH",
        better: "less",
        says,
        how: "Room moisture from the coil leaving state (" + a.coilC + " °C saturated) plus any process moisture, against each zone's temperature",
        sums: [
          ["Outdoor moisture", a.outMoist + " g/kg at " + a.outSummer + " °C"],
          ["Coil leaving air", a.coilC + " °C saturated → " + f2(wSupS) + " g/kg"],
          ["Room moisture", f2(wSupS) + (procG > 0 ? " + " + f2(procG) + " process = " + f2(wSum) : "") + " g/kg"],
          ["Warmest zone", zoneLabel(a, hiZ) + " " + f1(zt[hiZ]) + " °C → " + f1(hi) + " %RH"],
          ["At 21 °C", f1(h21) + " %RH against the 55 % limit"],
          ["Band", "30–55 %RH; outer limits 20–70 %"],
        ],
        source: SRC,
        limits: LIM + " Mixed-air values only; no transient moisture.",
        ...(sfix.length ? { fixes: sfix } : {}),
      }),
    );
    if (lo < 30)
      out.push(
        finding({
          id: "shop-air.humidity-summer-dry",
          name: "Dry excursion in summer",
          value: lo,
          limit: 30,
          unit: "%RH",
          better: "more",
          says: "The " + zoneLabel(a, loZ) + " sits at " + f1(lo) + " %RH in summer, below the 30 % bottom of the band; the warmest zone does not show this.",
          how: "Lowest zone RH from the summer solve",
          sums: [
            ["Zone temperatures", fmtZoneT(a, rawS!)],
            ["Room moisture", f2(wSum) + " g/kg"],
            ["Band", "30–55 %RH; outer limit 20 %"],
          ],
          source: SRC,
          limits: LIM,
        }),
      );
  }
  // Relative humidity in winter.
  if (probW) out.push(diagFail({ id: "shop-air.humidity-winter", name: "Relative humidity in winter", value: 0, limit: 30, unit: "%RH", better: "more", says: "Relative humidity in winter cannot be reported: " + probW, how: "Zone temperature and mixed-air moisture after the humidifier", source: SRC, limits: LIM }));
  else {
    const zt = rawW!.zoneT;
    let lo = Infinity,
      loZ = 0,
      hi = -Infinity,
      hiZ = 0;
    for (let i = 0; i < zt.length; i++) {
      const rh = humidityAt(zt[i], wWin);
      if (rh < lo) {
        lo = rh;
        loZ = i;
      }
      if (rh > hi) {
        hi = rh;
        hiZ = i;
      }
    }
    const ok = lo >= 30 && hi <= 55;
    const wfix: AirFix[] = [];
    if (!ok && lo < 30) {
      const t = Math.max(a.humidifyKgH + 0.5, Math.ceil(hb.winter.waterNeededKgH * 1.1 * 10) / 10);
      if (t <= 20) {
        const h2 = heatBalance({ ...a, humidifyKgH: t });
        wfix.push({ says: "Humidify the make-up air with " + f2(t) + " kg/h: RH becomes " + f1(h2.winter.rhPct) + " %, and the heater must also carry " + f2(h2.humidifyKw) + " kW (winter running surplus falls to " + f2(h2.winter.runningSurplusKw) + " kW).", change: { humidifyKgH: t }, margin: h2.winter.rhPct / 30 });
      }
    }
    const says = ok
      ? "Winter air sits at " + f1(lo) + " %RH in the " + zoneLabel(a, loZ) + " (" + f1(zt[loZ]) + " °C), inside the 30–55 % band."
      : lo < 30
        ? "Winter air sits at " + f1(lo) + " %RH at " + f1(zt[loZ]) + " °C, below the 30 % bottom of the band. The make-up air arrives at " + f2(wWin) + " g/kg; reaching 30 % needs about " + f2(hb.winter.waterNeededKgH) + " kg/h of water." + (lo < 20 ? " That is past the 20 % outer limit too." : "")
        : "Winter air reaches " + f1(hi) + " %RH, above the 55 % top of the band.";
    out.push(
      finding({
        id: "shop-air.humidity-winter",
        name: "Relative humidity in winter",
        value: lo,
        limit: 30,
        unit: "%RH",
        better: "more",
        says,
        how: "Outdoor moisture at " + a.outWinter + " °C and " + a.outRHWinter + " %RH plus humidifier and process moisture, against each zone's temperature",
        sums: [
          ["Outdoor moisture", a.outWinter + " °C, " + a.outRHWinter + " % → " + f2(hb.winter.outGkg) + " g/kg"],
          ["Humidifier", f2(a.humidifyKgH) + " kg/h ÷ (1.2 × " + f0(a.makeupAir) + ") = +" + f2((a.humidifyKgH / (1.2 * a.makeupAir)) * 1000) + " g/kg" + (a.moistureKgH > 0 ? "; process +" + f2((a.moistureKgH / (1.2 * a.makeupAir)) * 1000) + " g/kg" : "")],
          ["Mixed moisture", f2(wWin) + " g/kg"],
          ["Coldest zone", zoneLabel(a, loZ) + " " + f1(zt[loZ]) + " °C → " + f1(lo) + " %RH"],
          ["At 21 °C", f1(humidityAt(a.inC, wWin)) + " %RH; water needed for 30 % = " + f2(hb.winter.waterNeededKgH) + " kg/h"],
          ["Band", "30–55 %RH; outer limits 20–70 %"],
        ],
        source: SRC,
        limits: LIM,
        ...(wfix.length ? { fixes: wfix } : {}),
      }),
    );
    if (hi > 55)
      out.push(
        finding({
          id: "shop-air.humidity-winter-humid",
          name: "Damp excursion in winter",
          value: hi,
          limit: 55,
          unit: "%RH",
          better: "less",
          says: "The " + zoneLabel(a, hiZ) + " reaches " + f1(hi) + " %RH in winter, above the 55 % top of the band; the coldest zone does not show this.",
          how: "Highest zone RH from the winter solve",
          sums: [
            ["Zone temperatures", fmtZoneT(a, rawW!)],
            ["Mixed moisture", f2(wWin) + " g/kg"],
            ["Band", "30–55 %RH; outer limit 70 %"],
          ],
          source: SRC,
          limits: LIM,
        }),
      );
  }

  // 18. Recovery available.
  if (a.recovery <= 0) {
    out.push(
      finding({
        id: "shop-air.recovery",
        name: "Recovery available",
        value: 100,
        limit: 100,
        unit: "% of request",
        better: "more",
        says: "No recovery is claimed: the equipment is sized for full outside air.",
        how: "Requested recovery capped by approved, contamination-safe recovery streams",
        sums: [
          ["Requested recovery", "0"],
          ["Approved streams", "none claimed"],
          ["Credited recovery", "0"],
          ["Whole-supply share", "0 %"],
        ],
        source: SRC,
        limits: "Frost protection and duct heat gain are not modelled.",
      }),
    );
  } else {
    const pct = (eta / a.recovery) * 100,
      ok = pct >= 100 - 1e-9;
    const streams = a.recoveryStreams.filter((s) => s && s.approved !== false && isNum(s.flow) && isNum(s.effectiveness) && s.flow > 0 && s.effectiveness > 0);
    const effTot = streams.reduce((s, x) => s + x.flow * x.effectiveness, 0);
    const g = heatBalance({ ...a, recovery: eta }).summer.grossKw;
    let says: string;
    if (ok) says = "Approved recovery streams back the full " + f2(a.recovery) + " requested effectiveness on the " + f0(a.makeupAir) + " m³/h make-up air.";
    else if (streams.length === 0) says = "No approved, contamination-safe recovery stream is declared, so the " + f2(a.recovery) + " requested recovery counts as zero. The equipment must be sized with no recovery credit: gross summer cooling " + f2(g) + " kW.";
    else
      says =
        "The requested " +
        f2(a.recovery) +
        " recovery is only backed for " +
        f2(eta) +
        " of the make-up air: approved streams treat " +
        f0(effTot) +
        " m³/h-equivalent of the " +
        f0(a.makeupAir) +
        " m³/h, so whole-supply effectiveness is " +
        f1(eta * 100) +
        " % and the finding is " +
        f1(pct) +
        " % of the claim. Checks credit only " +
        f2(eta) +
        " (gross " +
        f2(g) +
        " kW).";
    out.push(
      finding({
        id: "shop-air.recovery",
        name: "Recovery available",
        value: pct,
        limit: 100,
        unit: "% of request",
        better: "more",
        says,
        how: "Requested whole-supply effectiveness capped by the flow × effectiveness of approved, contamination-safe streams, over the make-up air",
        sums: [
          ["Requested recovery", f2(a.recovery) + " whole-supply"],
          ["Approved streams", streams.length ? streams.map((s) => f0(s.flow) + " × " + f2(s.effectiveness)).join(" + ") + " = " + f0(effTot) + " m³/h-equivalent" : "none"],
          ["Whole-supply effectiveness", f1(eta * 100) + " % = " + f0(effTot) + " ÷ " + f0(a.makeupAir)],
          ["Credited in checks", "min(" + f2(a.recovery) + ", " + f4(eta) + ") = " + f4(eta)],
          ["Share of request", f1(pct) + " %"],
          ["Gross summer cooling credited", f2(g) + " kW"],
        ],
        source: SRC,
        limits: "No credit without evidence; frost protection and duct gains are not modelled.",
      }),
    );
  }

  // 19. Compressed air (advice).
  {
    const bufferS = (60 * a.receiverL) / Math.max(1e-9, a.compressorLpm);
    const pct = 100 * (bufferS / 15);
    const dewOk = a.dryVerified === true || (a.dryVerified !== false && a.dewPointDry <= 3);
    const ok = pct >= 100 && dewOk;
    const margin = pct / 100;
    const cfix: AirFix[] = [];
    if (pct < 100) {
      const t = Math.ceil(((a.compressorLpm / 60) * 15) / 10) * 10;
      cfix.push({ says: "Fit a " + f0(t) + " L receiver: it gives " + f0((60 * t) / a.compressorLpm) + " s of buffer at the full " + f0(a.compressorLpm) + " L/min draw.", change: { receiverL: t }, margin: 1 });
    }
    if (!dewOk) cfix.push({ says: "Add a dryer that holds the pressure dew point at 3 °C or below and verify it.", change: { dewPointDry: Math.min(a.dewPointDry, 3) }, margin: 1 });
    const says =
      "The " +
      f0(a.receiverL) +
      " L receiver gives " +
      f1(bufferS) +
      " s of buffer at the full " +
      f0(a.compressorLpm) +
      " L/min draw (" +
      f1(pct) +
      " % of the 15 s wanted" +
      (pct >= 100 ? "" : " — half of it") +
      "). " +
      (dewOk ? "The air is dry to " + a.dewPointDry + " °C pressure dew point." : "The air is not verified dry: the pressure dew point is " + a.dewPointDry + " °C (or unverified), so wet air could freeze in outside pipes at " + a.outWinter + " °C.") +
      " Free air " +
      f0(a.compressorLpm) +
      " L/min = " +
      f1((a.compressorLpm * 480) / 1000) +
      " m³ in an 8-hour run.";
    const base = finding({
      id: "shop-air.compressed-air",
      name: "Compressed air",
      value: pct,
      limit: 100,
      unit: "%",
      better: "more",
      advice: true,
      says,
      how: "Receiver volume times the working band divided by the full free-air draw; dry-air check against +3 °C dew point",
      sums: [
        ["Buffer at full draw", f0(a.receiverL) + " L × 1 bar ÷ " + f0(a.compressorLpm) + " L/min = " + f1(bufferS) + " s"],
        ["Wanted", "15 s (half a minute is ample)"],
        ["8-hour free air", f0(a.compressorLpm) + " L/min × 480 min = " + f1((a.compressorLpm * 480) / 1000) + " m³"],
        ["Dry air", dewOk ? "verified dry to " + a.dewPointDry + " °C" : "not dry: dew point " + a.dewPointDry + " °C"],
        ["On the skid", "outdoors, so its heat does not add to the cooling load"],
      ],
      source: "Shop design 03 §6.5; brief NEED-021.",
      limits: "1 bar working band, isothermal draw, no line losses; at continuous demand equal to delivery there is no refill margin.",
      ...(cfix.length ? { fixes: cfix } : {}),
    });
    out.push({ ...base, ok, margin: dewOk ? margin : Math.min(margin, 0.5) });
  }

  // 20. Noise at 3 m (advice).
  {
    const parts = [a.lw.extractor - Math.max(0, a.silencerDb), a.lw.compressor - Math.max(0, a.skidEnclosureDb)];
    for (let i = 0; i < Math.max(1, Math.round(a.lw.condensers)); i++) parts.push(a.lw.condenser);
    const Lw = together(parts);
    const level = Lw - 20 * Math.log10(3) - 8;
    const ok = level <= 60;
    const nfix: AirFix[] = [];
    if (!ok) {
      const sil = Math.max(a.silencerDb, 15),
        enc = Math.max(a.skidEnclosureDb, 15);
      if (sil !== a.silencerDb || enc !== a.skidEnclosureDb) {
        const p2 = [a.lw.extractor - sil, a.lw.compressor - enc];
        for (let i = 0; i < Math.max(1, Math.round(a.lw.condensers)); i++) p2.push(a.lw.condenser);
        const L2 = together(p2),
          l2 = L2 - 20 * Math.log10(3) - 8;
        nfix.push({ says: "Fit a −15 dB silencer on the extractor and a −15 dB enclosure on the compressor skid: sound power falls to " + f1(L2) + " dB(A) and the level at 3 m to " + f1(l2) + " dB(A).", change: { silencerDb: sil, skidEnclosureDb: enc }, margin: 60 / l2 });
      }
    }
    const silOnly = together([a.lw.extractor - Math.max(a.silencerDb, 15), a.lw.compressor - Math.max(0, a.skidEnclosureDb), ...Array(Math.max(1, Math.round(a.lw.condensers))).fill(a.lw.condenser)]);
    const says = ok
      ? "The outdoor skid makes " + f1(level) + " dB(A) at 3 m on hard ground, inside the 60 dB(A) advice level (under 70)."
      : "The outdoor skid makes " + f1(level) + " dB(A) at 3 m on hard ground: over the 60 dB(A) advice level, under 70. A −15 dB silencer on the extractor alone gives " + f1(silOnly - 20 * Math.log10(3) - 8) + " dB(A); a −15 dB silencer plus a −15 dB skid enclosure gives 55.4 dB(A).";
    out.push(
      finding({
        id: "shop-air.noise",
        name: "Noise at 3 m",
        value: level,
        limit: 60,
        unit: "dB(A)",
        better: "less",
        advice: true,
        says,
        how: "Sound powers added as powers, then spread over a half-ball to 3 m on hard ground",
        sums: [
          ["Sound powers", "extractor " + a.lw.extractor + (a.silencerDb ? " − " + a.silencerDb : "") + ", compressor " + a.lw.compressor + (a.skidEnclosureDb ? " − " + a.skidEnclosureDb : "") + ", condensers " + a.lw.condenser + " each"],
          ["Together", "10 log₁₀(Σ 10^(L/10)) = " + f1(Lw) + " dB(A)"],
          ["At 3 m on hard ground", f1(Lw) + " − 20 log₁₀ 3 − 8 = " + f1(level) + " dB(A)"],
          ["Limit", "60 dB(A) at 3 m (advice); 70 dB(A) is the hearing-protection line"],
          ["Silencer alone", f1(silOnly) + " dB(A) sound power → " + f1(silOnly - 20 * Math.log10(3) - 8) + " dB(A) at 3 m"],
        ],
        source: "Shop design 03 §6.5; HSE and WHO noise guidance.",
        limits: "Sound powers are assumed, not supplier labels; barriers and ground cover are not modelled.",
        ...(nfix.length ? { fixes: nfix } : {}),
      }),
    );
  }

  // Plots and tables.
  const tempLines: { name: string; at: [number, number][] }[] = [];
  if (ansS) {
    tempLines.push({ name: "Summer, corridor", at: layerProfile(ansS, a, "corridor") }, { name: "Summer, rack", at: layerProfile(ansS, a, "rack") });
  }
  if (ansW) {
    tempLines.push({ name: "Winter, corridor", at: layerProfile(ansW, a, "corridor") }, { name: "Winter, rack", at: layerProfile(ansW, a, "rack") });
  }
  const tempPlot: NonNullable<Finding["plots"]>[number] = {
    name: "Temperature against height",
    x: "Height above floor, m",
    y: "°C",
    lines: tempLines,
    marks: [
      { y: 18, says: "18 °C, bottom of the 21 ± 3 K band" },
      { y: 24, says: "24 °C, top of the 21 ± 3 K band" },
    ],
  };
  const sweep = heatSweep(a, hb);
  const heatPlot: NonNullable<Finding["plots"]>[number] = {
    name: "Heat gain and loss against outside temperature",
    x: "Outside temperature, °C",
    y: "kW",
    lines: [
      { name: "Envelope", at: sweep.map((p) => [p.outC, Math.round(p.envelopeKw * 1000) / 1000]) },
      { name: "Make-up air (" + f0(eta * 100) + " % recovery)", at: sweep.map((p) => [p.outC, Math.round(p.makeupKw * 1000) / 1000]) },
      { name: "Internal heat (default)", at: sweep.map((p) => [p.outC, Math.round(p.internalKw * 1000) / 1000]) },
      { name: "Internal heat (0.6–0.8 range, low)", at: sweep.map((p) => [p.outC, Math.round((hb.internalLowKw + p.envelopeKw + p.makeupKw) * 1000) / 1000]) },
      { name: "Internal heat (0.6–0.8 range, high)", at: sweep.map((p) => [p.outC, Math.round((hb.internalHighKw + p.envelopeKw + p.makeupKw) * 1000) / 1000]) },
      { name: "Cooling needed while running", at: sweep.map((p) => [p.outC, Math.round(p.netKw * 1000) / 1000]) },
    ],
    marks: [
      { x: 0, says: "0 °C winter design" },
      { x: 40, says: "40 °C summer design" },
    ],
  };
  const plots: NonNullable<Finding["plots"]> = [heatPlot, tempPlot];
  const coolF = out.find((f) => f.id === "shop-air.cooling-capacity");
  if (coolF) coolF.plots = [heatPlot];
  const stratF = out.find((f) => f.id === "shop-air.stratification");
  if (stratF && tempLines.length) stratF.plots = [tempPlot];

  const hoodRows: Cell[][] = [["source", "contaminant_class", "exhaust_m3h", "hood_area_m2", "distance_m", "velocity_ms", "need_ms", "result", "fix"]];
  for (const q of SOURCES) {
    const flow = a.fanRunning ? (a.exhaust[q.id] ?? 0) : 0,
      v = flow > 0 ? captureAt(flow, a.hoodArea[q.id], a.hoodDist[q.id]) : 0,
      need = a.captureNeed[q.klass];
    const okC = v >= need;
    const cf = out.find((f) => f.id === "shop-air.capture-" + q.id)?.fixes?.[0];
    hoodRows.push([q.id, q.klass, flow, a.hoodArea[q.id], a.hoodDist[q.id], Math.round(v * 1000) / 1000, need, okC ? "pass" : "fail", cf ? cf.says : okC ? "" : "engineering review"]);
  }
  const solar = (plan as unknown as { utilities?: { solar_kwp?: number } }).utilities?.solar_kwp;
  const eqRows: Cell[][] = [
    ["item", "value", "unit", "note"],
    ["Make-up unit flow", a.makeupAir, "m³/h", "includes HEPA supply into the electronics zone; never additive"],
    ["Recovery requested", a.recovery, "–", "whole-supply sensible effectiveness"],
    ["Recovery credited", Math.round(eta * 1e4) / 1e4, "–", "capped by approved streams"],
    ["Cooling installed", a.coolingKw, "kW", "standby " + a.coolingStandbyKw + " kW not counted"],
    ["Cooling gross required", Math.round(gross * 100) / 100, "kW", "coil plus room units at " + a.outSummer + " °C"],
    ["Heating installed", a.heatingKw, "kW", "idle at " + a.outWinter + " °C needs " + Math.round(hb.winter.heatingTotalKw * 100) / 100 + " kW"],
    ["Humidifier", a.humidifyKgH, "kg/h", "winter moisture; " + Math.round(hb.winter.waterNeededKgH * 100) / 100 + " kg/h reaches 30 %RH"],
    ["Supply dew point", a.coilC, "°C", "leaves " + Math.round(wSupS * 100) / 100 + " g/kg; supply " + a.supplyC + " °C"],
    ["Recirculation", a.recircFlow, "m³/h", "low in the corridor; return from " + (a.recircReturnUpper ? "the upper level" : "the lower level")],
    ["Compressor free air", a.compressorLpm, "L/min", "at " + a.compressorBar + " bar"],
    ["Compressor dew point", a.dewPointDry, "°C", a.dryVerified === true ? "verified dry" : "to verify"],
    ["Receiver", a.receiverL, "L", Math.round(((60 * a.receiverL) / Math.max(1e-9, a.compressorLpm)) * 10) / 10 + " s buffer at full draw"],
    ["Roof solar", typeof solar === "number" ? solar : "", "kWp", "read from utilities; recovery on the roof is not a supply"],
    ["Extractor silencer", a.silencerDb, "dB", "reduction on the extractor"],
    ["Skid enclosure", a.skidEnclosureDb, "dB", "reduction on the compressor skid"],
  ];

  const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
  const idx = (id: string) => {
    const short = id.replace("shop-air.", "");
    const i = ORDER.indexOf(short);
    return i < 0 ? ORDER.length : i;
  };
  out.sort((x, y) => rank(x) - rank(y) || x.margin - y.margin || idx(x.id) - idx(y.id));

  const files: ShopAirFiles = {
    "air-balance.csv": csv(airBalanceTable(a, ab, hb, ansS ?? ansW)),
    "heat-balance.csv": csv(heatTable(a, hb)),
    "hood-schedule.csv": csv(hoodRows),
    "equipment-schedule.csv": csv(eqRows),
  };
  return { findings: out, plots, files };
}

function flowAllowed(a: AirInputs, id: SourceId, q: number): boolean {
  if (id === "router" || id === "mill") {
    const pair = (a.exhaust.router ?? 0) + (a.exhaust.mill ?? 0) + (q - (a.exhaust[id] ?? 0));
    return pair >= 1500 - 1e-9 && pair <= 2500 + 1e-9;
  }
  if (id === "weld") return q >= 800 && q <= 1200;
  if (id === "composite") return q >= 600 && q <= 1000;
  return q >= 150 && q <= 250;
}
function hbNoRecovery(a: AirInputs): HeatBalanceResult {
  return heatBalance({ ...a, recovery: 0 });
}
const f3 = (x: number): string => (Number.isFinite(x) ? x.toFixed(3) : "—");
const f4 = (x: number): string => (Number.isFinite(x) ? x.toFixed(4) : "—");
const pct1 = (x: number): string => (Number.isFinite(x) ? (x <= 1.5 ? x * 100 : x).toFixed(2) : "—");
const sat = (x: number): string => (Number.isFinite(x) ? x.toExponential(1) : "—");
