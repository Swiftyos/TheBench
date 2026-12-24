// Waiting. Loaded and left alone, nothing may creep, slip or go off by itself.
import type { Measure } from "../types";

export const waits: Measure = {
  id: "waits", says: "wait safely until it's told to go", hears: /\b(?:wait|waits|trigger|safely loaded)\b/i, unit: "mm", better: "less", fact: "Creeps while it waits", sees: "that it waits", fails: () => "it creeps, or goes off by itself", usual: { want: 5, with: {} }, needs: () => [], tries: () => "Load it and leave it alone for a minute. Nothing may creep or slip, and it mustn't go off by itself. If it does, don't use it: find out what moved first.", line: (j) => `Loaded and left alone, no part of it moves more than ${j.most} mm.`,
  // Half a second to settle on its feet, then three seconds by itself.
  run(t) { t.until(0.5, 0.1, () => false); const n = t.rig.m.links.length, start = Array.from({ length: n }, (_, i) => t.s.w.place(i)); let far = 0; t.until(3, 0.05, () => { for (let i = 0; i < n; i++) { const p = t.s.w.place(i); far = Math.max(far, Math.hypot(p[0] - start[i][0], p[1] - start[i][1], p[2] - start[i][2]) * 1000); } return far > 500; }); return far; } };
