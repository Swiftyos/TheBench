// The safety slice of a shop plan: stopping, guarding, detection, lock-out and evidence.
// Types and proposed defaults only. The checks live in lab/shop/safety.ts.
// This is a design screen, not certification and not a substitute for a qualified safety engineer.

export type SafetyLevel = "a" | "b" | "c" | "d" | "e";
export type StopCategory = 0 | 1;
export type MotionKind = "reached" | "enclosed" | "none";
export type Tier = "lower" | "upper";

/** Equipment types the stopping and hazard checks know. Unknown types are refused, never guessed. */
export const MODULE_TYPES = [
  "router",
  "mill",
  "printer",
  "press",
  "heat-press",
  "cobot",
  "gantry",
  "lift",
  "shuttle",
  "gripper",
  "reflow",
  "thrust-rig",
  "joint-rig",
  "pick-place",
  "laser",
  "welder",
  "heater",
  "oven",
  "bench",
  "vision",
  "cmm",
  "lighting",
  "sockets",
  "controls",
  "rack",
  "battery",
  "dust-extractor",
  "fume-extractor",
  "mua",
  "hvac",
  "compressor",
] as const;
export type ModuleType = (typeof MODULE_TYPES)[number];

/** Per-module safety data. Motion and stopping fields can all be given; type defaults fill the gaps. */
export type ModuleSafety = {
  /** Machine type from MODULE_TYPES. */
  type?: ModuleType | string;
  /** reached = a person can touch the moving part; enclosed = guarded when running; none = static or drift-free. */
  motion?: MotionKind;
  /** Required when any stopping time is given: 0 = stop at once, 1 = controlled stop. */
  stopCat?: StopCategory;
  /** Has an independent mechanical brake. */
  brake?: boolean;
  /** Category 1 controlled-stop ramp, ms. Required to use category 1. */
  rampMs?: number;
  /** Category 0 coast time without a brake, ms. Required for category 0 without a brake. */
  coastMs?: number;
  /** Does this module have an E-stop button? Default true. */
  estop?: boolean;
  /** Does this module's power pass through a stopping contactor? Default true. */
  contactor?: boolean;
  /** Mass of the module or its heaviest removable part, kg. Required for upper-tier slide-out modules. */
  massKg?: number;
  /** Heaviest single piece the module handles, kg. */
  maxPieceKg?: number;
  /** Individual piece masses, kg. */
  pieces?: number[];
  /** lower or upper. */
  tier?: Tier | "L" | "U" | string;
  /** Does the module slide out for service? */
  slidesOut?: boolean;
  [k: string]: unknown;
};

/** Risk graph inputs, each 1 or 2 (S) and 1 or 2 (F, P). */
export type SafetyRating = { S: 1 | 2; F: 1 | 2; P: 1 | 2 } | { s: 1 | 2; f: 1 | 2; p: 1 | 2 };

/** One recorded validation of a safety function. The circuit and revision it tested must match the design. */
export type ValidationEvidence = {
  result?: "pass" | "fail" | boolean | string;
  passes?: boolean;
  outcome?: string;
  by?: string;
  reviewer?: string;
  name?: string;
  who?: string;
  signer?: string;
  date?: string;
  on?: string;
  dated?: string;
  circuit?: string | boolean;
  revision?: string | number;
  [k: string]: unknown;
};

/** A safety function record. Evidence fields are never written by the checks or by autofix. */
export type SafetyFunctionRecord = {
  id: string;
  name?: string;
  kind?: string;
  hazardIds?: string[];
  modes?: string[];
  trigger?: string;
  safeState?: string;
  response?: string | number;
  responseDeadline?: string | number;
  restart?: string;
  restartConditions?: string;
  /** Module ids, module types, or "all" / "cell". Required for every required function. */
  covers?: string[];
  zones?: string[];
  riskAssessment?: string;
  standard?: string;
  /** S, F, P each 1 or 2. */
  rating?: SafetyRating | number[] | string;
  /** Required performance level the assessment calls for. */
  plr?: SafetyLevel | string;
  /** Proposed architecture category: B, 1, 2, 3 or 4. Not proof of a PL on its own. */
  category?: SafetyLevel | number | string;
  /** The safety-rated circuit or device. A scheduler permit or software-only sequence is refused. */
  circuit?: string | boolean;
  components?: string | string[];
  device?: string;
  /** Achieved performance level from the quantified circuit, not from the category. */
  pl?: SafetyLevel | string;
  performanceLevel?: SafetyLevel | string;
  validation?: ValidationEvidence | string | boolean;
  evidence?: ValidationEvidence | string | boolean;
  validated?: boolean;
  reviewer?: string;
  validatedBy?: string;
  validatedOn?: string;
  date?: string;
  revision?: string | number;
  /** Software-only functions are refused as safety functions. */
  softwareOnly?: boolean;
  safetyRated?: boolean;
  tamperProof?: boolean;
  [k: string]: unknown;
};

