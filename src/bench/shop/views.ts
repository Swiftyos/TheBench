// Pictures of the shop for look_at_design: drawn with sums only, the same in a chat and on the page.
// Every number comes from a shop study; nothing here works anything out.
import type { Finding } from "../lab/finding";
import { base64, png, type Picture } from "../machine/shoot";
import type { Engine } from "../sim/engine";
import { layout } from "../lab/shop/layout";
import { shopPower } from "../lab/shop/power";
import { shopAir } from "../lab/shop/air";
import { runShop } from "../lab/shop/run";
import type { ShopPlan } from "./plan";
import type { Said, Piece } from "../tools/tool";

const BG = "#14161a",
  INK = "#e6e8eb",
  FAINT = "#6b7078",
  RULE = "#2c3037";
const GOOD = "#4cc38a",
  WARN = "#e5b567",
  BAD = "#e06c75";
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const mix = (a: string, b: string, t: number) => {
  const A = rgb(a),
    B = rgb(b);
  return (
    "#" +
    A.map((v, i) =>
      Math.round(v + (B[i] - v) * t)
        .toString(16)
        .padStart(2, "0"),
    ).join("")
  );
};

// 5 by 7 letters, one string a row. Small enough to read in a chat, and no font file to load.
const GLYPHS: Record<string, string[]> = {
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  C: [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
  D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ### "],
  H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
  J: ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
  K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  Q: [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
  R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  W: ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
  X: ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
  Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  "0": [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "],
  "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "3": [" ####", "    #", "    #", " ### ", "    #", "    #", "#### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
  "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
  "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
  "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
  ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "],
  ",": ["     ", "     ", "     ", "     ", " ##  ", "  #  ", " #   "],
  ":": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", "     "],
  "-": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
  "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
  "%": ["##  #", "## # ", "   # ", "  #  ", " #   ", " # ##", "#  ##"],
  "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
  ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
  "=": ["     ", "     ", "#####", "     ", "#####", "     ", "     "],
  "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "],
  ">": ["#    ", " #   ", "  #  ", "   # ", "  #  ", " #   ", "#    "],
  _: ["     ", "     ", "     ", "     ", "     ", "     ", "#####"],
  "~": ["     ", "     ", " ##  ", "#  # ", "     ", "     ", "     "],
  "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
  "°": [" ### ", " # # ", " ### ", "     ", "     ", "     ", "     "],
  "—": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
};
export const label = (s: string, max: number) => {
  const t = s.toUpperCase();
  return t.length <= max ? t : t.slice(0, Math.max(0, max - 1)) + "…";
};

class Sheet {
  w: number;
  h: number;
  d: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
    const [r, g, b] = rgb(BG);
    for (let i = 0; i < w * h; i++) {
      this.d[i * 4] = r;
      this.d[i * 4 + 1] = g;
      this.d[i * 4 + 2] = b;
      this.d[i * 4 + 3] = 255;
    }
  }
  px(x: number, y: number, c: [number, number, number]) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0];
    this.d[i + 1] = c[1];
    this.d[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, hex: string) {
    const c = rgb(hex);
    for (let j = Math.max(0, Math.round(y)); j < Math.min(this.h, Math.round(y + h)); j++) for (let i = Math.max(0, Math.round(x)); i < Math.min(this.w, Math.round(x + w)); i++) this.px(i, j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, hex: string) {
    const c = rgb(hex),
      n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k <= n; k++) this.px(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c);
  }
  frame(x: number, y: number, w: number, h: number, hex: string) {
    this.line(x, y, x + w, y, hex);
    this.line(x + w, y, x + w, y + h, hex);
    this.line(x + w, y + h, x, y + h, hex);
    this.line(x, y + h, x, y, hex);
  }
  /** Write a line of text; scale 1 is 6 by 8 pixels a letter. */
  text(x: number, y: number, s: string, hex = INK, scale = 1) {
    const c = rgb(hex);
    let cx = Math.round(x);
    for (const ch of s.toUpperCase()) {
      const g = GLYPHS[ch] ?? GLYPHS[" "];
      if (g) for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r][k] === "#") for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) this.px(cx + k * scale + sx, y + r * scale + sy, c);
      cx += 6 * scale;
    }
  }
  picture(): Picture {
    return { rgba: this.d, w: this.w, h: this.h };
  }
}
const piece = (s: Sheet): Piece => ({ type: "image", mimeType: "image/png", data: base64(png(s.picture())) });
const stateColour = (state: string, margin: number) => (state === "empty" ? "#1d2025" : state === "bad" ? BAD : state === "warn" ? WARN : margin >= 2 ? GOOD : mix(WARN, GOOD, Math.max(0, Math.min(1, margin - 1))));

