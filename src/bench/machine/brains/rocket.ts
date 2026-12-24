// Flies the two rockets. The model rocket is left to the simulator: this only counts down, burns the motor along its published curve and fires the parachute.
import { add, cross, len, mul, sub, turned, unit, unturned, type Vec } from "../../sim/engine";
import { clamp, wait, type Brain, type Job, type Sim } from "../play";
import type { Climb, Row } from "../families/launcher";

/** The launch stand: where the rail stops above the ground, how long it is, and how far its face stands from the middle of the slot. Metres. */
export const RAIL = { top: 2, len: 1.8, half: 0.01, gap: 0.0015, seat: 0.24 };
/** Air gets thinner as it climbs (the standard atmosphere's lowest layer). */
export const airAt = (h: number) => 1.225 * (1 - 2.25577e-5 * Math.max(0, h)) ** 4.25588;
/** Wind is slower near the ground. The engine uses the same rule. */
export const windAt = (v: number, z: number) => v * (Math.max(z, 0.3) / 10) ** 0.15;

export type RocketPlan = {
  /** Push in newtons this long after lighting, and how much of the propellant has gone, 0 to 1. */ push(t: number): number; gone(t: number): number;
  burn: number; delay: number; /** Propellant, kg. */ fuel: number; /** Frontal area, m². */ area: number; /** Drag number at a speed, motor lit or not. */ drag(v: number, lit: boolean): number; /** What the description's own drag entry already takes off, m². */ base: number;
  /** Side of the body the air sees when it flies crooked, m², and how high up its middle is, m. */ side: number; mid: number;
  chute: { d: number; cd: number; line: number }; /** Upper rail button and nozzle, metres above the tail. */ button: number; nozzle: number; tall: number; /** Middle of the tube to the middle of the rail. */ off: number; /** How far the cord pays out. */ cord: number; name: string;
};
export type FlightLog = { t: number; h: number; v: number; far: number; tilt: number }[];
const quat = (z: Vec, yaw = 0): [number, number, number, number] => { const c = Math.cos(yaw / 2), s = Math.sin(yaw / 2), w = 1 + z[2], n = Math.hypot(w, z[0], z[1]) || 1, a = w < 1e-6 ? [0, 1, 0, 0] : [w / n, -z[1] / n, z[0] / n, 0]; return [a[0] * c - a[3] * s, a[1] * c + a[2] * s, a[2] * c - a[1] * s, a[3] * c + a[0] * s]; };
const AWAY: Vec = [0, 0, -300];

