// Shop cost panel: the seven checks, low / expected / high build range with the ceiling marked,
// group breakdown, top cost drivers, unpriced lines and run economics. Every number comes from shopCost.
import { useMemo } from "react";
import type { Finding } from "../lab/finding";
import { shopCost, type CostResult, type Driver, type GroupTotal, type OperatingCost } from "../lab/shop/cost";
import type { ShopPlan } from "../shop/plan";

const usd = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pct = (v: number) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : "—");
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const GROUP_NAME: Record<GroupTotal["group"], string> = { core: "Core", fabricated: "Fabricated", electrical: "Electrical", labour: "Labour", install: "Installation", allowance: "Allowance" };
const badge = (f: Pick<Finding, "ok" | "advice">): React.CSSProperties => ({
  display: "inline-block",
  minWidth: 52,
  textAlign: "center",
  fontSize: 10.5,
  fontWeight: 700,
  padding: "1px 7px",
  borderRadius: 999,
  color: f.ok ? "#14532d" : f.advice ? "#713f12" : "#7f1d1d",
  background: f.ok ? "#dcfce7" : f.advice ? "#fef3c7" : "#fee2e2",
  border: `1px solid ${f.ok ? "#86efac" : f.advice ? "#fcd34d" : "#fca5a5"}`,
});
const F = (r: CostResult, id: string) => r.findings.find((f) => f.id === "shop-cost." + id);

/** Horizontal low-to-high bar with the expected total and, when set, the ceiling. */
export function CostRangeBar({ result, width = 1040 }: { result: CostResult; width?: number }) {
  const t = result.totals?.total,
    ceilingData = result.ceiling,
    ceiling = ceilingData?.usd ?? null;
  if (!t) {
    const why = F(result, "unpriced-lines")?.says ?? "The cost study needs priced lines.";
    return (
      <div className="u-cost-range" style={{ border: "1px solid #d8dee6", borderRadius: 8, padding: 12, background: "#fbfcfe", fontSize: 12, color: "#334155" }}>
        No build total yet: {why}
      </div>
    );
  }
  const left = 30,
    right = width - 30,
    plotW = Math.max(80, right - left),
    hi = Math.max(t.high, ceiling ?? 0, 1);
  const x = (v: number) => left + (Math.max(0, Math.min(hi, v)) / hi) * plotW;
  const lowX = x(t.low),
    expX = x(t.expected),
    highX = x(t.high),
    ceilX = ceiling !== null ? x(ceiling) : null;
  const title = ceiling !== null ? `Build cost range: low ${usd(t.low)}, expected ${usd(t.expected)}, high ${usd(t.high)}. Ceiling ${usd(ceiling)}.` : `Build cost range: low ${usd(t.low)}, expected ${usd(t.expected)}, high ${usd(t.high)}. No ceiling is set.`;
  return (
    <div className="u-cost-range" style={{ border: "1px solid #d8dee6", borderRadius: 8, padding: 10, background: "#fbfcfe" }}>
      <svg viewBox={`0 0 ${width} 104`} width="100%" role="img" aria-label={title} style={{ display: "block", minWidth: 520 }}>
        <title>{title}</title>
        <desc>Low, expected and high build totals with contingency, compared with the build cost ceiling when one is set.</desc>
        <line x1={left} y1={54} x2={right} y2={54} stroke="#cbd5e1" strokeWidth={1} />
        <rect x={lowX} y={46} width={Math.max(2, highX - lowX)} height={16} rx={4} fill="#99f6e4" stroke="#0f766e" />
        <line x1={lowX} y1={38} x2={lowX} y2={70} stroke="#0f766e" strokeWidth={1.5} />
        <line x1={highX} y1={38} x2={highX} y2={70} stroke="#0f766e" strokeWidth={1.5} />
        <circle cx={expX} cy={54} r={6} fill="#0f766e" stroke="#ffffff" strokeWidth={2} />
        {ceilX !== null && (
          <g>
            <line x1={ceilX} y1={24} x2={ceilX} y2={78} stroke={ceiling! >= t.expected ? "#b45309" : "#b91c1c"} strokeWidth={2} strokeDasharray="5 4" />
            <text x={Math.min(width - 150, Math.max(10, ceilX - 40))} y={16} fontSize={11} fontWeight={700} fill={ceiling! >= t.expected ? "#92400e" : "#991b1b"}>
              Ceiling {usd(ceiling)}
            </text>
          </g>
        )}
        <text x={Math.min(right - 70, Math.max(left, lowX))} y={90} textAnchor="middle" fontSize={11} fill="#0f766e">
          Low {usd(t.low)}
        </text>
        <text x={Math.min(right - 80, Math.max(left + 80, expX))} y={34} textAnchor="middle" fontSize={11} fontWeight={700} fill="#0f766e">
          Expected {usd(t.expected)}
        </text>
        <text x={Math.min(right - 70, Math.max(left + 140, highX))} y={90} textAnchor="middle" fontSize={11} fill="#0f766e">
          High {usd(t.high)}
        </text>
      </svg>
      <p style={{ fontSize: 11, color: ceiling !== null ? "#334155" : "#7a5b14", margin: "2px 4px 0" }}>
        {ceilingData ? `Contingency ${result.totals!.contingency.pct}% is added to each total; ceiling ${usd(ceilingData.usd)}. Expected margin ${ceilingData.expectedMargin.toFixed(3)}×, high margin ${ceilingData.highMargin.toFixed(3)}×.` : "No ceiling is set, so this cannot pass or fail."}
      </p>
    </div>
  );
}

