// Layout pack helpers: layout.csv, modules.csv, transfers.csv and layout.svg, and the checks that block them (design 01 §5, §8).
import type { LayoutDiagram, LayoutTables } from "../lab/shop/layout";
import type { Finding } from "../lab/finding";
import type { Engine } from "../sim/engine";
import { layout } from "../lab/shop/layout";
import type { ShopPlan } from "./plan";

const esc = (v: unknown) => {
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = (head: string[], rows: unknown[][]) => [head.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n") + "\n";
const num = (v: number | null, d = 3) => (v === null ? "" : String(Math.round(v * 10 ** d) / 10 ** d));

/** layout.csv: one row per bay. */
export function layoutCsv(t: LayoutTables): string {
  return csv(
    ["bay", "side", "tier", "k", "x0", "x1", "y0", "y1", "z0", "z1", "module", "module_kg", "pick_x", "pick_y", "pick_z"],
    t.bays.map((b) => [b.id, b.side, b.tier, b.k, num(b.x0), num(b.x1), num(b.y0), num(b.y1), num(b.z0), num(b.z1), b.moduleId ?? "", b.moduleKg ?? "", num(b.pickX), num(b.pickY), num(b.pickZ)]),
  );
}

/** modules.csv: one row per module. */
export function modulesCsv(t: LayoutTables): string {
  return csv(
    ["module", "bays", "w", "d", "h", "kg", "pieces", "tier", "merged"],
    t.modules.map((m) => [m.id, m.bays.join(" "), num(m.w), num(m.d), num(m.h), num(m.kg, 1), m.pieces.join(" "), m.tier, m.merged ? "yes" : "no"]),
  );
}

/** transfers.csv: one row per transfer, with the blocking pair named. */
export function transfersCsv(t: LayoutTables): string {
  return csv(
    ["from", "to", "distance_m", "lift_m", "turn_deg", "time_s", "travel_s", "tool_change", "clear_m", "blocked", "pair"],
    t.transfers.map((r) => [r.from, r.to, num(r.dx), num(r.dz), num(r.yaw, 1), num(r.time), num(r.travel), r.toolChange ? "yes" : "no", num(r.clear), r.blocked ? "yes" : "no", r.pair]),
  );
}

const STATE_FILL: Record<string, string> = { ok: "#2e7d32", warn: "#b26a00", bad: "#b3261e", empty: "#9e9e9e" };
const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** layout.svg: the 4 × 13 bay map coloured by state beside the cross-section drawn to scale. */
export function layoutSvg(d: LayoutDiagram): string {
  const cell = 44,
    pad = 12,
    mapW = cell * d.cols.length,
    mapH = cell * d.rows.length;
  const sx = pad + mapW + 40,
    sy = pad + 30,
    k = 220 / d.box.innerW,
    w = d.box.innerW * k,
    h = d.box.innerH * k;
  const parts: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sx + w + pad + 40} ${pad + mapH + 44}" width="${sx + w + pad + 40}" height="${pad + mapH + 44}" font-family="sans-serif" font-size="11">`];
  parts.push(`<text x="${pad}" y="${pad + 12}" font-size="13">Bay map (row AL, AU, BL, BU down; position 0 to ${d.cols.length - 1} across)</text>`);
  for (const c of d.cells) {
    const row = d.rows.indexOf(c.row),
      col = d.cols.indexOf(c.k),
      x = pad + col * cell,
      y = pad + 22 + row * cell;
    parts.push(`<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" fill="${STATE_FILL[c.state]}" opacity="${c.module ? 0.9 : 0.25}"><title>${xml(c.bay)}: ${xml(c.module ?? "empty")} (${c.state}, reach margin ${c.reachMargin.toFixed(2)})</title></rect>`);
    parts.push(`<text x="${x + 4}" y="${y + 16}" fill="#fff">${xml(c.bay)}</text>`);
  }
  parts.push(`<text x="${sx}" y="${pad + 12}" font-size="13">Cross-section (y across, z up), to scale</text>`);
  for (const b of d.bands) {
    const bw = (b.y1 - b.y0) * k,
      bh = (b.z1 - b.z0) * k;
    parts.push(`<rect x="${sx + (b.y0 + d.box.innerW / 2) * k}" y="${sy + h - b.z0 * k}" width="${bw}" height="${bh}" fill="${b.kind === "corridor" ? "#e3f2fd" : b.kind === "beam" ? "#607d8b" : "#eceff1"}" stroke="#37474f" stroke-width="0.6"><title>${xml(b.name)}</title></rect>`);
  }
  parts.push(`<rect x="${sx}" y="${sy}" width="${w}" height="${h}" fill="none" stroke="#263238" stroke-width="1.2"/>`);
  parts.push(`<text x="${sx}" y="${sy + h + 18}">${d.box.innerW.toFixed(2)} m wide × ${d.box.innerH.toFixed(2)} m high; corridor ${d.box.corridorW.toFixed(2)} m</text>`);
  parts.push("</svg>");
  return parts.join("\n") + "\n";
}

/** Blocking failures: every non-advice check that is not ok. */
export function layoutBlockers(findings: Finding[]): Finding[] {
  return findings.filter((f) => !f.ok && !f.advice);
}

/** The layout pack files plus the blocking checks. A failing layout yields no files: the caller reports blockers instead. */
export function layoutPack(plan: ShopPlan, e: Engine): { files: Record<string, string>; blockers: Finding[] } {
  const result = layout(plan, e);
  const blockers = layoutBlockers(result.findings);
  if (blockers.length) return { blockers, files: {} };
  const t = result.tables;
  return {
    blockers,
    files: {
      "layout.csv": layoutCsv(t),
      "modules.csv": modulesCsv(t),
      "transfers.csv": transfersCsv(t),
      "layout.svg": layoutSvg(result.diagram),
    },
  };
}
