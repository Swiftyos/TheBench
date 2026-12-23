// A build is a tiny JSON "recipe". Everything else (case, wiring, firmware, parts list) is computed from it,
// which is why a small model can write one and a link can carry one.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { ACTION, PART, PARTS, partOf, SIGNAL, type PartId } from "./catalogue";

export type Condition = { if: string; op: "above" | "below"; at: number };
/** "always" has no threshold. `hold` keeps the action on for that many seconds after the condition ends. */
export type Rule = Condition & { and?: Condition; do: string; to: number; hold?: number;
  /** Instead of on/off, the output follows the sensor across its whole range, up to `to`. */
  follow?: boolean };
export type Form = "box" | "desk" | "rover";
export type Spec = {
  v: 1; name: string; blurb: string; form: Form; power: "usb" | "battery";
  parts: PartId[]; rules: Rule[]; screen?: string;
  /** What the person asked for that this build does not do. Travels with the build so nobody is misled. */
  gap?: string;
  /** The human half of the PRD. Everything else in it is computed. */
  story?: Story;
  /** What was asked for at each revision after the first. */
  log?: { on: string; what: string }[];
  look: { label: string; color: string; accent: string; corner: number; wall: number; room: number };
};

export type Story = { who: string; problem: string; success: string; not: string };
export const STORY_KEYS = ["who", "problem", "success", "not"] as const;

export const COLORS: Record<string, string> = {
  bone: "#ece5cf", black: "#23221f", orange: "#ff501d", lime: "#ceff35", lilac: "#b7a6ff", blue: "#3f7cff", green: "#2f9e62", red: "#d8322a", pink: "#ff9ec4", yellow: "#ffcb2e", white: "#faf8f0", grey: "#8c8a82",
};
export const LIMITS = { corner: [2, 12], wall: [1.6, 4], room: [0, 30] } as const;
export const MAX_RULES = 12, MAX_LOG = 20;
/** Every revision, oldest first. The first draft only has a date while it is the newest. */
export const history = (spec: Spec, date: string): { rev: string; on: string; what: string }[] => [{ on: spec.log ? "-" : date, what: "First draft" }, ...(spec.log ?? [])].map((l, i) => ({ ...l, on: l.on || "-", rev: LETTERS[Math.min(19, i)] }));
const LETTERS = "ABCDEFGHJKLMNPRTUVWY";
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** Notes a kept change, so the drawings and the plan move on a revision with it. */
export const logged = (spec: Spec, what: string): Spec => sanitize({ ...spec, log: [...(spec.log ?? []), { on: today(), what }] });
/** Drawing revision letters. I, O, Q, S, X and Z are left out because they look like numbers or other letters. */
export const revision = (spec: Spec) => LETTERS[Math.min(19, spec.log?.length ?? 0)];

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => {
  const v = typeof n === "string" && n.trim() ? Number(n) : n;
  return typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) + 0 : fallback; // + 0 turns -0 into 0
};
const text = (v: unknown, max: number) => (typeof v === "string" ? v : "").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
const color = (v: unknown, fallback: string) => {
  const s = String(v ?? "").trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(s) ? s : Object.hasOwn(COLORS, s) ? COLORS[s] : fallback;
};

function condition(raw: any): Condition | undefined {
  const id = String(raw?.if ?? "");
  if (id === "always") return { if: id, op: "above", at: 0 };
  if (!Object.hasOwn(SIGNAL, id)) return;
  const s = SIGNAL[id];
  const below = /below|less|under|<|off|not/i.test(String(raw.op ?? ""));
  return { if: id, op: below ? "below" : "above", at: s.toggle ? 0.5 : clamp(raw.at, s.min, s.max, (s.min + s.max) / 2) };
}

/** Following only makes sense from a sliding sensor to a sliding output. */
export const canFollow = (r: Pick<Rule, "if" | "do">) => !!SIGNAL[r.if] && !SIGNAL[r.if].toggle && !ACTION[r.do].toggle && r.do !== "pump.dose";