/** The seven cost findings, worst first, as the study returned them. */
export function CostFindings({ findings }: { findings: Finding[] }) {
  return (
    <div className="u-cost-findings" style={{ border: "1px solid #d8dee6", borderRadius: 8, background: "#fbfcfe", padding: "6px 12px" }}>
      {findings.map((f) => (
        <div key={f.id} data-finding={f.id} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "5px 0", borderBottom: "1px solid #edf0f4", fontSize: 12, lineHeight: 1.45 }}>
          <span style={badge(f)}>{f.ok ? "OK" : f.advice ? "To do" : "FAILS"}</span>
          <span>
            <strong>{f.name}:</strong> {f.says}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CostGroupsTable({ result }: { result: CostResult }) {
  const rows = result.groups.filter((g) => g.lines > 0);
  const t = result.totals;
  return (
    <div className="u-cost-groups" style={{ overflow: "auto", border: "1px solid #d8dee6", borderRadius: 8, background: "#fbfcfe" }}>
      <table className="u-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <caption style={{ textAlign: "left", padding: "8px 10px", fontWeight: 700 }}>Build cost by group</caption>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Group</th>
            <th>Lines</th>
            <th>Low</th>
            <th>Expected</th>
            <th>High</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.group}>
              <td style={{ textAlign: "left" }}>{GROUP_NAME[g.group]}</td>
              <td style={{ textAlign: "right" }}>{g.lines}</td>
              <td style={{ textAlign: "right" }}>{usd(g.subtotal.low)}</td>
              <td style={{ textAlign: "right" }}>{usd(g.subtotal.expected)}</td>
              <td style={{ textAlign: "right" }}>{usd(g.subtotal.high)}</td>
            </tr>
          ))}
          {t && (
            <>
              <tr style={{ fontWeight: 700 }}>
                <td style={{ textAlign: "left" }}>Subtotal</td>
                <td />
                <td style={{ textAlign: "right" }}>{usd(t.subtotal.low)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.subtotal.expected)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.subtotal.high)}</td>
              </tr>
              <tr>
                <td style={{ textAlign: "left" }}>Contingency ({t.contingency.pct}%)</td>
                <td />
                <td style={{ textAlign: "right" }}>{usd(t.contingency.low)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.contingency.expected)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.contingency.high)}</td>
              </tr>
              <tr style={{ fontWeight: 700 }}>
                <td style={{ textAlign: "left" }}>Total</td>
                <td />
                <td style={{ textAlign: "right" }}>{usd(t.total.low)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.total.expected)}</td>
                <td style={{ textAlign: "right" }}>{usd(t.total.high)}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Top cost drivers as horizontal bars, largest expected spend first. */