/** A Finding plot drawn on a sheet: lines, axes with ranges, marks and a legend. */
function drawPlot(s: Sheet, plot: NonNullable<Finding["plots"]>[number], x: number, y: number, w: number, h: number) {
  s.text(x, y, label(plot.name, Math.floor(w / 6)), INK, 1);
  const top = y + 14,
    left = x + 44,
    right = x + w - 8,
    bottom = y + h - 20,
    pts = plot.lines.flatMap((l) => l.at),
    mx = plot.marks ?? [];
  const xs = [...pts.map((p) => p[0]), ...mx.filter((m) => m.x !== undefined).map((m) => m.x as number)],
    ys = [...pts.map((p) => p[1]), ...mx.filter((m) => m.y !== undefined).map((m) => m.y as number)];
  if (!pts.length) {
    s.text(left, top, "NO POINTS TO PLOT", FAINT);
    return;
  }
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const xr = x1 === x0 ? [x0 - 1, x1 + 1] : [x0, x1],
    yr = y1 === y0 ? [y0 - 1, y1 + 1] : [y0, y1];
  const X = (v: number) => left + ((v - xr[0]) / (xr[1] - xr[0])) * (right - left),
    Y = (v: number) => bottom - ((v - yr[0]) / (yr[1] - yr[0])) * (bottom - top);
  s.frame(left, top, right - left, bottom - top, RULE);
  const n = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
  s.text(left - 6, top - 2, n(yr[1]).slice(-5), FAINT);
  s.text(left - 6, bottom - 6, n(yr[0]).slice(-5), FAINT);
  s.text(left, bottom + 6, n(xr[0]), FAINT);
  s.text(right - 36, bottom + 6, n(xr[1]), FAINT);
  s.text(x + 2, top + 2, plot.y.toUpperCase().slice(0, 7), FAINT);
  s.text(right - 60, bottom + 6, plot.x.toUpperCase().slice(0, 10), FAINT);
  const colours = [GOOD, WARN, BAD, "#61afef", "#c678dd"];
  plot.lines.forEach((l, i) => {
    const c = colours[i % colours.length];
    for (let k = 1; k < l.at.length; k++) s.line(X(l.at[k - 1][0]), Y(l.at[k - 1][1]), X(l.at[k][0]), Y(l.at[k][1]), c);
  });
  for (const m of mx) {
    if (m.x !== undefined) {
      const xx = X(m.x);
      for (let yy = top; yy < bottom; yy += 6) s.line(xx, yy, xx, yy + 2, FAINT);
    }
    if (m.y !== undefined) {
      const yy = Y(m.y);
      for (let xx = left; xx < right; xx += 6) s.line(xx, yy, xx + 2, yy, FAINT);
    }
  }
  let ly = top + 2;
  for (const [i, l] of plot.lines.slice(0, 5).entries()) {
    s.rect(right - 108, ly + 2, 8, 4, colours[i % colours.length]);
    s.text(right - 96, ly, label(l.name, 16), INK);
    ly += 10;
  }
}

