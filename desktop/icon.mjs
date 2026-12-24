// Draws the app's icon and the one for the top bar: the robot face from src/Wordmark.tsx, point by point, so there's no picture file to keep and nothing else to install. Run by scripts/build-desktop.sh with the folder to put them in.
import { mkdirSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
const out = process.argv[2], part = (kind, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(kind, 4, "latin1"); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
/** `paint` gives red, green, blue and how solid it is, each from 0 to 1, for a point in a picture. Every dot is the average of 25 points. */
function png(file, w, h, paint) {
  const N = 5, rows = Buffer.alloc((w * 4 + 1) * h); let at = 0;
  for (let y = 0; y < h; y++) { rows[at++] = 0; for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = paint((x + (i + 0.5) / N) / w, (y + (j + 0.5) / N) / h); if (p) { r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3]; } } for (const c of [r, g, b]) rows[at++] = a ? Math.round((255 * c) / a) : 0; rows[at++] = Math.round((255 * a) / N ** 2); } }
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8); writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(rows, { level: 9 })), part("IEND", Buffer.alloc(0))]));
}
// The face, in the wordmark's own units: 52 across and 42 down.
const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, bar = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / l, v = (y1 - y0) / l; return (x, y) => { const t = (x - x0) * u + (y - y0) * v, d = (x - x0) * v - (y - y0) * u; return t >= 0 && t <= l && Math.abs(d) <= 2; }; };
const head = [box(10, 0, 42, 42), box(0, 7, 52, 35)], lines = [bar(10, 11, 20, 21), bar(20, 11, 10, 21), box(30, 11, 34, 21), box(30, 11, 42, 15), box(38, 11, 42, 21), box(14, 26, 18, 32), box(14, 28, 38, 32), box(34, 26, 38, 32)], hit = (l, x, y) => l.some((f) => f(x, y));
const rgb = (t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16) / 255), [top, low, rim, acid, ink] = ["#3a3e42", "#151617", "#565b60", "#ceff35", "#131415"].map(rgb);
const icon = (u, v) => { const x = u * 1024, y = v * 1024, e = Math.abs((x - 512) / 412) ** 5 + Math.abs((y - 512) / 412) ** 5; if (e > 1) return; const fx = (x - 512) / 10.6 + 26, fy = (y - 512) / 10.6 + 21; if (hit(head, fx, fy)) return [...(hit(lines, fx, fy) ? ink : acid), 1]; const t = (y - 100) / 824; return [...top.map((c, i) => c + (low[i] - c) * t).map((c, i) => (e > 0.95 && y < 512 ? c + (rim[i] - c) * (1 - (y - 100) / 412) : c)), 1]; };
mkdirSync(`${out}/Bench.iconset`, { recursive: true }); for (const s of [16, 32, 128, 256, 512]) for (const k of [1, 2]) png(`${out}/Bench.iconset/icon_${s}x${s}${k > 1 ? "@2x" : ""}.png`, s * k, s * k, icon);
// In the top bar the system picks the colour, so only the shape counts. Its mouth is open while a tool is running.
const talking = [...lines.slice(0, 5), box(14, 24, 38, 34)]; for (const [name, l] of [["bar", lines], ["busy", talking]]) for (const k of [1, 2]) png(`${out}/${name}${k > 1 ? "@2x" : ""}.png`, 20 * k, 18 * k, (u, v) => { const x = (u * 20 - 1) / 18 * 52, y = (v * 18 - 1.73) / 18 * 52; return hit(head, x, y) && !hit(l, x, y) ? [0, 0, 0, 1] : undefined; });