/** Turn anything (a model reply, a stranger's link, an old file) into a valid build. Never throws. */
export function sanitize(input: unknown): Spec {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, any>;
  const rules: Rule[] = [];
  for (const r of Array.isArray(raw.rules) ? raw.rules.slice(0, 40) : []) {
    const when = condition(r);
    const id = String(r?.do ?? "");
    if (!when || !Object.hasOwn(ACTION, id) || rules.length >= MAX_RULES) continue;
    const a = ACTION[id];
    const rule: Rule = { ...when, do: id, to: a.toggle ? 1 : clamp(r.to, a.min, a.max, a.usual) };
    const and = r.and && when.if !== "always" ? condition(r.and) : undefined;
    if (and && and.if !== "always" && and.if !== when.if) rule.and = and;
    if (r.follow === true && canFollow(rule)) { rule.follow = true; rules.push(rule); continue; }
    const hold = Math.round(clamp(r.hold, 0, 3600, 0));
    // A pump dose already has its own timer, and an "always" rule never ends.
    if (hold && when.if !== "always" && id !== "pump.dose") rule.hold = hold;
    rules.push(rule);
  }
  // A rule that mentions a part means the part is needed, even if the model forgot to list it.
  const wanted = new Set<string>(Array.isArray(raw.parts) ? raw.parts.slice(0, 40).map(String) : []);
  for (const r of rules) for (const id of [r.if, r.and?.if, r.do]) if (id) wanted.add(id.split(".")[0]);
  const parts = PARTS.filter((p) => wanted.has(p.id)).map((p) => p.id);
  const wheels = parts.includes("wheels");
  const look = raw.look && typeof raw.look === "object" ? raw.look : {};
  const name = text(raw.name, 40) || "Untitled build";
  const signals = parts.flatMap((id) => PART[id].signals ?? []);
  const spec: Spec = {
    v: 1, name, blurb: text(raw.blurb, 160), parts, rules,
    form: wheels ? "rover" : raw.form === "desk" ? "desk" : "box",
    power: wheels || raw.power === "battery" ? "battery" : "usb",
    look: {
      label: text(look.label ?? name, 18), color: color(look.color, COLORS.bone), accent: color(look.accent, COLORS.orange),
      corner: clamp(look.corner, ...LIMITS.corner, 6), wall: clamp(look.wall, ...LIMITS.wall, 2.4), room: clamp(look.room, ...LIMITS.room, 0),
    },
  };
  if (parts.includes("screen") && signals.length) spec.screen = signals.some((s) => s.id === raw.screen) ? raw.screen : signals[0].id;
  const gap = text(raw.gap, 120);
  if (gap) spec.gap = gap;
  const story = Object.fromEntries(STORY_KEYS.map((k) => [k, text(raw.story?.[k], 240)])) as Story;
  if (STORY_KEYS.some((k) => story[k])) spec.story = story;
  const log = (Array.isArray(raw.log) ? raw.log : []).slice(-MAX_LOG).map((l: any) => ({ on: /^\d{4}-\d\d-\d\d$/.test(l?.on) ? l.on : "", what: text(l?.what, 90) })).filter((l: { what: string }) => l.what);
  if (log.length) spec.log = log;
  return spec;
}

export function togglePart(spec: Spec, id: PartId): Spec {
  if (!spec.parts.includes(id)) return sanitize({ ...spec, parts: [...spec.parts, id] });
  const uses = (r: Rule) => [r.if, r.and?.if, r.do].some((x) => x && partOf(x)?.id === id);
  return sanitize({ ...spec, parts: spec.parts.filter((p) => p !== id), rules: spec.rules.filter((r) => !uses(r)) });
}

const amount = (n: number, unit: string) => `${Number(n.toFixed(1))}${unit && !/^[%°]/.test(unit) ? " " : ""}${unit}`;
function say(c: Condition) {
  if (c.if === "always") return "all the time";
  const s = SIGNAL[c.if];
  if (s.toggle) return c.if === "button.pressed" ? (c.op === "above" ? "the button is pressed" : "the button is not pressed") : c.op === "above" ? "something moves" : "nothing moves";
  return `${s.label.toLowerCase()} is ${c.op} ${amount(c.at, s.unit)}`;
}
export function describeRule(r: Rule): string {
  const a = ACTION[r.do];
  if (r.follow) return `${a.label} follows ${SIGNAL[r.if].label.toLowerCase()}, up to ${amount(r.to, a.unit)}${r.and ? `, while ${say(r.and)}` : ""}`;
  const act = a.toggle ? a.label.toLowerCase() : `${a.label.toLowerCase()} ${a.unit === "°" ? "to " : a.id === "buzzer.beep" ? "at " : ""}${amount(r.to, a.unit)}`;
  const when = r.if === "always" ? "All the time" : `When ${say(r)}${r.and ? ` and ${say(r.and)}` : ""}`;
  return `${when}, ${act}${r.hold ? `, and keep going for ${r.hold} s` : ""}`;
}

// ---- links ----
const MAX_LINK = 8_000, MAX_JSON = 32_000;
export function encodeSpec(spec: Spec): string {
  const bytes = deflateSync(strToU8(JSON.stringify(spec)), { level: 9 });
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeSpec(code: string): Spec | null {
  if (!code || code.length > MAX_LINK || !/^[\w-]+$/.test(code)) return null;
  try {
    const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    // A fixed output buffer stops a tiny link from inflating into gigabytes.
    const out = inflateSync(bytes, { out: new Uint8Array(MAX_JSON) });
    const raw = JSON.parse(strFromU8(out).replace(/\0+$/, ""));
    return raw?.v === 1 ? sanitize(raw) : null;
  } catch { return null; }
}
export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "build";
