// The safety file contents for make_files: hazard log, functions, stop budget, checklist, fire chain and forbidden uses.
// Refused unless every non-advice safety check passes. A plan flag is still not a test report.
import type { Finding } from "../lab/finding";
import { shopSafety, type SafetyResult } from "../lab/shop/safety";
import type { ShopPlan } from "./plan";

const esc = (x: unknown): string => {
  const s = String(x ?? "");
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = (header: string[], rows: unknown[][]): string => [header.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";

export type SafetyPack = {
  /** True only when every non-advice safety check passes. */
  allowed: boolean;
  /** Ids of failing checks that block the file. */
  blocking: string[];
  /** File path (under safety/) to contents. Empty when allowed is false. */
  files: Record<string, string>;
};

/** Build the safety file pack. Refused if any non-advice finding fails. */
export function safetyPack(input: SafetyResult | ShopPlan): SafetyPack {
  const result: SafetyResult = input && Array.isArray((input as SafetyResult).findings) && Array.isArray((input as SafetyResult).hazardLog) ? (input as SafetyResult) : shopSafety(input as ShopPlan);
  const blocking = result.findings.filter((f) => !f.advice && !f.ok).map((f) => f.id);
  if (blocking.length) return { allowed: false, blocking, files: {} };

  const hazardLog = csv(
    ["id", "hazard", "modules", "severity", "initial_likelihood", "initial_score", "control", "by_function_or_fact", "done", "residual_likelihood", "residual_score", "above_tolerance", "status"],
    result.hazardLog.map((r) => [r.id, r.hazard, r.modules.join("; "), r.severity, r.initialLikelihood, r.initialScore, r.control, r.byFunctionOrFact, r.done, r.residualLikelihood, r.residualScore, r.aboveTolerance, r.status]),
  );

  const functions = csv(
    ["id", "name", "hazard_ids", "S", "F", "P", "plr", "category", "device", "pl", "passes", "margin", "evidence", "covers"],
    result.functions.map((r) => [r.id, r.name, r.hazardIds.join("; "), r.S ?? "", r.F ?? "", r.P ?? "", r.plr, r.category, r.device, r.pl, r.passes, r.margin, r.evidence, r.covers.join("; ")]),
  );

  const stopBudget = csv(
    ["module", "type", "motion", "stop_cat", "trigger", "t_detect_ms", "t_logic_ms", "t_output_ms", "t_motion_ms", "total_ms", "limit_ms", "passes"],
    result.stopBudget.map((r) => [r.module, r.type, r.motion, r.stopCat ?? "", r.trigger, r.tDetectMs, r.tLogicMs, r.tOutputMs, r.tMotionMs ?? "", r.totalMs ?? "", r.limitMs, r.passes]),
  );

  const fireChain = csv(
    ["id", "item", "in_place", "from"],
    result.fireChain.map((r) => [r.id, r.name, r.inPlace, r.from]),
  );
  const forbidden = csv(
    ["id", "guard", "in_place", "from"],
    result.forbidden.map((r) => [r.id, r.name, r.inPlace, r.from]),
  );

  const lines: string[] = [];
  lines.push("# Before the first unattended run");
  lines.push("");
  lines.push("Design screen for this revision only. Each item is design, test or sign; test and sign items need dated, signed evidence.");
  lines.push("");
  if (result.laserNote) {
    lines.push("> " + result.laserNote);
    lines.push("");
  }
  lines.push("| # | Kind | Item | Status | Still missing | Who signs |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const c of result.checklist) {
    lines.push(`| ${esc(c.id)} | ${esc(c.kind)} | ${esc(c.item)} | ${c.done ? "done" : "open"} | ${esc(c.missing || "—")} | ${esc(c.whoSigns)} |`);
  }
  lines.push("");
  lines.push("This is a design screen, not a certification — a qualified safety engineer signs the real safety file.");
  lines.push("");
  const checklist = lines.join("\n");

  return {
    allowed: true,
    blocking: [],
    files: {
      "hazard-log.csv": hazardLog,
      "safety-functions.csv": functions,
      "stop-budget.csv": stopBudget,
      "before-first-run.md": checklist,
      "fire-chain.csv": fireChain,
      "forbidden.csv": forbidden,
    },
  };
}

/** Names of checks blocking the safety file, for a plain refusal message. */
export function safetyBlockers(findings: Finding[]): Finding[] {
  return findings.filter((f) => !f.advice && !f.ok);
}
