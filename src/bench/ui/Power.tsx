// Power panel: the single-line diagram and load schedule, drawn from a shop-power result.
// Every number here comes from the study's data; the panel itself works nothing out.
import { useMemo } from "react";
import { shopPower, type LoadSchedule, type PowerResult, type SingleLine, type SingleLineNode } from "../lab/shop/power";
import type { ShopPlan } from "../shop/plan";

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "—");

/** Where a chain node sits across the top of the single-line drawing. */
const CHAIN: SingleLineNode["kind"][] = ["supply", "main-switch", "meter", "door-disconnect", "bus"];

/** The single-line diagram as an SVG: supply chain, protected branches, 24 V trees and maintained supplies. */
export function PowerSingleLine({ singleLine, width = 1040 }: { singleLine: SingleLine; width?: number }) {
  const chain = CHAIN.map((kind) => singleLine.nodes.find((n) => n.kind === kind)).filter((n): n is SingleLineNode => !!n);
  // The main chain has one meter; sub-meters have their own kind.
  const branchIds = singleLine.nodes.filter((n) => n.kind === "module").map((n) => n.module ?? n.id.replace(/^module-/, ""));
  const nodeOf = (kind: SingleLineNode["kind"], module: string) => singleLine.nodes.find((n) => n.kind === kind && n.module === module);
  const rowH = 26;
  const top = 16;
  const chainY = top + 24;
  const chainH = 48;
  const branchY = chainY + chainH + 44;
  const branchH = Math.max(1, branchIds.length) * rowH;
  const safetyY = branchY + branchH + 28;
  const maintained = singleLine.nodes.filter((n) => n.kind === "maintained-supply");
  const estops = singleLine.nodes.filter((n) => n.kind === "estop");
  const safeOuts = singleLine.nodes.filter((n) => n.kind === "safe-output");
  const controlLoads = singleLine.nodes.filter((n) => n.kind === "control-load");
  const safetyLoads = singleLine.nodes.filter((n) => n.kind === "safety-load");
  const psuControl = singleLine.nodes.find((n) => n.id === "psu-control");
  const psuSafety = singleLine.nodes.find((n) => n.id === "psu-safety");
  const relay = singleLine.nodes.find((n) => n.kind === "safety-relay");
  const height = safetyY + 170;
  const pad = 16;
  const gap = 12;
  const boxW = (width - pad * 2 - gap * (Math.max(1, chain.length) - 1)) / Math.max(1, chain.length);

  return (
    <div className="u-power-svg" style={{ overflow: "auto", maxHeight: 480, border: "1px solid #3a3d41", borderRadius: 8, background: "#17191b" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Power single-line diagram" style={{ minWidth: 760, display: "block" }}>
        <title>Power single-line diagram</title>
        <desc>Supply, main switch, meter, door disconnect, distribution board, protected branches, 24 V control and safety trees, and maintained supplies.</desc>
        <defs>
          <marker id="u-power-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 z" fill="#6b7075" />
          </marker>
        </defs>

        <text x={pad} y={top + 12} fontSize="12" fontWeight="700" fill="#eceae2">
          Single-line diagram
        </text>
        <text x={width - pad} y={top + 12} textAnchor="end" fontSize="10" fill="#f0c36a">
          Design screen only — not wiring instructions or permission to energise
        </text>

        {chain.map((n, i) => {
          const x = pad + i * (boxW + gap);
          const next = chain[i + 1];
          const edge = next ? singleLine.edges.find((e) => e.from === n.id && e.to === next.id) : undefined;
          return (
            <g key={n.id}>
              {next ? (
                <>
                  <line x1={x + boxW} y1={chainY + chainH / 2} x2={x + boxW + gap - 2} y2={chainY + chainH / 2} stroke="#6b7075" strokeWidth="1.4" markerEnd="url(#u-power-arrow)" />
                  <title>{edge?.label ?? edge?.fn ?? ""}</title>
                </>
              ) : null}
              <rect x={x} y={chainY} width={boxW} height={chainH} rx="6" fill="#1d2023" stroke="#6b7075" strokeWidth="1.2" />
              <title>{n.label + (n.detail ? " — " + n.detail : "")}</title>
              <text x={x + 8} y={chainY + 18} fontSize="10.5" fontWeight="700" fill="#eceae2">
                {cut(n.label, Math.max(12, Math.floor(boxW / 6.2)))}
              </text>
              <text x={x + 8} y={chainY + 34} fontSize="9.5" fill="#8f938b">
                {cut(n.detail ?? n.kind.replace(/-/g, " "), Math.max(12, Math.floor(boxW / 5.6)))}
              </text>
            </g>
          );
        })}

        <text x={pad} y={branchY - 10} fontSize="11" fontWeight="700" fill="#eceae2">
          Protected branches ({branchIds.length})
        </text>
        {branchIds.map((id, idx) => {
          const y = branchY + idx * rowH;
          const breaker = nodeOf("breaker", id);
          const cable = nodeOf("cable", id);
          const isolator = nodeOf("isolator", id);
          const meter = nodeOf("sub-meter", id);
          const mod = nodeOf("module", id);
          const cells = [
            { x: 188, w: 132, label: breaker ? breaker.rating + " A breaker" : "breaker", node: breaker },
            { x: 326, w: 118, label: cable && cable.rating !== undefined ? cable.rating + " mm² · " + (cable.detail ?? "") : "cable", node: cable },
            { x: 450, w: 112, label: "lockable isolator", node: isolator },
            { x: 568, w: 108, label: "sub-meter", node: meter },
            { x: 682, w: Math.max(180, width - 698), label: mod ? mod.label : id, node: mod },
          ];
          const cy = y + 9;
          const edges = singleLine.edges.filter((e) => e.phase && e.from.includes(id) && ["breaker to cable", "isolator", "sub-meter", "load"].includes(e.fn));
          const rowTitle = edges.map((e) => e.label).join(" | ");
          return (
            <g key={id}>
              <text x={pad} y={cy + 4} fontSize="10.5" fontWeight="600" fill="#eceae2">
                {cut(id, 22)}
              </text>
              <line x1={pad + 148} y1={cy} x2={cells[0].x - 2} y2={cy} stroke="#a3a49d" strokeWidth="1" />
              {cells.map((c, j) => (
                <g key={j}>
                  {j > 0 ? <line x1={cells[j - 1].x + cells[j - 1].w} y1={cy} x2={c.x - 2} y2={cy} stroke="#a3a49d" strokeWidth="1" markerEnd="url(#u-power-arrow)" /> : null}
                  <rect x={c.x} y={y} width={c.w} height={18} rx="3" fill={j === 0 ? "#23272b" : "#1d2023"} stroke="#5a6066" strokeWidth="1" />
                  <title>{(c.node?.label ?? c.label) + (c.node?.detail ? " — " + c.node.detail : "")}</title>
                  <text x={c.x + 5} y={cy + 3.5} fontSize="9.5" fill="#eceae2">
                    {cut(c.label, Math.floor(c.w / 5.4))}
                  </text>
                </g>
              ))}
              <title>{rowTitle || id}</title>
            </g>
          );
        })}

        <line x1={pad} y1={safetyY - 8} x2={width - pad} y2={safetyY - 8} stroke="#3a3d41" strokeWidth="1" />
        <text x={pad} y={safetyY + 8} fontSize="11" fontWeight="700" fill="#eceae2">
          24 V trees and safety chain
        </text>
        {[
          { x: pad, y: safetyY + 18, w: 230, h: 54, title: psuControl?.label ?? "24 V control supply", lines: controlLoads.map((n) => n.label), color: "#1d2a22" },
          { x: pad + 250, y: safetyY + 18, w: 230, h: 54, title: psuSafety?.label ?? "24 V safety supply", lines: safetyLoads.map((n) => n.label), color: "#2d2618" },
          { x: pad + 500, y: safetyY + 18, w: 250, h: 54, title: relay?.label ?? "Safety relay", lines: [`${estops.length} E-stop inputs`, `${safeOuts.length} safe outputs with feedback`], color: "#1d2329" },
          { x: pad + 770, y: safetyY + 18, w: Math.max(170, width - pad - 770), h: 54, title: "Maintained supplies", lines: maintained.map((n) => n.label.replace(/^Maintained /, "")), color: "#25212d" },
        ].map((b) => (
          <g key={b.title}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="5" fill={b.color} stroke="#5a6066" strokeWidth="1" />
            <text x={b.x + 7} y={b.y + 15} fontSize="10" fontWeight="700" fill="#eceae2">
              {cut(b.title, Math.floor(b.w / 5.8))}
            </text>
            {b.lines.slice(0, 3).map((l, i) => (
              <text key={i} x={b.x + 7} y={b.y + 28 + i * 11} fontSize="8.8" fill="#cfd0c9">
                {cut(l, Math.floor(b.w / 4.9))}
              </text>
            ))}
            {b.lines.length > 3 ? (
              <text x={b.x + 7} y={b.y + 28 + 3 * 11} fontSize="8.8" fill="#8f938b">
                +{b.lines.length - 3} more
              </text>
            ) : null}
            <title>{b.title + ": " + b.lines.join(", ")}</title>
          </g>
        ))}
        <g>
          <line x1={pad} y1={safetyY + 100} x2={width - pad} y2={safetyY + 100} stroke="#2d3033" strokeWidth="1" />
          {singleLine.notes.map((note, i) => (
            <text key={i} x={pad} y={safetyY + 116 + i * 13} fontSize="9.2" fill="#8f938b">
              {cut(note, Math.floor((width - pad * 2) / 5.1))}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
}

/** The load schedule table, plus totals, heat hand-off and the worst motor start. */
export function LoadScheduleTable({ schedule }: { schedule: LoadSchedule }) {
  const t = schedule.totals;
  return (
    <div className="u-power-schedule" style={{ overflow: "auto", marginTop: 12 }}>
      <div style={{ fontSize: 12, color: "#cfd0c9", marginBottom: 6 }}>
        <strong>{fmt(t.connectedKw, 1)} kW connected</strong> · {fmt(t.diversifiedKw, 1)} kW diversified ({fmt(t.kva, 1)} kVA) · busiest phase {fmt(t.maxDemandA)} A · line {fmt(t.lineCurrentA)} A · imbalance {fmt(t.phaseImbalancePct)} % · heat to air study {fmt(schedule.heatKw.low, 1)}–{fmt(schedule.heatKw.high, 1)} kW
        · {schedule.start ? `worst start ${schedule.start.module} ${fmt(schedule.start.totalA)} A (${schedule.start.factor}×)` : "no starter modelled"}
      </div>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 11 }}>
        <caption style={{ textAlign: "left", fontSize: 12, fontWeight: 700, padding: "4px 0", color: "#eceae2" }}>
          Load schedule ({schedule.rows.length} circuits, protection {schedule.service.amps} A at {schedule.service.volts} V)
        </caption>
        <thead>
          <tr>
            {["Module", "Name", "Group", "Phase", "Connected kW", "Diversified kW", "I_b A", "Breaker A", "Cable mm²", "Length m", "I_z A", "Drop %"].map((h) => (
              <th key={h} scope="col" style={{ textAlign: "left", borderBottom: "1px solid #4b4f54", padding: "4px 6px", whiteSpace: "nowrap", color: "#cfd0c9" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {schedule.rows.map((r) => (
            <tr key={r.module}>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", fontWeight: 600 }}>{r.module}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30" }}>{r.name}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30" }}>{r.group}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30" }}>{r.phase}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{fmt(r.connectedKw, 2)}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{fmt(r.diversifiedKw, 2)}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{fmt(r.currentA)}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{r.breakerA}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{r.cableMm2}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{r.lengthM}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{fmt(r.ampacityA)}</td>
              <td style={{ padding: "3px 6px", borderBottom: "1px solid #2a2d30", textAlign: "right" }}>{fmt(r.dropPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {schedule.groups.map((g) => (
          <span key={g.group} style={{ fontSize: 10.5, padding: "3px 7px", border: "1px solid #3a3d41", borderRadius: 999, color: "#cfd0c9", background: "#202326" }}>
            {g.label}: {g.modules} circuits · {fmt(g.connectedKw)} / {fmt(g.diversifiedKw)} kW · {fmt(g.kva)} kVA
          </span>
        ))}
      </div>
      <p style={{ fontSize: 10.5, color: "#f0c36a", margin: "8px 0 0" }}>Design screen only. Ampacity and derating are placeholders to confirm with a qualified electrician; not wiring instructions or permission to energise.</p>
    </div>
  );
}

export type PowerPanelProps = {
  /** A shop-power result — from shopStudy, the toolbox, or shopPower. */
  result?: PowerResult;
  /** A shop plan to run the study on when no result is handed in. */
  plan?: ShopPlan;
  title?: string;
};

/** The panel shown beside the power study: single-line diagram above the load schedule. */
export function PowerPanel({ result, plan, title = "Power distribution" }: PowerPanelProps) {
  const got = useMemo(() => result ?? (plan ? shopPower(plan) : null), [result, plan]);
  if (!got) return null;
  return (
    <section className="u-power" aria-label={title} style={{ fontFamily: "inherit", color: "#eceae2" }}>
      <h3 style={{ fontSize: 14, margin: "0 0 8px" }}>{title}</h3>
      <PowerSingleLine singleLine={got.singleLine} />
      <LoadScheduleTable schedule={got.schedule} />
    </section>
  );
}

export default PowerPanel;
