// The shop ledger: seven budgets, each a group of checks copied from the six shop studies.
// One function runs the studies in dependency order and copies each checked row from its Finding. Nothing is worked out twice here.
import type { Finding } from "../lab/finding";
import type { ShopPlan } from "./plan";
import { shopStudy } from "./studies";

export type BudgetId = "bays" | "masses" | "power" | "air" | "shift" | "safety" | "cost";
export type BudgetState = "ok" | "short" | "advice" | "blocked" | "unbuilt";

/** One budget row, copied from a Finding. Numbers are null when nothing could be checked. */
export type LedgerRow = {
  id: string;
  study: string;
  name: string;
  used: number | null;
  unit: string;
  direction: "min" | "max";
  limit: number | null;
  margin: number | null;
  ok: boolean | null;
  advice?: true;
  unchecked?: true;
  /** Unchecked: the study could not run, or the check was never produced. */
  status: "checked" | "advice" | "unchecked";
  /** Why a row has no number, in plain words. */
  reason?: string;
  note: string;
};

export type Budget = { id: BudgetId; name: string; state: BudgetState; rows: LedgerRow[] };
export type Ledger = { rows: LedgerRow[]; budgets: Budget[]; failed: number; advice: number; blocked: string[] };

/** Order the studies run in: layout fixes bays and transfer times; power gives air its heat; cost comes last. */
export const LEDGER_ORDER = ["shop-layout", "shop-power", "shop-air", "shop-run", "shop-safety", "shop-cost"] as const;

type Spec = { id: BudgetId; name: string; study: string; tests: RegExp[] };
const SPECS: Spec[] = [
  { id: "bays", name: "Bays and reach", study: "shop-layout", tests: [/^shop-layout\.(bay-count|bay-fit|reach-corner|walkway|door-gauge)$/] },
  { id: "masses", name: "Masses", study: "shop-layout", tests: [/^shop-layout\.(payload-arm|module-removal|upper-service)$/] },
  { id: "power", name: "Power", study: "shop-power", tests: [/^shop-power\.(service-current|connected-load|connected-target|diversified-load|voltage-drop|start-current)$/] },
  { id: "air", name: "Heat and air", study: "shop-air", tests: [/^shop-air\.(cooling-capacity|temperature-summer|temperature-winter|humidity-summer|humidity-winter|makeup-air|stratification|capture-[a-z0-9]+)$/] },
  { id: "shift", name: "Shift time", study: "shop-run", tests: [/^shop-run\.(finish|transfers|trays|trays\.capacity|changeover|handoff)$/] },
  { id: "safety", name: "Safety", study: "shop-safety", tests: [/^shop-safety\.(stop|detect|plr\.[a-z0-9_-]+|hazards\.open|interlocks)$/] },
  { id: "cost", name: "Cost", study: "shop-cost", tests: [/^shop-cost\.(ceiling-expected|ceiling-high|run-cost|cost-per-kit)$/] },
];

const round = (v: number) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);

/** Copy one Finding into a ledger row. A zero allowed violation is a full margin when it really is zero, and none otherwise. */
function fromFinding(f: Finding, study: string): LedgerRow {
  const adv = !!f.advice || /-advice$/.test(f.id);
  const un = !!f.unchecked || !Number.isFinite(f.margin);
  const zero = Number.isFinite(f.limit) && f.limit === 0 && f.unit === "count";
  const margin = un ? null : zero ? (f.value <= 0 ? 1 : 0) : round(f.margin);
  const ok = un ? null : zero ? f.value <= 0 : !!f.ok;
  return {
    id: f.id,
    study,
    name: f.name,
    used: un ? null : Number.isFinite(f.value) ? round(f.value) : null,
    unit: f.unit ?? "",
    direction: f.better === "more" ? "max" : "min",
    limit: un ? null : Number.isFinite(f.limit) ? round(f.limit) : null,
    margin,
    ok,
    ...(adv ? { advice: true as const } : {}),
    ...(un ? { unchecked: true as const, reason: f.says } : {}),
    status: un ? "unchecked" : adv ? "advice" : "checked",
    note: f.says,
  };
}

const matches = (spec: Spec, id: string) => spec.tests.some((re) => re.test(id));

/** Run all six shop studies in dependency order and collect the seven budgets. A study that throws leaves its rows unchecked with the reason. */
export function ledger(plan: ShopPlan, e: unknown): Ledger {
  const findings: Finding[] = [];
  const ran: Record<string, string | null> = {};
  for (const id of LEDGER_ORDER) {
    try {
      const r = shopStudy(plan, e, id, id === "shop-air" ? { season: undefined } : undefined);
      findings.push(...r.findings);
      ran[id] = null;
    } catch (err) {
      ran[id] = (err as Error).message || "the study could not run";
    }
  }
  const budgets: Budget[] = [];
  const rows: LedgerRow[] = [];
  for (const spec of SPECS) {
    const mine = findings.filter((f) => matches(spec, f.id));
    let out: LedgerRow[];
    if (ran[spec.study]) {
      const why = "The " + spec.study + " study could not run: " + ran[spec.study];
      out = [{ id: spec.study, study: spec.study, name: spec.name, used: null, unit: "", direction: "min", limit: null, margin: null, ok: null, unchecked: true, status: "unchecked", reason: why, note: why }];
    } else if (!mine.length) {
      const why = "No check from " + spec.study + " matches this budget yet.";
      out = [{ id: spec.study, study: spec.study, name: spec.name, used: null, unit: "", direction: "min", limit: null, margin: null, ok: null, unchecked: true, status: "unchecked", reason: why, note: why }];
    } else out = mine.map((f) => fromFinding(f, spec.study));
    // An unrun study blocks this budget, rather than leaving it looking empty or green.
    const state: BudgetState = out.some((r) => r.ok === false && !r.advice) ? "short" : out.some((r) => r.ok === null) ? "blocked" : out.some((r) => r.ok === false && r.advice) ? "advice" : "ok";
    budgets.push({ id: spec.id, name: spec.name, state, rows: out });
    rows.push(...out);
  }
  const failed = rows.filter((r) => r.ok === false && !r.advice).length;
  const advice = rows.filter((r) => r.ok === false && r.advice).length;
  const blocked = budgets.filter((b) => b.state === "blocked").map((b) => b.id);
  return { rows, budgets, failed, advice, blocked };
}

/** One line per budget, for a tool answer. */
export function ledgerLines(l: Ledger): string[] {
  return l.budgets.map((b) => {
    if (b.state === "blocked") return "- " + b.name + ": not checked. " + (b.rows.find((r) => r.reason)?.reason ?? "");
    if (b.state === "short")
      return (
        "- " +
        b.name +
        ": " +
        b.rows.filter((r) => r.ok === false && !r.advice).length +
        " short. " +
        b.rows
          .filter((r) => r.ok === false && !r.advice)
          .map((r) => r.note)
          .join(" ")
      );
    if (b.state === "advice") return "- " + b.name + ": met, " + b.rows.filter((r) => r.ok === false && r.advice).length + " to do first. ";
    return "- " + b.name + ": met.";
  });
}