function crossSection(plan: ShopPlan, e: Engine | undefined): Said {
  if (!e) throw new Error("The layout study needs the engine loaded to run the reach check.");
  const r = layout(plan, e),
    d = r.diagram,
    s = new Sheet(860, 560);
  s.text(20, 16, "CROSS SECTION - TWO TIERS AND CORRIDOR", INK);
  const spanY = d.box.innerW,
    zH = d.box.innerH,
    x0 = 120,
    x1 = 780,
    y0 = 60,
    y1 = 500;
  const X = (yy: number) => x0 + ((yy + spanY / 2) / spanY) * (x1 - x0),
    Z = (z: number) => y1 - (z / zH) * (y1 - y0);
  s.frame(x0, y0, x1 - x0, y1 - y0, RULE);
  for (const b of d.bands) {
    const c = b.kind === "corridor" ? "#20252c" : b.kind === "beam" ? "#3a3f47" : "#2a2f38";
    s.rect(X(b.y0), Z(b.z1), X(b.y1) - X(b.y0), Z(b.z0) - Z(b.z1), c);
    s.frame(X(b.y0), Z(b.z1), X(b.y1) - X(b.y0), Z(b.z0) - Z(b.z1), FAINT);
    if (b.z1 - b.z0 > 0.18) s.text(X(b.y0) + 3, (Z(b.z0) + Z(b.z1)) / 2 - 3, label(b.name, 12), INK);
  }
  s.text(20, y0 + 6, label("INNER WIDTH " + spanY.toFixed(2) + " M", 26), FAINT);
  s.text(20, y0 + 20, label("INNER HEIGHT " + zH.toFixed(2) + " M", 26), FAINT);
  s.text(20, y1 - 14, "CORRIDOR " + d.box.corridorW.toFixed(2) + " M", INK);
  s.text(20, y1 - 2, "RACK DEPTH " + d.box.rackD.toFixed(2) + " M", FAINT);
  s.text(x0, y1 + 14, "FLOOR", FAINT);
  s.text(x1 - 40, y0 - 12, "CEILING", FAINT);
  const bad = r.findings.filter((f) => !f.ok && !f.advice);
  s.text(x0, 524, bad.length ? label(bad.length + " LAYOUT CHECKS FAIL: " + bad[0].name, 120) : "EVERY LAYOUT CHECK PASSES", bad.length ? BAD : GOOD);
  return { say: "The cross-section: both tiers, the corridor, the top beam and the bay clearances, drawn from the layout study.", pieces: [piece(s)], data: { box: d.box, bands: d.bands } };
}

function bayGrid(plan: ShopPlan, e: Engine | undefined, mode: "mass" | "reach"): Said {
  if (!e) throw new Error("The layout study needs the engine loaded to run the reach check.");
  const r = layout(plan, e),
    d = r.diagram,
    s = new Sheet(860, 560),
    rows = d.rows,
    cols = d.cols;
  s.text(20, 16, mode === "mass" ? "RACK ELEVATION - BAY GRID, FILL AND MASSES" : "REACH ENVELOPE - WORST MARGIN FIRST", INK);
  const x0 = 70,
    y0 = 56,
    cw = 56,
    ch = 48,
    at = new Map(d.cells.map((c) => [c.bay, c])),
    kg = new Map(r.tables.modules.flatMap((m) => m.bays.map((b) => [b, m.kg] as [string, number])));
  rows.forEach((row, ri) => {
    s.text(x0 - 20, y0 + ri * (ch + 24) + 20, row + (row[1] === "U" ? " UP" : " LOW"), FAINT);
    cols.forEach((k, ci) => {
      const id = row + String(k).padStart(2, "0"),
        c = at.get(id),
        x = x0 + ci * cw,
        y = y0 + ri * (ch + 24);
      s.rect(x, y, cw - 4, ch, c ? stateColour(c.state, c.reachMargin) : "#1d2025");
      s.frame(x, y, cw - 4, ch, RULE);
      s.text(x + 3, y + 3, id, "#14161a", 1);
      if (c?.module) s.text(x + 3, y + 16, mode === "mass" ? label(String(Math.round(kg.get(id) ?? 0)) + " KG", 6) : label(c.reachMargin.toFixed(2) + "X", 6), "#14161a");
      else s.text(x + 3, y + 16, "EMPTY", "#8a9099");
    });
  });
  const ly = y0 + rows.length * (ch + 24) + 10;
  [
    ["OK", GOOD],
    ["WARN", WARN],
    ["BAD", BAD],
    ["EMPTY", "#3a3f47"],
  ].forEach(([name, c], i) => {
    s.rect(x0 + i * 70, ly, 12, 8, c as string);
    s.text(x0 + i * 70 + 16, ly, name as string, FAINT);
  });
  return { say: mode === "mass" ? "The rack elevation: all bays, what fills each one and its mass, from the layout study." : "The reach envelope: each bay coloured by its reach margin, from the layout study.", pieces: [piece(s)], data: { cells: d.cells } };
}