export type EstopDevice = {
  id: string;
  /** Distance along the cell from the door end, m. */
  atM: number;
  [k: string]: unknown;
};

/** Fire chain flags. Lower, upper, alarm and maintained supply are separate. */
export type FireFlags = {
  smokeLower: boolean;
  smokeUpper: boolean;
  alarmOut: boolean;
  autoIsolation: boolean;
  suppressLower: boolean;
  suppressUpper: boolean;
  maintainedSupply: boolean;
};

export type LotoFlags = {
  mainDisconnect: boolean;
  moduleIsolator: boolean;
  airIsolator: boolean;
  airDump: boolean;
  haspPadlocks: boolean;
  procedure: boolean;
  gravityProp: boolean;
};

/** Residual reassessment for one hazard. */
export type HazardReassessment = {
  severity?: number;
  likelihood?: number;
  S?: number;
  L?: number;
  residual?: { severity?: number; likelihood?: number; S?: number; L?: number };
  residualSeverity?: number;
  residualLikelihood?: number;
  note?: string;
  [k: string]: unknown;
};

export type SafetyOperation = {
  /** True if a person works inside the armed cell during a cycle. Default false. */
  personInsideWhileArmed?: boolean;
  [k: string]: unknown;
};

/** The plan's safety knobs, limits, devices, functions, evidence flags and reassessments. */
export type SafetySettings = {
  /** Largest permitted stopping time, ms. 100–500. A shorter stopping distance is set here, never by relaxing the limit. */
  stop_max_ms?: number;
  t_detect_ms?: number;
  t_logic_ms?: number;
  t_output_ms?: number;
  t_brake_ms?: number;
  corridor_m?: number;
  /** Clear walkway with modules stowed, m. */
  corridor_clear_m?: number;
  estops?: EstopDevice[];
  estop_far_m?: number;
  relay?: "monitored" | "none";
  functions?: SafetyFunctionRecord[];
  residual_max?: number;
  detect_max_s?: number;
  smoke_grow_s?: number;
  detector_response_s?: number;
  confirm_s?: number;
  isolate_max_s?: number;
  panel_output_s?: number;
  contactor_dropout_s?: number;
  suppress_delay_s?: number;
  fire?: Partial<FireFlags> & Record<string, unknown>;
  door_w_m?: number;
  door_h_m?: number;
  upper_mass_max_kg?: number;
  piece_mass_max_kg?: number;
  walkway_min_mm?: number;
  charging?: "cabinet-only" | "loose";
  loto?: Partial<LotoFlags> & Record<string, unknown>;
  operation?: SafetyOperation;
  /** Presence flags for design features not tied to a module; true by default. */
  facts?: Record<string, boolean>;
  /** Commissioning checklist evidence, keyed E1…E16. False by default. */
  checklist?: Record<string, boolean>;
  /** Residual risk reassessments keyed by hazard id. */
  hazards?: Record<string, HazardReassessment>;
  [k: string]: unknown;
};

/** A product that must pass through the cell door, in metres. */
export type SafetyProduct = {
  id: string;
  name?: string;
  widthM: number;
  heightM: number;
  lengthM: number;
  food?: boolean;
  textile?: boolean;
  [k: string]: unknown;
};

