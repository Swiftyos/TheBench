// Power pack helpers: the load schedule and single-line files, and the checks that block a build pack.
import { shopPower, type LoadSchedule, type PowerResult } from "../lab/shop/power";
import type { Finding } from "../lab/finding";
import type { ShopPlan } from "./plan";

const esc = (v: unknown) => {
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** load-schedule.csv: the schedule as data, one row per circuit. */
export function loadScheduleCsv(schedule: LoadSchedule): string {
  const head = ["module", "name", "group", "phase", "connected_kw", "diversified_kw", "current_a", "breaker_a", "cable_mm2", "length_m", "ampacity_a", "drop_v", "drop_pct", "starter", "estop", "isolator", "meter"];
  const lines = [head.join(",")];
  for (const r of schedule.rows) {
    lines.push([r.module, r.name, r.group, r.phase, r.connectedKw, r.diversifiedKw, r.currentA, r.breakerA, r.cableMm2, r.lengthM, r.ampacityA, r.dropV, r.dropPct, r.starter, r.estop, r.isolator, r.meter].map(esc).join(","));
  }
  return lines.join("\n") + "\n";
}

/** single-line.json: the labelled nodes and edges of the single-line diagram. */
export function singleLineJson(result: PowerResult): string {
  return JSON.stringify(result.singleLine, null, 2) + "\n";
}

function table(rows: string[][]): string {
  const head = rows[0];
  const body = rows.slice(1).map((r) => "| " + r.join(" | ") + " |");
  return ["| " + head.join(" | ") + " |", "| " + head.map(() => "---").join(" | ") + " |", ...body].join("\n");
}

/** load-schedule.md: a plain-language summary of the schedule, totals, heat hand-off and checks. */
export function loadScheduleMarkdown(result: PowerResult): string {
  const s = result.schedule;
  const fails = result.findings.filter((f) => !f.ok && !f.advice);
  const lines: string[] = [];
  lines.push("# Load schedule", "");
  lines.push("This is a design screen, not wiring instructions or permission to energise.", "");
  lines.push("## Summary", "");
  lines.push("- Connected: " + s.totals.connectedKw.toFixed(2) + " kW");
  lines.push("- Diversified: " + s.totals.diversifiedKw.toFixed(2) + " kW (" + s.totals.kva.toFixed(2) + " kVA)");
  lines.push("- Service: " + s.service.amps + " A, " + s.service.volts + " V, " + s.service.kva.toFixed(2) + " kVA / " + s.service.kw.toFixed(2) + " kW");
  lines.push("- Largest phase current: " + s.totals.maxDemandA.toFixed(2) + " A (balanced line current " + s.totals.lineCurrentA.toFixed(2) + " A)");
  lines.push("- Phase imbalance: " + s.totals.phaseImbalancePct.toFixed(2) + " %");
  lines.push("- Heat hand-off: " + s.heatKw.low.toFixed(2) + "–" + s.heatKw.high.toFixed(2) + " kW");
  lines.push("- Worst motor start: " + (s.start ? s.start.module + " " + s.start.totalA.toFixed(2) + " A (" + s.start.factor + "×)" : "none modelled"));
  lines.push("- Blocking checks: " + (fails.length ? fails.map((f) => f.id).join(", ") : "none"), "");
  lines.push("## Groups", "");
  lines.push(table([["Group", "Circuits", "Connected kW", "Diversified kW", "kVA"], ...s.groups.map((g) => [g.label, String(g.modules), g.connectedKw.toFixed(2), g.diversifiedKw.toFixed(2), g.kva.toFixed(2)])]), "");
  lines.push("## Circuits", "");
  lines.push(
    table([
      ["Module", "Name", "Group", "Phase", "Connected kW", "Diversified kW", "I_b A", "I_n A", "mm²", "Length m", "I_z A", "Drop %"],
      ...s.rows.map((r) => [r.module, r.name, r.group, r.phase, r.connectedKw.toFixed(2), r.diversifiedKw.toFixed(2), r.currentA.toFixed(2), String(r.breakerA), String(r.cableMm2), String(r.lengthM), r.ampacityA.toFixed(2), r.dropPct.toFixed(2)]),
    ]),
    "",
  );
  lines.push("## Checks", "");
  lines.push(table([["Check", "Value", "Limit", "Unit", "Margin", "Verdict", "Says"], ...result.findings.map((f) => [f.id, f.value.toFixed(2), f.limit.toFixed(2), f.unit, f.margin.toFixed(2), f.advice ? "advice" : f.ok ? "ok" : "FAILS", f.says])]), "");
  return lines.join("\n") + "\n";
}

/** Blocking failures: every non-advice check that is not ok. */
export function powerBlockers(findings: Finding[]): Finding[] {
  return findings.filter((f) => !f.ok && !f.advice);
}

/** The three power pack files plus the blocking checks. A caller refuses the pack when blockers is not empty. */
export function powerPack(plan: ShopPlan): { files: Record<string, string>; blockers: Finding[] } {
  const result = shopPower(plan);
  const blockers = powerBlockers(result.findings);
  return {
    blockers,
    files: {
      "load-schedule.csv": loadScheduleCsv(result.schedule),
      "single-line.json": singleLineJson(result),
      "load-schedule.md": loadScheduleMarkdown(result),
    },
  };
}
