// Safety panel: hazard log grid, function evidence table, stopping-time bars and the before-first-run list.
// Every number comes from the study's data; the panel itself works nothing out.
import { useMemo } from "react";
import { shopSafety, type BudgetRow, type FunctionRow, type HazardRow, type SafetyResult } from "../lab/shop/safety";
import type { ShopPlan } from "../shop/plan";

const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "—");
const badge = (ok: boolean): React.CSSProperties => ({
  display: "inline-block",
  fontSize: 10.5,
  fontWeight: 700,
  padding: "1px 7px",
  borderRadius: 999,
  color: ok ? "#86efac" : "#fca5a5",
  background: ok ? "#1b3325" : "#3a2219",
  border: `1px solid ${ok ? "#86efac" : "#fca5a5"}`,
});

/** Severity × likelihood grid with one chip per hazard; outer score colours the cell. */
export function HazardMatrix({ hazardLog }: { hazardLog: HazardRow[] }) {
  const unique = [...new Map(hazardLog.map((r) => [r.id, r])).values()];
  const rows = [4, 3, 2, 1];
  const cols = [1, 2, 3, 4, 5];
  const cellStyle = (s: number, l: number): React.CSSProperties => {
    const score = s * l;
    const bg = score > 16 ? "#3a2219" : score > 8 ? "#332b18" : "#1b3325";
    return { border: "1px solid #3a3d41", background: bg, borderRadius: 6, padding: 5, minHeight: 54, verticalAlign: "top" };
  };
  return (
    <div style={{ overflow: "auto" }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 4, width: "100%", minWidth: 640, fontSize: 11 }}>
        <caption style={{ textAlign: "left", fontSize: 12, fontWeight: 700, padding: "0 0 6px" }}>Hazard log — severity (rows) × likelihood (columns)</caption>
        <thead>
          <tr>
            <th style={{ fontSize: 10, color: "#8f938b" }}>S \ L</th>
            {cols.map((l) => (
              <th key={l} style={{ fontSize: 10, color: "#8f938b" }}>
                L{l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s}>
              <th style={{ fontSize: 10, color: "#8f938b" }}>S{s}</th>
              {cols.map((l) => {
                const inCell = unique.filter((r) => r.severity === s && r.residualLikelihood === l);
                return (
                  <td key={l} style={cellStyle(s, l)}>
                    <div style={{ fontSize: 9.5, color: "#8f938b", marginBottom: 2 }}>
                      score {s * l}
                      {s * l > 8 ? " · over tolerance" : ""}
                    </div>
                    {inCell.map((r) => (
                      <div
                        key={r.id}
                        title={`${r.hazard}: ${r.status}`}
                        style={{ fontSize: 10, lineHeight: 1.35, padding: "1px 4px", marginBottom: 2, borderRadius: 4, background: "rgba(255,255,255,0.07)", border: `1px solid ${r.status === "controlled" ? "#86efac" : r.status === "above tolerance" ? "#fca5a5" : "#3a3d41"}` }}
                      >
                        <strong>{r.id}</strong>
                        {r.residualLikelihood !== r.initialLikelihood ? ` (was L${r.initialLikelihood})` : ""}
                        <span style={{ marginLeft: 4 }}>{r.status === "controlled" ? "✓" : "open"}</span>
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Required safety functions and their evidence status. */
export function SafetyFunctionsTable({ rows }: { rows: FunctionRow[] }) {
  return (
    <div style={{ overflow: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 760, fontSize: 11 }}>
        <caption style={{ textAlign: "left", fontSize: 12, fontWeight: 700, padding: "8px 0 6px" }}>Safety functions and evidence</caption>
        <thead>
          <tr style={{ textAlign: "left", color: "#a3a49d" }}>
            <th style={{ padding: "3px 6px" }}>Function</th>
            <th style={{ padding: "3px 6px" }}>S F P</th>
            <th style={{ padding: "3px 6px" }}>PLr</th>
            <th style={{ padding: "3px 6px" }}>Category</th>
            <th style={{ padding: "3px 6px" }}>Calculated PL</th>
            <th style={{ padding: "3px 6px" }}>Evidence</th>
            <th style={{ padding: "3px 6px" }}>Covers</th>
            <th style={{ padding: "3px 6px" }}>Verdict</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>
                <strong>{r.name}</strong>
                <div style={{ fontSize: 9.5, color: "#8f938b" }}>{r.id}</div>
              </td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>
                {r.S ?? "—"} {r.F ?? "—"} {r.P ?? "—"}
              </td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>{r.plr || "—"}</td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>{r.category || "—"}</td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>{r.pl || "—"}</td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>{r.evidence}</td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>{r.covers.length ? `${r.covers.length} entries` : "missing"}</td>
              <td style={{ padding: "3px 6px", borderTop: "1px solid #2a2d30" }}>
                <span style={badge(r.passes)}>{r.passes ? "evidenced" : "missing"}</span>
                {!r.passes && r.reasons.length > 0 && <div style={{ fontSize: 9.5, color: "#fca5a5", marginTop: 2 }}>{r.reasons[0]}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Worst stopping time per module against the budget line; missing enclosed times show hollow. */
export function StopBudgetBars({ rows, limitMs }: { rows: BudgetRow[]; limitMs: number }) {
  const mods = [...new Set(rows.map((r) => r.module))];
  const perMod = mods.map((id) => {
    const mine = rows.filter((r) => r.module === id);
    const known = mine.filter((r) => r.totalMs !== null);
    const worst = known.reduce<BudgetRow | null>((w, r) => (!w || (r.totalMs ?? 0) > (w.totalMs ?? 0) ? r : w), null);
    return { id, type: mine[0]?.type ?? "", worst, missing: known.length === 0, anyMissing: mine.some((r) => r.missing) };
  });
  const maxMs = Math.max(limitMs, ...perMod.map((m) => m.worst?.totalMs ?? 0)) * 1.08;
  const W = 520;
  const rowH = 22;
  return (
    <div style={{ overflow: "auto" }}>
      <svg viewBox={`0 0 ${W + 190} ${perMod.length * rowH + 42}`} width="100%" role="img" aria-label="Stop-time budget by module" style={{ minWidth: 620, display: "block" }}>
        <title>Stop-time budget by module</title>
        <text x={0} y={12} fontSize={12} fontWeight={700} fill="#eceae2">
          Worst stopping time by module (ms)
        </text>
        <text x={W + 190} y={12} textAnchor="end" fontSize={10} fill="#f0c36a">
          limit {limitMs} ms
        </text>
        <line x1={190 + (limitMs / maxMs) * W} x2={190 + (limitMs / maxMs) * W} y1={18} y2={perMod.length * rowH + 28} stroke="#f87171" strokeWidth={1.5} strokeDasharray="4 3" />
        {perMod.map((m, i) => {
          const y = 22 + i * rowH;
          const total = m.worst?.totalMs ?? null;
          const w = total !== null ? Math.max(2, (total / maxMs) * W) : 0;
          const ok = total !== null && total <= limitMs;
          return (
            <g key={m.id}>
              <text x={184} y={y + 13} textAnchor="end" fontSize={10} fill="#cfd0c9">
                {m.id}
              </text>
              {total !== null ? (
                <>
                  <rect x={190} y={y + 3} width={w} height={13} rx={2} fill={ok ? "#34d399" : "#f87171"} />
                  <text x={194 + w} y={y + 13} fontSize={9.5} fill={ok ? "#86efac" : "#fca5a5"}>
                    {fmt(total, 0)} ms ({m.worst?.trigger})
                  </text>
                </>
              ) : (
                <>
                  <rect x={190} y={y + 3} width={44} height={13} rx={2} fill="none" stroke="#a3a49d" strokeDasharray="3 2" />
                  <text x={240} y={y + 13} fontSize={9.5} fill="#a3a49d">
                    unknown time — {m.type} enclosed
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
      {perMod.some((m) => m.anyMissing) && <p style={{ fontSize: 10.5, color: "#f0c36a", margin: "4px 0 0" }}>Hollow bars have no maker's stopping time and block acceptance; a missing time is never treated as fast.</p>}
    </div>
  );
}

/** The sixteen before-first-run checklist items. */
export function FirstRunChecklist({ items }: { items: SafetyResult["checklist"] }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
        Before the first unattended run ({items.filter((c) => c.done).length} of {items.length})
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 6 }}>
        {items.map((c) => (
          <div key={c.id} style={{ fontSize: 10.5, border: `1px solid ${c.done ? "#86efac" : "#3a3d41"}`, borderRadius: 6, padding: "5px 7px", background: c.done ? "#1b2a21" : "#17191b" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <strong>
                {c.id} · {c.kind}
              </strong>
              <span style={badge(c.done)}>{c.done ? "done" : "open"}</span>
            </div>
            <div style={{ margin: "2px 0", color: "#cfd0c9" }}>{c.item}</div>
            {!c.done && <div style={{ color: "#fca5a5" }}>{c.missing}</div>}
            <div style={{ color: "#8f938b", fontSize: 9.5 }}>Signs: {c.whoSigns}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export type SafetyPanelProps = {
  /** A shop-safety result — from shopStudy, the toolbox, or shopSafety. */
  result?: SafetyResult;
  /** A shop plan to run the study on when no result is handed in. */
  plan?: ShopPlan;
  title?: string;
};

/** The panel shown beside the safety case: hazard grid, function evidence, stopping bars and checklist. */
export function SafetyPanel({ result, plan, title = "Safety case" }: SafetyPanelProps) {
  const got = useMemo(() => result ?? (plan ? shopSafety(plan) : null), [result, plan]);
  if (!got) return null;
  const stopFinding = got.findings.find((f) => f.id === "shop-safety.stop");
  return (
    <section className="u-safety" aria-label={title} style={{ fontFamily: "inherit", color: "#eceae2" }}>
      <h3 style={{ fontSize: 14, margin: "0 0 6px" }}>{title}</h3>
      <p style={{ fontSize: 10.5, color: "#f0c36a", margin: "0 0 8px" }}>Design screen only — not a certification, not permission to run. A qualified safety engineer signs the real safety file.</p>
      <div style={{ border: "1px solid #3a3d41", borderRadius: 8, padding: 10, background: "#17191b" }}>
        <HazardMatrix hazardLog={got.hazardLog} />
        <SafetyFunctionsTable rows={got.functions} />
        <div style={{ marginTop: 10, borderTop: "1px solid #2a2d30", paddingTop: 8 }}>
          <StopBudgetBars rows={got.stopBudget} limitMs={stopFinding?.limit ?? 500} />
        </div>
        <FirstRunChecklist items={got.checklist} />
        {got.laserNote && <p style={{ fontSize: 10.5, color: "#a3a49d", margin: "8px 0 0" }}>{got.laserNote}</p>}
      </div>
    </section>
  );
}

export default SafetyPanel;