/** Default stop limits and detection timings from the safety case (§2, §3, §4, §5). */
export const SAFETY_DEFAULTS = {
  stop_max_ms: 500,
  t_detect_ms: 20,
  t_logic_ms: 25,
  t_output_ms: 30,
  t_brake_ms: 120,
  corridor_m: 11.9,
  corridor_clear_m: 0.9,
  estop_far_m: 10,
  residual_max: 8,
  detect_max_s: 60,
  smoke_grow_s: 25,
  detector_response_s: 15,
  confirm_s: 5,
  isolate_max_s: 5,
  panel_output_s: 0.1,
  contactor_dropout_s: 0.03,
  suppress_delay_s: 0.5,
  door_w_m: 2.3,
  door_h_m: 2.5,
  upper_mass_max_kg: 120,
  piece_mass_max_kg: 250,
  walkway_min_mm: 500,
} as const;

/** The seven fire chain flags, in display order. */
export const FIRE_FLAGS: (keyof FireFlags)[] = ["smokeLower", "smokeUpper", "alarmOut", "autoIsolation", "suppressLower", "suppressUpper", "maintainedSupply"];

/** The seven lock-out flags, in display order. */
export const LOTO_FLAGS: (keyof LotoFlags)[] = ["mainDisconnect", "moduleIsolator", "airIsolator", "airDump", "haspPadlocks", "procedure", "gravityProp"];

/** Facts default true: design features proposed by default, to be confirmed by evidence. */
export const DEFAULT_FACTS = [
  "dustRating",
  "cfFilter",
  "housekeeping",
  "weldingCurtain",
  "hepaPositive",
  "overTempCutout",
  "springBrakes",
  "acousticLining",
  "noiseSurvey",
  "buddyRule",
  "drawerStops",
  "liftAssist",
  "servicePlatform",
  "isolatorsAll",
  "airIsolator",
  "elv24",
  "electricianOnly",
  "tamperProofInterlocks",
] as const;

export const DEFAULT_SAFETY: SafetySettings = {
  stop_max_ms: SAFETY_DEFAULTS.stop_max_ms,
  t_detect_ms: SAFETY_DEFAULTS.t_detect_ms,
  t_logic_ms: SAFETY_DEFAULTS.t_logic_ms,
  t_output_ms: SAFETY_DEFAULTS.t_output_ms,
  t_brake_ms: SAFETY_DEFAULTS.t_brake_ms,
  corridor_m: SAFETY_DEFAULTS.corridor_m,
  corridor_clear_m: SAFETY_DEFAULTS.corridor_clear_m,
  estop_far_m: SAFETY_DEFAULTS.estop_far_m,
  relay: "monitored",
  functions: [],
  residual_max: SAFETY_DEFAULTS.residual_max,
  detect_max_s: SAFETY_DEFAULTS.detect_max_s,
  smoke_grow_s: SAFETY_DEFAULTS.smoke_grow_s,
  detector_response_s: SAFETY_DEFAULTS.detector_response_s,
  confirm_s: SAFETY_DEFAULTS.confirm_s,
  isolate_max_s: SAFETY_DEFAULTS.isolate_max_s,
  panel_output_s: SAFETY_DEFAULTS.panel_output_s,
  contactor_dropout_s: SAFETY_DEFAULTS.contactor_dropout_s,
  suppress_delay_s: SAFETY_DEFAULTS.suppress_delay_s,
  door_w_m: SAFETY_DEFAULTS.door_w_m,
  door_h_m: SAFETY_DEFAULTS.door_h_m,
  upper_mass_max_kg: SAFETY_DEFAULTS.upper_mass_max_kg,
  piece_mass_max_kg: SAFETY_DEFAULTS.piece_mass_max_kg,
  walkway_min_mm: SAFETY_DEFAULTS.walkway_min_mm,
  fire: {
    smokeLower: true,
    smokeUpper: true,
    alarmOut: true,
    autoIsolation: true,
    suppressLower: true,
    suppressUpper: true,
    maintainedSupply: true,
  },
  charging: "cabinet-only",
  loto: {
    mainDisconnect: true,
    moduleIsolator: true,
    airIsolator: true,
    airDump: true,
    haspPadlocks: true,
    procedure: false,
    gravityProp: true,
  },
  operation: { personInsideWhileArmed: false },
  facts: {},
  checklist: {},
  hazards: {},
};