function singleLine(plan: ShopPlan): Said {
  const r = shopPower(plan),
    g = r.schedule.groups,
    s = new Sheet(860, 560);
  s.text(20, 16, "SINGLE LINE - LOAD BY GROUP", INK);
  const max = Math.max(...g.map((x) => x.kva), 1),
    x0 = 200,
    wMax = 520;
  g.forEach((row, i) => {
    const y = 56 + i * 30;
    s.text(20, y + 6, label(row.label, 26), INK);
    s.rect(x0, y, (row.connectedKw / max) * wMax, 8, FAINT);
    s.rect(x0, y + 10, (row.diversifiedKw / max) * wMax, 8, GOOD);
    s.text(x0 + wMax + 8, y + 6, label(row.connectedKw.toFixed(1) + " / " + row.diversifiedKw.toFixed(1) + " KW", 18), FAINT);
  });
  const t = r.schedule.totals,
    sv = r.schedule.service;
  s.text(20, 500, label("SUPPLY " + sv.amps + " A, " + sv.volts + " V", 40), INK);
  s.text(280, 500, label("LINE CURRENT " + t.lineCurrentA.toFixed(1) + " A OF " + sv.amps + " A", 44), t.lineCurrentA > sv.amps ? BAD : GOOD);
  s.text(20, 518, label("CONNECTED " + t.connectedKw.toFixed(1) + " KW, DIVERSIFIED " + t.diversifiedKw.toFixed(1) + " KW", 60), FAINT);
  s.rect(x0, 62, 30, 6, FAINT);
  s.text(x0 + 34, 56, "CONNECTED", FAINT);
  s.rect(x0 + 90, 62, 30, 6, GOOD);
  s.text(x0 + 124, 56, "DIVERSIFIED", FAINT);
  const bad = r.findings.filter((f) => !f.ok && !f.advice);
  s.text(20, 536, bad.length ? label(bad.length + " POWER CHECKS FAIL: " + bad[0].name, 130) : "EVERY POWER CHECK PASSES", bad.length ? BAD : GOOD);
  return { say: "The single line summary: connected and diversified load by group, the service and line current, from the power study.", pieces: [piece(s)], data: { groups: g, totals: t, service: sv } };
}

function airBalance(plan: ShopPlan, e: Engine | undefined, season?: "summer" | "winter"): Said {
  if (!e) throw new Error("The air study needs the engine loaded.");
  const r = shopAir(plan, e, season ? { season } : undefined),
    s = new Sheet(860, 560),
    plot = r.plots.find((p) => /temperature/i.test(p.name)) ?? r.plots[0];
  s.text(20, 16, "AIR BALANCE - " + (season ?? "BOTH SEASONS").toUpperCase(), INK);
  if (plot) drawPlot(s, plot, 20, 40, 820, 330);
  const cool = r.findings.find((f) => f.id === "shop-air.cooling-capacity");
  if (cool) {
    const y = 400,
      cap = Math.max(cool.value, cool.limit, 1);
    s.text(20, y, label(cool.name, 40), INK);
    s.rect(20, y + 14, (cool.limit / cap) * 400, 14, FAINT);
    s.rect(20, y + 32, (cool.value / cap) * 400, 14, cool.ok ? GOOD : BAD);
    s.text(430, y + 22, label(cool.value.toFixed(1) + " OF " + cool.limit.toFixed(1) + " " + cool.unit, 30), cool.ok ? GOOD : BAD);
  }
  let ty = 470;
  for (const f of r.findings.filter((x) => /temperature|humidity|makeup|pressure/.test(x.id)).slice(0, 5)) {
    s.text(20, ty, label((f.ok ? "OK " : f.advice ? "DO FIRST " : "FAIL ") + f.name + ": " + f.says, 135), f.ok ? GOOD : f.advice ? WARN : BAD);
    ty += 16;
  }
  return { say: "The air balance: temperature against height, cooling against load, and the air checks, from the air study.", pieces: [piece(s)], data: { findings: r.findings, plots: r.plots } };
}