export function rocketBrain(s: Sim, p: RocketPlan): Brain & { log: FlightLog; readonly mode: string; readonly best: number } {
  const { w } = s, fuel = s.link("fuel"), cord = s.link("cord"), nose = s.link("nose"), home = s.at, yaw = s.yaw, wind = s.place.wind ?? [0, 0, 0], canopy = (Math.PI * p.chute.d ** 2) / 4, log: FlightLog = [], full = s.b.kg;
  let mode: "pad" | "count" | "up" | "coast" | "chute" | "down" = "pad", lit = 0, opened = 0, best = 0, onRail = true, count = 0, still = 0, lean: Vec = [0, 0, 1], held = false, sag = 0;
  /** Things that are only drawn are carried along: put where they belong, and sent off at the right speed so they don't lag a step behind. */
  const thing = (id: string, at: Vec, up: Vec = [0, 0, 1], turn = 0, going: Vec = [0, 0, 0]) => { const i = s.things[id]; if (i !== undefined) { w.put_(i, [...at, ...quat(up, turn)]); w.launch(i, [...going, 0, 0, 0]); } };
  /** The nose is a push fit. Until the charge fires, neither it nor the cord can go anywhere. */
  const hold = (on: boolean) => { w.set("body", cord, 3, on ? 0 : p.cord); w.set("body", nose, 3, on ? 0 : 2.6); };
  const reset = () => { mode = "pad"; onRail = true; best = 0; opened = 0; still = 0; sag = 0; lean = [0, 0, 1]; log.length = 0; s.trail.length = 0; s.marks.length = 0; w.put_(0, [...home, ...quat([0, 0, 1], yaw)]); w.put_(cord, [0]); w.put_(nose, [0]); hold(true); w.set("body", fuel, 0, p.fuel); };
  const breeze = (z: number): Vec => [windAt(wind[0], z), windAt(wind[1], z), 0];
  /** Everything the engine's own strips and drag don't cover: drag that changes with speed and slant, and air crossing the tube. */
  const air = (rho: number, burning: boolean) => {
    const at = s.at, turn = s.turn, mid = s.point(0, [0, 0, p.mid * 1000]), arm = sub(mid, at), v = sub(add(w.speed(0), cross(w.spin(0), arm)), breeze(at[2])), u = unturned(turn, v), along = u[2], side = Math.hypot(u[0], u[1]), all = Math.hypot(along, side); if (all < 0.5) return;
    const slant = Math.atan2(side, Math.abs(along)), more = slant < 0.297 ? 1 + 0.3 * (slant / 0.297) ** 2 * (3 - (2 * slant) / 0.297) : 1.3 * clamp((Math.PI / 2 - slant) / 1.274, 0, 1), cd = p.drag(all, burning), q = 0.5 * rho;
    const axial = -Math.sign(along) * q * (p.area * cd * more * all * all - p.base * along * along), cross_ = -q * 1.1 * p.side * side; w.push(0, [0, 0, p.mid], turned(turn, [cross_ * u[0], cross_ * u[1], axial]));
  };
  /** The parachute pulls on the end of the cord, against the air going past it. */
  const pull = (rho: number) => {
    const knot = s.point(cord, [0, 0, 0]), v = sub(w.speed(cord), breeze(knot[2])), fast = len(v), open = clamp((w.t - opened) / 0.5, 0.04, 1) ** 2, force = Math.min(0.5 * rho * p.chute.cd * canopy * open * fast * fast, full * 9.81 * 14);
    if (mode === "chute" && fast > 0.05) w.push(cord, [0, 0, 0], mul(v, -force / fast));
    // The canopy itself is only drawn: it trails downwind of the knot, and settles on the grass once the pull has gone.
    const dt = s.b.m.play.dt * s.b.m.play.every, want = mode === "down" ? unit([wind[0] + 1e-3, wind[1], 0.36 * Math.hypot(wind[0] + 1e-3, wind[1])]) : fast > 0.3 ? unit(add(mul(v, -1 / fast), [0, 0, 0.25])) : ([0, 0, 1] as Vec); lean = unit(add(mul(lean, 1), mul(sub(want, lean), Math.min(1, dt * (mode === "down" ? 0.9 : 3.5)))));
    if (mode === "down") sag = Math.min(1, sag + dt * 0.5); const small = w.t - opened < 0.35; const going = w.speed(cord); thing("bundle", small ? knot : AWAY, lean, 0, going); thing("canopy", small ? AWAY : knot, lean, 0.4, mode === "down" ? undefined : going);
  };
  const eject = () => { mode = "chute"; opened = w.t; hold(false); const out = 7, up = turned(s.turn, [0, 0, 1]), share = (s.b.links[nose].kg + s.b.links[cord].kg) / full; w.launch(0, [...sub(w.speed(0), mul(up, out * share)), ...w.spin(0)]); w.launch(cord, [out]); w.launch(nose, [5]); s.marks.push({ at: s.at, c: "#b7a6ff", r: 0.05 }); };
  const light = () => { mode = "up"; lit = w.t; };
  const say = () => (mode === "up" ? "Motor burning" : mode === "coast" ? "Coasting up" : mode === "chute" ? "Under the parachute" : mode === "down" ? "Down" : "On the pad");
  hold(true); thing("flame", AWAY); thing("canopy", AWAY); thing("bundle", AWAY); w.set("body", fuel, 0, p.fuel);
  return {
    log, get mode() { return mode; }, get best() { return best; },
    tick(dt, want) {
      if (want.z > 0.5 && !held && mode === "pad") { mode = "count"; count = 5; } held = want.z > 0.5; if (mode === "count") { count -= dt; if (count <= 0) light(); }
      const z = s.at[2], h = z - home[2], t = w.t - lit, burning = mode === "up", rho = airAt(h); w.set("world", 0, 4, rho); const push = burning ? p.push(t) : 0; w.jet(0, push);
      if (burning) { w.set("body", fuel, 0, Math.max(1e-6, p.fuel * (1 - p.gone(t)))); if (t >= p.burn) { mode = "coast"; s.marks.push({ at: s.at, c: "#ff501d", r: 0.05 }); } }
      if (onRail) { // The buttons are in the slot: it can only slide up.
        const vz = Math.max(0, w.speed(0)[2]), sit = mode === "pad" || mode === "count" || (z <= home[2] + 1e-6 && push < full * 9.81); w.put_(0, [home[0], home[1], sit ? home[2] : Math.max(z, home[2]), ...quat([0, 0, 1], yaw)], true); if (!sit) w.launch(0, [0, 0, vz, 0, 0, 0]); if (z + p.button > RAIL.top) onRail = false; }
      if (mode === "up" || mode === "coast") air(rho, burning && push > 0); if (mode === "coast" && t >= p.burn + p.delay) eject(); if (mode === "chute" || mode === "down") pull(rho); else { thing("canopy", AWAY); thing("bundle", AWAY); } // Packed away until it's wanted: it has no shape, so nothing else would stop it falling.
      if (mode === "coast" && t > p.burn + 0.5 && Math.min(z, s.point(0, [0, 0, p.tall * 1000])[2]) < 0.1) eject();
      if (mode === "chute") { still = len(w.speed(0)) < 0.7 && s.at[2] < p.tall + 0.2 ? still + dt : 0; if (still > 0.4) mode = "down"; }
      if (h > best) best = h; const f = burning && push > 0.2 ? 1 : 0, noz = s.point(0, [0, 0, p.nozzle * 1000]); thing("flame", f ? noz : AWAY, turned(s.turn, [0, 0, 1]), w.t * 40, w.speed(0));
      if (mode !== "pad" && mode !== "count" && mode !== "down") { const last = log.at(-1); if (!last || t - last.t >= 0.02) log.push({ t, h, v: len(w.speed(0)), far: Math.hypot(s.at[0] - home[0], s.at[1] - home[1]), tilt: Math.acos(clamp(turned(s.turn, [0, 0, 1])[2], -1, 1)) }); const p0 = s.trail.at(-1); if (!p0 || len(sub(p0, s.at)) > 0.6) s.trail.push(s.at); }
    },
    hud: () => [["Height", `${Math.max(0, s.at[2] - home[2]).toFixed(mode === "pad" ? 0 : 1)} m`], ["Speed", `${(len(w.speed(0)) * 3.6).toFixed(0)} km/h`], ["Highest", `${best.toFixed(0)} m`], ["Now", mode === "count" ? `Lighting in ${Math.ceil(count)}` : say()], ["Since lighting", mode === "pad" || mode === "count" ? "0 s" : `${(w.t - lit).toFixed(1)} s`]],
    eye: () => { const a = s.point(0, [0, 0, p.tall * 500]); if (mode !== "chute" && mode !== "down") return a; const k = s.point(cord, [0, 0, 0]), up = clamp((w.t - opened) / 1.5, 0, 1) * (1 - sag); return [a[0] + (k[0] - a[0]) * up, a[1] + (k[1] - a[1]) * up, a[2] + (k[2] + p.chute.line * 0.35 - a[2]) * up]; },
    skills: {
      *launch(): Job { if (mode !== "pad") reset(); yield* wait(s, 0.6, "Everyone back, sky clear"); mode = "count"; count = 5; while ((mode as string) === "count") yield `Lighting in ${Math.ceil(count)}`; while ((mode as string) !== "down") yield say(); yield* wait(s, 2, `Down safe. It reached ${Math.round(best)} m`); },
      *again(): Job { reset(); yield* wait(s, 0.5, "Back on the pad with a fresh motor"); },
    },
  };
}

