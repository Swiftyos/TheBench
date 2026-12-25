// The shop plan: one design the Bench can check as a whole. It holds knobs and records only; nothing worked out is ever stored here.
// This file carries the power slice (utilities and each module's circuit) shared with the other shop studies.

export type Phase = "L1" | "L2" | "L3" | "3ph";
export type Starter = "dol" | "soft" | "vsd" | "servo" | "none";
export type GroupId = "cut" | "add" | "form" | "comp" | "el" | "asm" | "insp" | "aux" | "hvac" | "air";
export type DoorItem = "main_switch" | "door_disconnect";
export type LoadEntry = { name: string; amps: number };
export type LoadList = LoadEntry[] | Record<string, number>;

/** One machine or service in the shop, with the fields the power study reads. Other studies add their own fields. */
export type PowerModule = {
  id: string;
  name: string;
  group: GroupId;
  connectedKw: number;
  diversifiedKw: number;
  phase: Phase;
  starter?: Starter;
  cableMm2: number;
  lengthM: number;
  breakerA?: number;
  /** Default true: assume full coverage unless a module says otherwise. */
  estop?: boolean;
  isolator?: boolean;
  meter?: boolean;
  bay?: string | string[];
  [key: string]: unknown;
};

export type Utilities = {
  service_amps?: number;
  service_volts?: number;
  service_phases?: number;
  pf?: number;
  connected_target_kw?: number;
  connected_max_kw?: number;
  start_factor_dol?: number;
  start_factor_soft?: number;
  start_factor_vsd?: number;
  start_factor_servo?: number;
  ampacity_a?: Record<string, number>;
  derate?: number;
  rho_cu?: number;
  vd_limit_pct?: number;
  vd_lighting_limit_pct?: number;
  imbalance_max_pct?: number;
  panel_ways?: number;
  spare_ways_min_pct?: number;
  door_items?: string[];
  control_loads?: LoadList;
  safety_loads?: LoadList;
  psu_control_24v_a?: number;
  psu_safety_24v_a?: number;
  solar_kwp?: number;
  solar_target_kwp?: number;
  solar_kwh_yr?: number;
  run_kw?: number;
  run_h?: number;
  /** True when the E-stop chain ends at a monitored safety relay. */
  estop_relay_monitored?: boolean;
  /** Balanced background limit during any motor start, kW. Unset or 0 means no interlock. */
  start_interlock_kw?: number;
  /** Outgoing ways used by a sub-panel feeder on the main board. Default 0. */
  feeder_ways?: number;
};

export type ShopPlan = {
  name: string;
  ask: string;
  modules: PowerModule[];
  utilities: Utilities;
  layout?: Record<string, unknown>;
  air?: Record<string, unknown>;
  run?: Record<string, unknown>;
  safety?: Record<string, unknown>;
  costing?: Record<string, unknown>;
  [key: string]: unknown;
};

/** A shop plan is recognised by its module list and utilities slice. */
export const isShop = (p: unknown): p is ShopPlan => !!p && typeof p === "object" && Array.isArray((p as ShopPlan).modules) && !!p && typeof (p as ShopPlan).utilities === "object" && (p as ShopPlan).utilities !== null && typeof (p as ShopPlan).name === "string";

/** Cable sizes in the menu, mm². */
export const CABLE_MENU = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95] as const;
/** Standard breaker ratings, A. */
export const BREAKERS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160] as const;
/** Placeholder ampacity by cable size, A. A qualified electrician must confirm against the local cable table. */
export const AMPACITY: Record<number, number> = { 1.5: 16, 2.5: 25, 4: 32, 6: 41, 10: 57, 16: 76, 25: 101, 35: 125, 50: 151, 70: 192, 95: 232 };

export const POWER_GROUPS: { id: GroupId; label: string }[] = [
  { id: "cut", label: "Cut & machine" },
  { id: "add", label: "Additive (4 stations)" },
  { id: "form", label: "Form & weld" },
  { id: "comp", label: "Composite (oven, extraction)" },
  { id: "el", label: "Electronics (placement, reflow, extraction)" },
  { id: "asm", label: "Assembly & handling" },
  { id: "insp", label: "Inspection & test" },
  { id: "aux", label: "Lighting, controls, network" },
  { id: "hvac", label: "HVAC + make-up air" },
  { id: "air", label: "Compressor (outdoor skid)" },
];
export const GROUP_LABELS = Object.fromEntries(POWER_GROUPS.map((g) => [g.id, g.label])) as Record<GroupId, string>;

export const DEFAULT_CONTROL_LOADS: LoadEntry[] = [
  { name: "PLC and sensors", amps: 2.5 },
  { name: "HMI and network", amps: 0.8 },
  { name: "Stack lights", amps: 0.4 },
  { name: "Valves and grippers", amps: 1.8 },
  { name: "Relays and coils", amps: 0.8 },
];
export const DEFAULT_SAFETY_LOADS: LoadEntry[] = [
  { name: "Safety controller", amps: 0.5 },
  { name: "Door interlocks (4)", amps: 0.8 },
  { name: "Light curtains", amps: 0.6 },
  { name: "E-stop relay coils", amps: 0.5 },
  { name: "Contactor coils", amps: 0.6 },
];

/** Brief defaults for the power distribution study. Every number is a rule to confirm. */
export const defaultUtilities = (): Utilities => ({
  service_amps: 125,
  service_volts: 400,
  service_phases: 3,
  pf: 0.9,
  connected_target_kw: 90,
  connected_max_kw: 125,
  start_factor_dol: 6,
  start_factor_soft: 3,
  start_factor_vsd: 1.2,
  start_factor_servo: 1.5,
  derate: 0.8,
  rho_cu: 0.0225,
  vd_limit_pct: 5,
  vd_lighting_limit_pct: 3,
  imbalance_max_pct: 10,
  panel_ways: 48,
  spare_ways_min_pct: 20,
  door_items: ["main_switch", "door_disconnect"],
  control_loads: DEFAULT_CONTROL_LOADS.map((x) => ({ ...x })),
  safety_loads: DEFAULT_SAFETY_LOADS.map((x) => ({ ...x })),
  psu_control_24v_a: 10,
  psu_safety_24v_a: 4,
  solar_kwp: 4.8,
  solar_target_kwp: 4,
  solar_kwh_yr: 5000,
  run_kw: 30,
  run_h: 8,
  estop_relay_monitored: true,
});