function runChart(plan: ShopPlan, args: Record<string, unknown>): Said {
  const ov: Record<string, unknown> = {};
  for (const k of ["jobs", "runHours", "transferSec", "trays", "changeoverSwap", "copy"]) if (args[k] !== undefined) ov[k] = args[k];
  const r = runShop(plan, ov as never),
    p = r.plot,
    s = new Sheet(860, 560);
  s.text(20, 16, "RUN CHART - SHIFT TIMELINE AND STATION USE", INK);
  const x0 = 150,
    x1 = 800,
    y0 = 50,
    rowH = Math.max(18, Math.min(34, 380 / Math.max(1, p.stations.length))),
    xMax = Math.max(p.xMaxMin, 1);
  const X = (m: number) => x0 + (m / xMax) * (x1 - x0);
  const late = new Set(p.finishes.filter((f) => !f.onTime).map((f) => f.job));
  p.stations.forEach((st, i) => {
    const y = y0 + i * rowH;
    s.text(20, y + rowH / 2 - 2, label(st, 21), FAINT);
    s.line(x0, y + rowH - 1, x1, y + rowH - 1, RULE);
    for (const b of p.blocks.filter((x) => x.station === st)) s.rect(X(b.startMin), y + 2, Math.max(1, X(b.endMin) - X(b.startMin)), rowH - 5, b.kind === "changeover" ? FAINT : late.has(b.job) ? WARN : GOOD);
  });
  const dl = X(p.deadlineMin);
  for (let y = y0; y < y0 + p.stations.length * rowH; y += 8) s.line(dl, y, dl, y + 4, INK);
  s.text(dl + 4, y0 - 14, label("DEADLINE " + p.deadlineMin + " MIN", 18), INK);
  const uy = y0 + p.stations.length * rowH + 14;
  s.text(20, uy, "STATION USE", INK);
  p.utilisation.slice(0, 8).forEach((u, i) => {
    const y = uy + 14 + i * 11;
    s.text(20, y, label(u.station, 18), FAINT);
    s.rect(150, y, (u.sharePct / 100) * 500, 7, u.sharePct > 95 ? BAD : GOOD);
    s.text(660, y, label(u.sharePct.toFixed(0) + " %", 8), FAINT);
  });
  s.text(20, 534, label(r.finishMin === null ? "NEVER FINISHES " + (r.stopReason ?? "") : "FINISHES IN " + r.finishMin.toFixed(0) + " MIN OF " + p.deadlineMin + " MIN", 135), r.finishMin !== null && r.finishMin <= p.deadlineMin ? GOOD : BAD);
  return { say: "The run chart: every station's jobs over the shift, the deadline, station use and when the run finishes, from the run study.", pieces: [piece(s)], data: { plot: p, finishMin: r.finishMin, findings: r.findings } };
}

export const SHOP_VIEWS = ["cross_section", "rack_elevation", "reach_envelope", "single_line", "air_balance", "run_chart"] as const;
export type ShopView = (typeof SHOP_VIEWS)[number];

/** One shop view for look_at_design. Unknown names are refused with the list. */
export function shopView(plan: ShopPlan, e: Engine | undefined, view: string, args: Record<string, unknown> = {}): Said {
  if (!SHOP_VIEWS.includes(view as ShopView)) return { say: "There's no shop view called \"" + view + '". There are: ' + SHOP_VIEWS.join(", ") + ".", failed: true };
  try {
    if (view === "cross_section") return crossSection(plan, e);
    if (view === "rack_elevation") return bayGrid(plan, e, "mass");
    if (view === "reach_envelope") return bayGrid(plan, e, "reach");
    if (view === "single_line") return singleLine(plan);
    if (view === "air_balance") return airBalance(plan, e, args.season === "summer" || args.season === "winter" ? args.season : undefined);
    return runChart(plan, args);
  } catch (err) {
    return { say: "The " + view + " view couldn't be drawn: " + ((err as Error).message || "the study could not run"), failed: true };
  }
}
