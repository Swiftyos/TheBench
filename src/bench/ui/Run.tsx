// Production run panel: the station-by-station timeline strip and utilisation bar chart,
// drawn from a shop-run result. Every number comes from the study; the panel works nothing out.
import { useMemo } from "react";
import { runShop, type RunOverrides, type RunResult } from "../lab/shop/run";
import type { ShopPlan } from "../shop/plan";

const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "—");
const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const JOB_COLOURS = ["#3b82f6", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b", "#ef4444", "#14b8a6", "#8f938b", "#ec4899", "#6366f1"];

/** Station timeline strip with the shift limit mark and changeover blocks. */
export function RunTimeline({ result, width = 1040 }: { result: RunResult; width?: number }) {
  const p = result.plot;
  const left = 86;
  const right = 18;
  const top = 26;
  const rowH = 26;
  const stripH = 18;
  const plotW = Math.max(160, width - left - right);
  const rows = p.stations.length;
  const height = top + Math.max(1, rows) * rowH + 28;
  const xMax = Math.max(1, p.xMaxMin);
  const xOf = (min: number) => left + (Math.max(0, Math.min(xMax, min)) / xMax) * plotW;
  const jobs = [...new Set(p.blocks.map((b) => b.job))];
  const colOf = (job: string) => JOB_COLOURS[Math.max(0, jobs.indexOf(job)) % JOB_COLOURS.length];
  const deadlineX = xOf(p.deadlineMin);
  const ticks = Math.max(2, Math.min(12, Math.floor(plotW / 90)));
  const tickMarks = Array.from({ length: ticks + 1 }, (_, i) => (i / ticks) * xMax);

  return (
    <div className="u-run-timeline" style={{ overflow: "auto", border: "1px solid #3a3d41", borderRadius: 8, background: "#17191b" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Production run station timeline" style={{ minWidth: 720, display: "block" }}>
        <title>Production run station timeline</title>
        <desc>Each station row shows processing blocks by job and changeover stops, against the {fmt(p.deadlineMin, 0)} min shift limit.</desc>
        <text x={left} y={16} fontSize={12} fontWeight={700} fill="#eceae2">
          Station timeline (min)
        </text>
        <text x={width - right} y={16} textAnchor="end" fontSize={10} fill="#f0c36a">
          Illustrative schedule — not a measured production guarantee
        </text>
        {tickMarks.map((t, i) => (
          <g key={`tick-${i}`}>
            <line x1={xOf(t)} y1={top - 4} x2={xOf(t)} y2={top + rows * rowH} stroke="#2a2d30" strokeWidth={1} />
            <text x={xOf(t)} y={top + rows * rowH + 14} textAnchor="middle" fontSize={9} fill="#8f938b">
              {fmt(t, 0)}
            </text>
          </g>
        ))}
        {p.stations.map((st, row) => {
          const y = top + row * rowH;
          const blocks = p.blocks.filter((b) => b.station === st);
          return (
            <g key={st}>
              <text x={left - 7} y={y + rowH / 2 + 3} textAnchor="end" fontSize={10} fill="#cfd0c9" fontWeight={600}>
                {short(st, 12)}
              </text>
              <rect x={left} y={y + 3} width={plotW} height={stripH} rx={2} fill="#1d2023" />
              {blocks.map((b, i) => {
                const x0 = xOf(b.startMin);
                const x1 = xOf(Number.isFinite(b.endMin) ? b.endMin : xMax);
                return (
                  <rect key={i} x={x0} y={y + 3} width={Math.max(1, x1 - x0)} height={stripH} rx={2} fill={b.kind === "changeover" ? "#f59e0b" : colOf(b.job)} opacity={b.kind === "changeover" ? 0.9 : 0.82}>
                    <title>{`${st}: ${b.kind === "changeover" ? "changeover" : b.job}, ${fmt(b.startMin)}–${fmt(b.endMin)} min`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
        <line x1={deadlineX} y1={top - 5} x2={deadlineX} y2={top + rows * rowH + 2} stroke="#f87171" strokeWidth={1.6} strokeDasharray="4 3" />
        <text x={Math.min(deadlineX + 4, width - right - 76)} y={top - 8} fontSize={9.5} fill="#f87171" fontWeight={700}>
          {fmt(p.deadlineMin, 0)} min limit
        </text>
      </svg>
    </div>
  );
}

/** Utilisation bars by station; the busiest station (the bottleneck) is highlighted. */
export function RunUtilisation({ result, width = 1040 }: { result: RunResult; width?: number }) {
  const rows = result.plot.utilisation;
  const bottleneck = rows.reduce((best, r) => (r.sharePct > best.sharePct ? r : best), rows[0] ?? { station: "—", sharePct: 0 });
  const labelW = 96;
  const valueW = 52;
  const gap = 7;
  const barH = 17;
  const height = 28 + Math.max(1, rows.length) * (barH + gap) + 8;
  const barW = Math.max(100, width - labelW - valueW - 36);
  return (
    <div className="u-run-utilisation" style={{ overflow: "auto", border: "1px solid #3a3d41", borderRadius: 8, background: "#17191b", marginTop: 10 }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Station utilisation bar chart" style={{ minWidth: 620, display: "block" }}>
        <title>Station utilisation bar chart</title>
        <desc>Percentage of the measured run each station is busy; the bottleneck station is highlighted.</desc>
        <text x={16} y={18} fontSize={12} fontWeight={700} fill="#eceae2">
          Station utilisation (% of run)
        </text>
        {rows.map((r, i) => {
          const y = 28 + i * (barH + gap);
          const hot = r.station === bottleneck.station && rows.length > 0;
          const w = Math.max(1, (Math.max(0, Math.min(100, r.sharePct)) / 100) * barW);
          return (
            <g key={r.station}>
              <text x={labelW - 7} y={y + barH - 4} textAnchor="end" fontSize={10} fill={hot ? "#f87171" : "#cfd0c9"} fontWeight={hot ? 700 : 500}>
                {short(r.station, 14)}
              </text>
              <rect x={labelW} y={y} width={barW} height={barH} rx={3} fill="#202326" />
              <rect x={labelW} y={y} width={w} height={barH} rx={3} fill={hot ? "#f87171" : "#3b82f6"} />
              <text x={labelW + barW + 7} y={y + barH - 4} fontSize={10} fill={hot ? "#f87171" : "#cfd0c9"} fontWeight={hot ? 700 : 500}>
                {fmt(r.sharePct)}%{hot ? " bottleneck" : ""}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Both charts together, as the run_chart view. */
export function RunChart({ result, width = 1040 }: { result: RunResult; width?: number }) {
  return (
    <div className="u-run-chart">
      <RunTimeline result={result} width={width} />
      <RunUtilisation result={result} width={width} />
    </div>
  );
}

export type RunPanelProps = {
  /** A shop-run result — from shopStudy, the toolbox, or runShop. */
  result?: RunResult;
  /** A shop plan to run when no result is handed in. */
  plan?: ShopPlan;
  overrides?: RunOverrides;
  title?: string;
};

/** The panel shown beside the production-run study: timeline strip above the utilisation chart. */
export function RunPanel({ result, plan, overrides, title = "Production run" }: RunPanelProps) {
  const got = useMemo(() => result ?? (plan ? runShop(plan, overrides ?? {}) : null), [result, plan, overrides]);
  if (!got) return null;
  const finish = got.findings.find((f) => f.id === "shop-run.finish");
  const bottleneck = got.plot.utilisation.reduce((best, r) => (r.sharePct > best.sharePct ? r : best), got.plot.utilisation[0]);
  return (
    <section className="u-run" aria-label={title} style={{ fontFamily: "inherit", color: "#eceae2" }}>
      <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>{title}</h3>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 11.5, marginBottom: 8, color: "#cfd0c9" }}>
        <span>
          <strong>Finish:</strong> {got.finishMin === null ? "not finished" : `${fmt(got.finishMin)} min`}
        </span>
        <span>
          <strong>Transfers:</strong> {got.transfers}
        </span>
        <span>
          <strong>Trays:</strong> {got.traysPeak} of {got.traysAvailable}
        </span>
        <span>
          <strong>Bottleneck:</strong> {bottleneck ? `${bottleneck.station} (${fmt(bottleneck.sharePct)}%)` : "—"}
        </span>
      </div>
      {finish && <p style={{ fontSize: 11.5, margin: "0 0 8px", color: finish.ok ? "#86efac" : "#f87171" }}>{finish.says}</p>}
      <RunChart result={got} />
    </section>
  );
}

export default RunPanel;
