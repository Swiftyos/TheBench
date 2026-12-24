// Turns lines of G-code into where each axis has to be at every moment, the way the program on a small motor board does it: FluidNC, which does it as Grbl does.
// It looks a few moves ahead. Every move speeds up and slows down as hard as its axes may, and goes round a corner no faster than would throw it off by a hundredth of a millimetre.
// The rules and the usual numbers are from https://raw.githubusercontent.com/bdring/FluidNC/main/FluidNC/src/Planner.cpp, Stepper.cpp and Machine/MachineConfig.h.

/** What one axis may do: mm/s, mm/s², steps a millimetre. */
export type Limits = { fast: number; quick: number; steps: number };
type P3 = [number, number, number];
/** One straight move, or a wait, or a new nought. */
type Move = { to: P3; unit: P3; long: number; most: number; quick: number; /** The fastest it may come in, squared. */ enter: number; wait?: number; line: number };

/** It leaves a corner by this much at most, and draws a round line in flats this close to it, mm. It keeps this many moves in hand, and works its speed out again a hundred times a second. */
export const CORNER = 0.01, ARC = 0.002, AHEAD = 16, SLICE = 0.01;
/** The motor's chip goes from one step to the next in this many small ones. That's switched on when it starts (bit 28, `intpol`, of the 0x10000053 in https://raw.githubusercontent.com/teemuatlut/TMCStepper/master/src/source/TMC2208Stepper.cpp), and the board's program leaves it on: https://raw.githubusercontent.com/bdring/FluidNC/main/FluidNC/src/Motors/TMC2209Driver.cpp. */ const GLIDES = 16;
const len = (v: P3) => Math.hypot(...v);

export type Runner = {
  /** Reads a whole program. A word it doesn't know stops it there, as it does on the board. */ load(text: string): void;
  /** Lets this much time go by. */ go(dt: number): void; /** Where every axis is told to be, mm from where the machine starts counting. It always stops on a whole step, and glides from one to the next. */ at(): P3; busy(): boolean; /** Which line it's at, and how many there are. */ line(): [number, number]; /** Why it stopped. */ wrong(): string | undefined };