/** All the screen needs to show a flight that was worked out beforehand. Metres and seconds. */
export type Show = {
  rows: Row[]; /** Where each moment is drawn, ahead and up. */ path: [number, number][]; climb: Climb; base: Vec; /** Each stage: how high its nozzles sit in the stack, and how long it is. */ stages: { link: string; z: number; len: number }[]; shell: { z: number; len: number; d: number };
  tall: number; /** Where the payload stands, and how tall it is. */ foot: number; sat: number; puffs: number; puff: number; /** Height at which each stage's flame spreads. */ high: number[]; /** Heights at which the sky takes its next shade. */ sky: number[]; /** How far off the sky is drawn. */ far: number; globe: { r: number; gap: number; /** How far round the picture of the Earth ever turns. */ turns: number }; /** Width of the bunch of nozzles. */ spread: number; name: string; end: string;
};
const ORDER = ["First", "Second", "Third"], RAD = Math.PI / 180, GONE: Vec = [0, 0, -9000];
/** Shows a space rocket's flight. The engine doesn't push it: every part is put where the sums say, with the right speed so nothing lags. */
export function launcherBrain(s: Sim, p: Show): Brain & { rows: Row[]; readonly now: Row; readonly mode: string; /** Which parts are still joined to the payload. */ readonly joined: string[] } {
  const { w } = s, { rows, climb: C } = p, load = s.link("load"), stage = p.stages.map((x) => s.link(x.link)), cover = [s.link("cover-a"), s.link("cover-b")], wings = ["wing-a", "wing-b", "wing-a2", "wing-b2"].map((n) => s.link(n)), when = (name: string, n = 0) => C.events.filter((e) => e.name === name)[n]?.t ?? Infinity, end = rows.at(-1)!.t;
  type Loose = { back: number; v: number; turn: number; up: Vec };
  let mode: "pad" | "count" | "up" | "there" = "pad", T = 0, k = 0, count = 0, held = false, lean = 90, rate = 1, eyeAt = p.tall / 2, open = 0, loose: (Loose | null)[] = [], now: Row = rows[0], up: Vec = [0, 0, 1], since = 0;
  const free = when("free"), split = when("fairing");
  /** The moment between two rows. */
  const at = (t: number): { r: Row; x: number; z: number } => { while (k + 1 < rows.length - 1 && rows[k + 1].t <= t) k++; while (k > 0 && rows[k].t > t) k--; const a = rows[k], b = rows[k + 1], f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0, mix = (q: "height" | "speed" | "mass" | "push" | "press" | "along" | "orbital" | "g" | "pitch") => a[q] + (b[q] - a[q]) * f, [x0, z0] = p.path[k], [x1, z1] = p.path[k + 1]; return { r: { ...a, t, height: mix("height"), speed: mix("speed"), mass: b.stage === a.stage ? mix("mass") : a.mass, push: a.push, press: mix("press"), along: mix("along"), orbital: mix("orbital"), g: mix("g"), pitch: b.stage === a.stage ? mix("pitch") : a.pitch }, x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f }; };
  /** Time runs true while something is happening and faster in between. */
  const pace = (t: number) => { let d = Infinity; for (const [e, before, after] of [[0, 0, 7], ...C.events.map((e) => [e.t, 1.5, e.name === "drop" ? 9 : e.name === "fairing" ? 5 : e.name === "free" ? 16 : 1.5])]) d = Math.min(d, Math.max(0, t < e ? e - before - t : t - e - after)); return now.now === "orbit" ? Math.min(500, 1 + 0.9 * d + (d / 14) ** 2) : Math.min(16, 1 + 0.6 * d); };
  const carry = (i: number, o: Vec, dir: Vec, v: Vec, yaw = 0) => { w.put_(i, [...o, ...quat(dir, yaw)]); w.launch(i, [...v, 0, 0, 0]); }, draw = (id: string, o: Vec, dir: Vec = [0, 0, 1], v: Vec = [0, 0, 0], yaw = 0) => { const i = s.things[id]; if (i !== undefined) carry(i, o, dir, v, yaw); }, hide = (id: string) => draw(id, GONE);
  const step = (o: Vec, d: Vec, m: number): Vec => [o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m], tip = (d: Vec, a: number): Vec => [d[0] * Math.cos(a) + d[2] * Math.sin(a), d[1], d[2] * Math.cos(a) - d[0] * Math.sin(a)];
  const reset = () => { mode = "pad"; T = 0; k = 0; lean = 90; eyeAt = p.tall / 2; open = 0; loose = []; s.trail.length = 0; since = 0; };
  const say = (): string => {
    if (mode === "pad") return "On the pad"; if (mode === "count") return `Lighting in ${Math.ceil(count)}`; if (T >= free) return p.end; if (now.now === "orbit") return now.push > 0 ? "Second burn" : "Coasting round to the right place"; if (T < 8) return "Lift-off"; if (now.now === "coast") return `${ORDER[now.stage - 2] ?? "Last"} stage away`;
    if (C.sound && Math.abs(T - C.sound.t) < 5) return "Faster than sound"; if (now.stage === 1 && now.press > C.press.q * 0.93) return "The air presses hardest here, so it eases off"; if (T > split && T < split + 9) return "Nose cover off: hardly any air left"; return `${ORDER[now.stage - 1]} stage burning`;
  };
  reset();
  return {
    rows, get now() { return now; }, get mode() { return mode; }, get joined() { return [...p.stages.map((x, i) => (loose[i] ? "" : x.link)), loose[8] ? "" : "cover"].filter(Boolean); },
    tick(dt, want) {
      if (want.z > 0.5 && !held && mode === "pad") { mode = "count"; count = 5; } held = want.z > 0.5; if (mode === "count") { count -= dt; if (count <= 0) mode = "up"; }
      const flying = mode === "up", a = at(T); now = a.r; rate = flying ? pace(T) : mode === "there" ? 1 : 0; const step1 = flying ? Math.min(rate * dt, end - T) : 0; if (flying) T += step1; if (flying && T >= end - 1e-6) mode = "there"; const b = at(T), base = p.base, B: Vec = [base[0] + a.x, base[1], base[2] + a.z], v: Vec = [(b.x - a.x) / dt, 0, (b.z - a.z) / dt];
      // It turns no faster than 3 degrees a second, so staging doesn't make it jerk.
      const to = mode === "pad" || mode === "count" ? 90 : now.pitch; lean += clamp(to - lean, -3 * step1, 3 * step1); up = [Math.cos(lean * RAD), 0, Math.sin(lean * RAD)]; const pull = now.push / now.mass;
      const let_go = (i: number, speed: number) => { loose[i] = { back: 0, v: speed, turn: 0, up }; }; p.stages.forEach((_, i) => { const t = i < p.stages.length - 1 ? when("drop", i) : free; if (T >= t && !loose[i] && mode !== "pad") let_go(i, i < p.stages.length - 1 ? 2.4 : 0.8); }); if (T >= split && !loose[8]) let_go(8, 0.6);
      loose.forEach((l) => { if (l) { const run = mode === "there" ? dt : step1; l.v += (T < free ? pull : 0) * run; l.back += l.v * run; l.turn += run; } });
      p.stages.forEach((x, i) => { const l = loose[i], o = step(B, up, x.z); if (!l) return carry(stage[i], o, up, v); if (l.back > p.far * 0.8) return carry(stage[i], GONE, [0, 0, 1], [0, 0, 0]); const dir = tip(l.up, l.turn * (i === p.stages.length - 1 ? 0.004 : 0.02)), mid = step(step(o, up, x.len / 2), l.up, -l.back); carry(stage[i], step(mid, dir, -x.len / 2), dir, v); });
      const home = step(B, up, p.foot); carry(load, home, up, v); { const l = loose[8]; cover.forEach((c, i) => { const side = i ? -1 : 1; if (!l) return carry(c, home, up, v); if (l.back > p.far * 0.8) return carry(c, GONE, [0, 0, 1], [0, 0, 0]); const wide = side * (l.turn * 1.6 + 0.12 * l.turn ** 2), roll = Math.min(2.6, l.turn * 0.13) * side, o = step(home, l.up, -l.back), q = quat(l.up), c2 = Math.cos(-roll / 2), s2 = Math.sin(-roll / 2); w.put_(c, [o[0], o[1] + wide, o[2], q[0] * c2 - q[1] * s2, q[0] * s2 + q[1] * c2, q[2] * c2 + q[3] * s2, q[3] * c2 - q[2] * s2]); w.launch(c, [...v, 0, 0, 0]); }); }
      if (T >= free) open = Math.min(1, open + dt / 7); const swing = (from: number) => { const x = clamp(open * 2 - from, 0, 1); return x * x * (3 - 2 * x); }; wings.forEach((q, i) => { const side = i % 2 ? -1 : 1; w.put_(q, [i < 2 ? (-side * Math.PI * swing(0)) / 2 : side * Math.PI * swing(1)]); });
      // Flames, smoke, sky and the Earth are only drawn.
      p.stages.forEach((x, i) => { const on = now.push > 0 && now.stage === i + 1 && !loose[i] && (mode === "up" || (mode === "count" && count < 0.6)), wide = now.height > p.high[i], o = step(B, up, x.z); for (const [id, show] of [[`flame-${i}`, on && !wide], [`flame-${i}-high`, on && wide]] as const) if (show) draw(id, o, up, v, s.steps * 2.39); else hide(id); });
      if (mode === "up") since += dt; for (let i = 0; i < p.puffs; i++) { const t = since - i * 0.16, a = i * 2.39996, out = p.spread * 0.7 + (1 - Math.exp(-t / 3.4)) * p.tall * (0.24 + 0.2 * ((i * 0.618) % 1)); if (t < 0 || t > 26 || mode !== "up") hide(`puff-${i}`); else draw(`puff-${i}`, [base[0] + Math.cos(a) * out, base[1] + Math.sin(a) * out, p.puff * (0.1 + 0.3 * Math.min(1, t / 5)) - (t > 18 ? ((t - 18) / 8) * p.puff * 1.6 : 0)], [0, 0, 1], [0, 0, 0], a + t * 0.05); }
      const goal = mode === "pad" || mode === "count" ? p.tall / 2 : T >= free ? p.foot + p.sat / 2 : loose.reduce((z, l, i) => (l && i < 8 ? Math.max(z, p.stages[i + 1]?.z ?? 0) : z), 0) / 2 + (loose[8] ? p.foot + p.sat : p.tall) / 2; eyeAt += (goal - eyeAt) * Math.min(1, dt * 0.9); const eye = step(B, up, eyeAt), h = now.height, shade = p.sky.findLastIndex((z) => h >= z); p.sky.forEach((_, i) => (i === shade ? draw(`sky-${i}`, eye, [0, 0, 1], v) : hide(`sky-${i}`)));
      if (h > 1500) { const g = clamp((h - 1500) / 8500, 0, 1), under = p.globe.gap + (1500 - p.globe.gap) * (1 - g) ** 2, turn = -p.globe.turns * (1 - Math.exp(-now.along / 6.378e6 / p.globe.turns)), i = s.things.globe; if (i !== undefined) { w.put_(i, [eye[0], eye[1], eye[2] - under - p.globe.r, Math.cos(turn / 2), 0, Math.sin(turn / 2), 0]); w.launch(i, [...v, 0, 0, 0]); } } else hide("globe");
      if (mode === "up" && now.now !== "orbit") { const q = s.trail.at(-1), o = step(B, up, 0); if (!q || len(sub(q, o)) > (h < 400 ? 1.5 : 7)) s.trail.push(o); }
    },
    hud: () => [["Time", mode === "pad" || mode === "count" ? "0 s" : T < 60 ? `${Math.floor(T)} s` : T < 3600 ? `${Math.floor(T / 60)} min ${Math.floor(T % 60)} s` : `${Math.floor(T / 3600)} h ${Math.floor((T % 3600) / 60)} min`], ["Height", now.height < 1000 ? `${Math.max(0, now.height).toFixed(0)} m` : `${(now.height / 1000).toFixed(now.height < 1e5 ? 1 : 0)} km`], ["Speed", now.speed < 1000 ? `${now.speed.toFixed(0)} m/s` : `${(now.speed / 1000).toFixed(2)} km/s`], ["Weight", `${(now.mass / 1000).toFixed(now.mass < 1e5 ? 1 : 0)} t`], ["Now", say()], ["Clock", rate > 1.5 && mode === "up" ? `${rate.toFixed(0)} times faster` : "Real time"]],
    eye: () => { const o = w.place(load), d = turned(w.turn(load), [0, 0, 1]); return step(o, d, eyeAt - p.foot); },
    skills: {
      *launch(): Job { if (mode !== "pad") reset(); yield* wait(s, 0.6, "Everyone clear of the pad"); mode = "count"; count = 5; while ((mode as string) === "count" || (mode as string) === "up") yield say(); yield* wait(s, 3, p.end); },
      *again(): Job { reset(); yield* wait(s, 0.5, "A fresh rocket on the pad"); },
    },
  };
}
