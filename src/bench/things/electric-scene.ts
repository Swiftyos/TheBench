// Stand-ins for photographs, so a camera's screen and a picture frame have something to show in the simulator. Which picture it is settles its colours and shapes, so the same name always looks the same.
type Pen = CanvasRenderingContext2D;
export type Scene = "view" | "people" | "animals" | "sky" | "portrait";
const { PI, sin, cos, max, min } = Math;
/** Repeatable luck out of a name. */
const luck = (name: string) => { let s = [...name].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7); const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; next(); return next; };

/** Fills this much of the sheet, from its top left corner. `live` is what the camera sees now, a little different each second. */
export function scene(c: Pen, w: number, h: number, name: string, who: Scene = "view"): void {
  const r = luck(name), pick = <T,>(l: readonly T[]): T => l[Math.floor(r() * l.length)], u = min(w / 160, h / 90), down = (a: string, b: string, y0 = 0, y1 = h) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const blob = (x: number, y: number, a: number, b: number, ink: string, turn = 0) => { c.fillStyle = ink; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 2 * PI); c.fill(); }, shape = (ink: string, ...p: [number, number][]) => { c.fillStyle = ink; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const land = (y: number, tall: number, ink: string) => { const a = r() * 6, b = r() * 6, p: [number, number][] = [[0, h]]; for (let i = 0; i <= 40; i++) { const x = (i / 40) * w; p.push([x, y - tall * (0.6 * sin(a + i * 0.13) + 0.4 * sin(b + i * 0.31))]); } shape(ink, ...p, [w, h]); };
  if (who === "sky") {
    c.fillStyle = down("#05070f", "#141b30"); c.fillRect(0, 0, w, h); for (let i = 0; i < 110; i++) blob(r() * w, r() * h, u * (0.18 + 0.4 * r() ** 4), u * (0.18 + 0.4 * r() ** 4), pick(["#ffffff", "#cfdcff", "#ffe9cf", "#8fa0c8"]));
    if (r() < 0.5) { const x = w * (0.2 + 0.5 * r()), y = h * (0.15 + 0.4 * r()), a = 0.3 + r() * 0.6; c.strokeStyle = "#eef4ff"; c.lineWidth = u * 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 34 * u * cos(a), y + 34 * u * sin(a)); c.stroke(); } return;
  }
  if (who === "people") {
    c.fillStyle = down(pick(["#8c2f3c", "#2f4a7a", "#3f6b52"]), "#241a20"); c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) shape(["#ffd166", "#ef476f", "#06d6a0", "#f4f1e6"][i % 4], [(i / 9) * w, 5 * u], [((i + 0.9) / 9) * w, 5 * u], [((i + 0.45) / 9) * w, 16 * u]);
    const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) {
      const x = w * ((i + 0.5) / n) + (r() - 0.5) * 10 * u, s = u * (0.85 + 0.3 * r()), y = h - (30 + 12 * r()) * s, skin = pick(["#f2c9a1", "#c98d5e", "#8a5a3a", "#f7d9bf"]), hair = pick(["#2a1c14", "#6b4226", "#c9a04f", "#8c2f20"]), top = pick(["#ef476f", "#118ab2", "#ffd166", "#06d6a0", "#f4f1e6"]);
      blob(x, h + 6 * s, 22 * s, 24 * s, top); blob(x, y - 2 * s, 13.4 * s, 15.5 * s, hair); blob(x, y + 1.5 * s, 11 * s, 13.4 * s, skin); for (const q of [-1, 1]) blob(x + q * 4.2 * s, y, 1.2 * s, 1.6 * s, "#20161a"); c.strokeStyle = "#8c2f3c"; c.lineWidth = 1.5 * s; c.lineCap = "round"; c.beginPath(); c.arc(x, y + 3.5 * s, 5 * s, 0.25 * PI, 0.75 * PI); c.stroke();
      if (r() < 0.6) shape(pick(["#ffd166", "#06d6a0", "#ef476f"]), [x - 7 * s, y - 13 * s], [x + 7 * s, y - 13 * s], [x + (r() - 0.5) * 6 * s, y - 34 * s]);
    } return;
  }
  if (who === "portrait") {
    /* an old painting. The second one of a pair isn't what it was */ const odd = /^2|changed/.test(name); c.fillStyle = down("#4a3b2a", "#1d1610"); c.fillRect(0, 0, w, h); const s = h / 90, x = w / 2, skin = odd ? "#dfe6d3" : "#e8c49c"; blob(x, 96 * s, 40 * s, 40 * s, odd ? "#17191a" : "#2b2436"); shape("#efe9da", [x - 11 * s, 60 * s], [x + 11 * s, 60 * s], [x, 84 * s]); blob(x, 30 * s, 19 * s, 21 * s, odd ? "#c9cfc4" : "#3a2517"); blob(x, 38 * s, 15 * s, 20 * s, skin);
    if (odd) { for (const q of [-1, 1]) blob(x + q * 6 * s, 35 * s, 4.4 * s, 5 * s, "#0b0c0a"); shape("#0b0c0a", [x - 1.8 * s, 46 * s], [x + 1.8 * s, 46 * s], [x, 42 * s]); for (let i = -3; i <= 3; i++) { c.fillStyle = "#0b0c0a"; c.fillRect(x + i * 2.4 * s - 0.3 * s, 50 * s, 0.7 * s, 5 * s); } } else { for (const q of [-1, 1]) { blob(x + q * 5.6 * s, 36 * s, 1.7 * s, 1.5 * s, "#2a1a12"); c.strokeStyle = "#3a2517"; c.lineWidth = 1.1 * s; c.beginPath(); c.arc(x + q * 5.6 * s, 34.5 * s, 3.4 * s, 1.15 * PI, 1.85 * PI); c.stroke(); } c.beginPath(); c.arc(x, 44 * s, 5 * s, 0.25 * PI, 0.75 * PI); c.stroke(); } return;
  }
  const night = who === "animals" && r() < 0.55, [a, b, near] = night ? (["#1c2329", "#3c464c", "#59656a"] as const) : pick([["#7fb4dc", "#e3eef2", "#5f8a4a"], ["#f2a86e", "#f8e3c0", "#6b6a3a"], ["#5f7fae", "#f0c6b0", "#3f5f4c"], ["#9cc4cf", "#f4f1e0", "#7a9a4e"]] as const); c.fillStyle = down(a, b, 0, h * 0.7); c.fillRect(0, 0, w, h); if (!night) blob(w * (0.15 + 0.7 * r()), h * (0.18 + 0.2 * r()), 8 * u, 8 * u, "#fff6d6");
  c.globalAlpha = 0.55; land(h * 0.58, 9 * u, near); c.globalAlpha = 0.8; land(h * 0.7, 7 * u, near); c.globalAlpha = 1; land(h * 0.84, 5 * u, near);
  if (who === "animals") {
    for (let i = 0; i < 4; i++) { const x = (i + 0.2 + 0.6 * r()) * (w / 4); c.fillStyle = night ? "#2a3033" : "#5a4632"; c.fillRect(x, 0, (4 + 5 * r()) * u, h * 0.86); }
    const x = w * (0.3 + 0.4 * r()), y = h * 0.84, s = u * (0.9 + 0.4 * r()), q = r() < 0.5 ? 1 : -1, fur = night ? "#c9cfc9" : "#c8642a", tail = night ? "#eef2ee" : "#f4e8da"; blob(x - q * 24 * s, y - 8 * s, 11 * s, 4 * s, fur, -0.35 * q); blob(x - q * 33 * s, y - 11.4 * s, 4 * s, 2.8 * s, tail, -0.35 * q); blob(x, y - 9 * s, 15 * s, 7 * s, fur); for (const d of [-9, -5, 7, 10]) { c.fillStyle = fur; c.fillRect(x + d * s, y - 6 * s, 2.4 * s, 12 * s); }
    blob(x + q * 15 * s, y - 16 * s, 6.5 * s, 5.6 * s, fur); shape(fur, [x + q * 18 * s, y - 18 * s], [x + q * 18 * s, y - 12 * s], [x + q * 27 * s, y - 13 * s]); for (const d of [11, 16]) shape(fur, [x + q * (d - 2.4) * s, y - 19 * s], [x + q * (d + 2.4) * s, y - 19 * s], [x + q * d * s, y - 27 * s]); blob(x + q * 18 * s, y - 16.6 * s, max(0.8 * s, 0.6), max(0.9 * s, 0.6), night ? "#ffffff" : "#20161a");
  } else for (let i = 0; i < 5; i++) { const x = r() * w, y = h * (0.82 + 0.1 * r()), s = u * (0.6 + 0.8 * r()); c.fillStyle = "#4b3a28"; c.fillRect(x - s, y - 8 * s, 2 * s, 9 * s); blob(x, y - 14 * s, 7 * s, 9 * s, pick(["#3f6b3a", "#5d8a45", "#2f5540"])); }
}