/** `start` is where the machine is, and `zero` where its drawing's own nought is, both counted by the machine. */
export function runner(limits: [Limits, Limits, Limits], start: P3, zero: P3 = [0, 0, 0]): Runner {
  const moves: Move[] = [], here: P3 = [...start]; let end: P3 = [...start], bad: string | undefined, lines = 0, i = 0, done = 0, v = 0, off: P3 = [...zero], feed = 0, rel = false, mode: number | undefined, slice = { left: 0, rate: 0 }, ahead = 0, leaves = -1, waits = -1;
  /** The most this way allows, when no axis may do more than its own share. */
  const share = (u: P3, k: "fast" | "quick") => Math.min(...u.map((x, a) => (Math.abs(x) > 1e-9 ? limits[a][k] / Math.abs(x) : Infinity)));
  const straight = (to: P3, rate: number, line: number) => {
    // Whole steps, as the motors can only do those.
    const aim = to.map((x, a) => Math.round(x * limits[a].steps) / limits[a].steps) as P3, d = aim.map((x, a) => x - end[a]) as P3, long = len(d); if (long < 1e-9) return; const unit = d.map((x) => x / long) as P3, quick = share(unit, "quick"), most = Math.min(rate, share(unit, "fast")), last = moves.at(-1); let enter = 0;
    if (last && last.wait === undefined) { const cos = -(last.unit[0] * unit[0] + last.unit[1] * unit[1] + last.unit[2] * unit[2]); if (cos < -0.999999) enter = Infinity; else if (cos < 0.999999) { const turn = unit.map((x, a) => x - last.unit[a]) as P3, l = len(turn), half = Math.sqrt(0.5 * (1 - cos)); enter = (share(turn.map((x) => x / l) as P3, "quick") * CORNER * half) / (1 - half); } enter = Math.min(enter, last.most ** 2, most ** 2); }
    moves.push({ to: aim, unit, long, most, quick, enter, line }); end = aim;
  };
  const read = (raw: string, line: number): string | undefined => {
    const s = raw.replace(/\([^)]*\)/g, "").replace(/;.*/, "").replace(/\s+/g, "").toUpperCase(); if (!s || s === "%") return; const words = [...s.matchAll(/([A-Z])([-+]?(?:\d+\.?\d*|\.\d+))/g)]; if (words.map((w) => w[0]).join("") !== s) return `I can't read "${raw.trim()}".`;
    const w = new Map<string, number>(), g: number[] = [], m: number[] = []; for (const [, k, n] of words) if (k === "G") g.push(Number(n)); else if (k === "M") m.push(Number(n)); else w.set(k, Number(n)); if (w.has("F")) feed = w.get("F")! / 60;
    for (const n of m) if (![0, 2, 5, 30].includes(n)) return `It doesn't know M${n}.`; let how: number | undefined; for (const n of g) { if ([0, 1, 2, 3, 4, 10].includes(n)) how = n; else if (n === 90) rel = false; else if (n === 91) rel = true; else if (![17, 21, 54, 94].includes(n)) return `It doesn't know G${n}.`; } if (how !== undefined && how < 4) mode = how;
    if (how === 4) { moves.push({ to: end, unit: [0, 0, 0], long: 0, most: 0, quick: 1, enter: 0, wait: w.get("P") ?? 0, line }); return; }
    if (how === 10) { if (w.get("L") !== 2) return "It only knows G10 L2."; ["X", "Y", "Z"].forEach((k, a) => { if (w.has(k)) off[a] = w.get(k)!; }); return; }
    if (!["X", "Y", "Z"].some((k) => w.has(k))) return; const to = ["X", "Y", "Z"].map((k, a) => (w.has(k) ? (rel ? end[a] + w.get(k)! : w.get(k)! + off[a]) : end[a])) as P3; if (mode === undefined) return "It moves, and nobody said how."; if (mode && !feed) return "It has to draw, and nobody said how fast.";
    if (mode < 2) { straight(to, mode ? feed : Infinity, line); return; }
    // Round the middle, a lot of short flats.
    const c = [end[0] + (w.get("I") ?? 0), end[1] + (w.get("J") ?? 0)], r = Math.hypot(end[0] - c[0], end[1] - c[1]), a0 = Math.atan2(end[1] - c[1], end[0] - c[0]), a1 = Math.atan2(to[1] - c[1], to[0] - c[0]); if (r < 1e-6 || Math.abs(Math.hypot(to[0] - c[0], to[1] - c[1]) - r) > 0.05) return "That round line doesn't end where it says.";
    let by = a1 - a0; if (mode === 2 && by >= -1e-9) by -= 2 * Math.PI; if (mode === 3 && by <= 1e-9) by += 2 * Math.PI; const n = Math.max(1, Math.floor(Math.abs(0.5 * by * r) / Math.sqrt(ARC * (2 * r - ARC)))), z0 = end[2]; for (let k = 1; k < n; k++) { const a = a0 + (by * k) / n; straight([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), z0 + ((to[2] - z0) * k) / n], feed, line); } straight(to, feed, line);
  };
  /** How fast it may leave this move: whatever still lets it stop at the end of all the moves it knows of. */
  const leave = (k: number): number => { let q = 0; for (let j = Math.min(moves.length, k + AHEAD) - 1; j > k; j--) { const m = moves[j]; if (m.wait !== undefined) { q = 0; continue; } q = Math.min(m.enter, q + 2 * m.quick * m.long); } return k + 1 >= Math.min(moves.length, k + AHEAD) ? 0 : Math.sqrt(q); };
  /** The next hundredth of a second of this move, or what's left of it: how far it gets, and how long that takes. */
  const next = (m: Move, out: number): { far: number; t: number } => {
    let t = SLICE, far = 0; for (let k = 0; k < 8 && t > 1e-9; k++) {
      const left = m.long - done - far; if (left < 1e-9) break; const stop = (v * v - out * out) / (2 * m.quick);
      if (left <= stop + 1e-9) { const dt = Math.min(t, v + out > 1e-6 ? (2 * left) / (v + out) : t), slow = (v - out) / ((2 * left) / Math.max(1e-9, v + out)); far += v * dt - (slow * dt * dt) / 2; v = Math.max(out, v - slow * dt); t -= dt; }
      else if (v < m.most - 1e-9) { /* It speeds up until it has to slow down again, or right to the end. */ const x = Math.min(left, (out * out - v * v + 2 * m.quick * left) / (4 * m.quick)), peak = Math.sqrt(v * v + 2 * m.quick * Math.max(0, x)), dt = Math.min(t, (Math.min(m.most, peak) - v) / m.quick); if (dt < 1e-9) { far += v * Math.min(t, 1e-6); t -= 1e-6; continue; } far += v * dt + (m.quick * dt * dt) / 2; v += m.quick * dt; t -= dt; }
      else { const dt = Math.min(t, (left - stop) / v); far += v * dt; t -= dt; }
    } return { far: Math.min(far, m.long - done), t: SLICE - t };
  };
  return {
    load(text) { const l = text.split(/\r?\n/); lines += l.length; if (!bad) for (let k = 0; k < l.length && !bad; k++) { const no = read(l[k], k + 1); if (no) bad = `Line ${k + 1}: ${no}`; } },
    go(dt) {
      while (dt > 1e-12 && i < moves.length) {
        const m = moves[i]; if (m.wait !== undefined) { if (waits < 0) waits = m.wait; const t = Math.min(dt, waits); waits -= t; dt -= t; v = 0; if (waits <= 1e-12) { waits = -1; i++; leaves = -1; } continue; }
        if (leaves < 0) { leaves = leave(i); done = 0; slice = { left: 0, rate: 0 }; } if (slice.left <= 1e-12) { const s = next(m, leaves); slice = { left: Math.max(1e-6, s.t), rate: s.far / Math.max(1e-6, s.t) }; ahead = 0; }
        const t = Math.min(dt, slice.left); ahead += slice.rate * t; slice.left -= t; dt -= t; const far = Math.min(m.long, done + ahead); for (let a = 0; a < 3; a++) here[a] = m.to[a] - m.unit[a] * (m.long - far); if (slice.left <= 1e-12) { done = far; ahead = 0; } if (done >= m.long - 1e-9) { here.splice(0, 3, ...m.to); i++; leaves = -1; }
      }
    },
    at: () => here.map((x, a) => Math.round(x * limits[a].steps * GLIDES) / (limits[a].steps * GLIDES)) as P3, busy: () => i < moves.length, line: () => [moves[Math.min(i, moves.length - 1)]?.line ?? 0, lines], wrong: () => bad };
}