export function CostDriversChart({ drivers, width = 1040, limit = 12 }: { drivers: Driver[]; width?: number; limit?: number }) {
  const rows = drivers.slice(0, limit);
  if (!rows.length)
    return (
      <div className="u-cost-drivers" style={{ border: "1px solid #d8dee6", borderRadius: 8, padding: 12, background: "#fbfcfe", fontSize: 12 }}>
        No cost drivers yet: add priced lines.
      </div>
    );
  const labelW = 300,
    valW = 150,
    plotW = Math.max(120, width - labelW - valW - 20),
    rowH = 24,
    height = rows.length * rowH + 30,
    max = Math.max(1, ...rows.map((d) => d.expected));
  return (
    <div className="u-cost-drivers" style={{ overflow: "auto", border: "1px solid #d8dee6", borderRadius: 8, background: "#fbfcfe" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Top cost drivers" style={{ display: "block", minWidth: 600 }}>
        <title>Top cost drivers</title>
        <desc>The largest lines by expected cost and their share of the expected build subtotal.</desc>
        <text x={10} y={16} fontSize={12} fontWeight={700} fill="#1f2937">
          Top cost drivers (expected, share of subtotal)
        </text>
        {rows.map((d, i) => {
          const y = 26 + i * rowH,
            w = (d.expected / max) * plotW;
          return (
            <g key={d.id}>
              <text x={10} y={y + 13} fontSize={11} fill="#334155">
                {cut(d.item, 44)}
              </text>
              <rect x={labelW} y={y + 3} width={plotW} height={14} rx={3} fill="#e2e8f0" />
              <rect x={labelW} y={y + 3} width={Math.max(2, w)} height={14} rx={3} fill="#0f766e" />
              <text x={labelW + plotW + 10} y={y + 14} fontSize={11} fill="#0f766e">
                {usd(d.expected)} ({pct(d.share)})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CostUnpriced({ result }: { result: CostResult }) {
  const missing = new Set(result.unpriced);
  const rows = result.lines.filter((l) => missing.has(l.id));
  return (
    <div className="u-cost-unpriced" style={{ border: "1px solid #d8dee6", borderRadius: 8, background: "#fbfcfe", padding: "8px 12px", fontSize: 12 }}>
      <strong>Unpriced lines</strong>
      {rows.length === 0 ? (
        <p style={{ margin: "6px 0 0", color: "#334155" }}>Every line has a price.</p>
      ) : (
        <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
          {rows.map((l) => (
            <li key={l.id}>
              <span style={{ ...badge({ ok: false }), minWidth: "auto", marginRight: 6 }}>needs quote</span>
              {l.item} <span style={{ color: "#64748b" }}>({l.id})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CostOperatingTable({ operating }: { operating: OperatingCost | null }) {
  if (!operating)
    return (
      <div className="u-cost-operating" style={{ border: "1px solid #d8dee6", borderRadius: 8, padding: 12, background: "#fbfcfe", fontSize: 12 }}>
        No run cost until every line is priced.
      </div>
    );
  const rows: [string, string, string][] = [
    ["Electricity", `${operating.kwh.toFixed(1)} kWh`, usd(operating.electricity)],
    ["Consumables", "", usd(operating.consumables)],
    ["Tool wear", "", usd(operating.toolWear)],
    ["Maintenance reserve", "", usd(operating.maintenance)],
    ["Fixed cost per run", "", usd(operating.fixedRunCost)],
    ["Stock for kits", "", usd(operating.stockRun)],
    ["Cost per run", "", usd(operating.costPerRun)],
    ["Average cost per kit", "", usd(operating.costPerKit)],
  ];
  return (
    <div className="u-cost-operating" style={{ overflow: "auto", border: "1px solid #d8dee6", borderRadius: 8, background: "#fbfcfe" }}>
      <table className="u-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <caption style={{ textAlign: "left", padding: "8px 10px", fontWeight: 700 }}>Operating cost per run and per kit</caption>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Term</th>
            <th style={{ textAlign: "left" }}>Use</th>
            <th style={{ textAlign: "right" }}>Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, use, cost]) => (
            <tr key={name}>
              <td style={{ textAlign: "left" }}>{name}</td>
              <td style={{ textAlign: "left" }}>{use}</td>
              <td style={{ textAlign: "right" }}>{cost}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="u-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, borderTop: "1px solid #d8dee6" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Kit</th>
            <th>Qty</th>
            <th>Stock each</th>
            <th>Fixed share</th>
            <th>Cost each</th>
          </tr>
        </thead>
        <tbody>
          {operating.kits.map((k, i) => (
            <tr key={i}>
              <td style={{ textAlign: "left" }}>{k.name}</td>
              <td style={{ textAlign: "right" }}>{k.qty}</td>
              <td style={{ textAlign: "right" }}>{usd(k.stockEach)}</td>
              <td style={{ textAlign: "right" }}>{usd(k.shareRun)}</td>
              <td style={{ textAlign: "right" }}>{usd(k.costEach)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type CostPanelProps = {
  /** A shop-cost result — from shopStudy, the toolbox, or shopCost. */
  result?: CostResult;
  /** A shop plan to run the cost study on when no result is handed in. */
  plan?: ShopPlan;
  title?: string;
};

/** The panel shown beside the shop cost study: findings, range, groups, drivers, unpriced lines and run cost. */
export function CostPanel({ result, plan, title = "Shop cost" }: CostPanelProps) {
  const got = useMemo(() => result ?? (plan ? shopCost(plan) : null), [result, plan]);
  if (!got) return null;
  return (
    <section className="u-cost" aria-label={title} style={{ fontFamily: "inherit", color: "#1f2937", display: "grid", gap: 10 }}>
      <h3 style={{ fontSize: 14, margin: "0 0 2px" }}>{title}</h3>
      <p style={{ fontSize: 10.5, color: "#7a5b14", margin: 0 }}>Design-stage estimates in USD. A placeholder is never a quote; supplier quotes replace estimates line by line, and the ceiling covers failed iterations only when allow.iterations is priced.</p>
      <CostRangeBar result={got} />
      <CostFindings findings={got.findings} />
      <CostGroupsTable result={got} />
      <CostDriversChart drivers={got.drivers} />
      <CostUnpriced result={got} />
      <CostOperatingTable operating={got.operating} />
    </section>
  );
}

export default CostPanel;
