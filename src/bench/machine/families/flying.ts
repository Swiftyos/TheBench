// How a drone of any size is flown here: what it's told to do by itself, the jobs it can be given, and the settings its flight controller starts from.
import { clamp, type Vec } from "../../sim/engine";
import { Guard } from "../brains/dodge";
import { heft, hoverBrain, hoverJobs, HOVERS } from "../brains/hover";
import { ableOf, Pilot } from "../brains/pilot";
import { S, wait, type Brain, type Play, type Sim, type Skill } from "../play";
import { adrift, byEye, flashing } from "./extras";

export type Look = { color: string; accent: string; label: string };
/** Flying along slowly takes a little less than hovering, because a moving propeller always has fresh air. Seven of DJI's own pairs of figures, hovering and flying, say a tenth. */
export const CRUISE = 1.1;
export const params = (o: Record<string, number>, note = "Starting settings worked out from this build. Follow ArduPilot's first-flight and tuning guides before trusting them.") => `# ${note}\n` + Object.entries(o).map(([k, v]) => `${k},${v}`).join("\n") + "\n";

export type Flight = { /** Metres a second. */ fast: number; gps: boolean; self: Play["self"]; /** How high it works, metres. */ height: number; /** How wide it circles. */ round: number; /** Below 1 it turns and stops more gently, the way a heavy one has to. */ firm?: number; /** Most it leans, radians. */ tilt?: number; climb?: number; yaw?: number; /** How far back the view stands, metres. */ far?: number; /** Metres between one row and the next, when its work is going up and down a field. */ row?: number; /** Small and nimble enough for gates. */ gates?: boolean; hook?: string; /** It has sensors for seeing what's in the way. */ sees?: boolean; /** Its flight controller feels gusts and leans into them. */ feels?: boolean };
const SEEK: Skill = { id: "seek", name: "Find its own way to", says: "fly low to a place with only its own sensors to tell it what's in the way", needs: "spot" };
const BLOW: Skill = { id: "blow", name: "See how much wind it can take", says: "hold still while the wind gets stronger and stronger, until it can't" };
const ROWS: Skill = { id: "rows", name: "Fly the rows", says: "go up and down the field in rows, at one height" };
export const play = (o: Flight): Play => ({ places: ["field", "grove", "flat", "rocks", "steps", "rough"], start: (p) => ({ at: p.id === "flat" ? [0.4, -1.6, 0.002] : [0, 0, 0.008], yaw: p.id === "flat" ? Math.PI / 2 : 0 }), blown: true, dt: 0.001, every: 2, sticks: [S.x(), S.r(), S.z(), S.y()], hint: `Hold R to take off, then W to go. ${o.gps ? "Let go and it stops where it is." : "Let go and it drifts with the wind."}`, self: o.self, view: { far: o.far ?? 2.4, follow: true },
  skills: [...(o.gps ? HOVERS : byEye(HOVERS)), ...(o.gates === false ? [] : [{ id: "gates", name: "Fly the gates", says: "fly through all the race gates" }]), ...(o.row ? [ROWS] : []), ...(o.sees ? [SEEK] : []), ...(o.gps ? [BLOW] : []), { id: "drop", name: o.hook ?? "Drop the parcel", says: "let go of what it carries" }],
  brain: (s) => droneBrain(s, o) });

/** How firmly it can be flown. Big propellers take time to speed up, and a small battery can't hurry them, so asking for more than the motors can follow makes it rock from side to side until it goes over. */
function nimble(s: Sim): number {
  const { m } = s.b, { kg, com, I } = heft(s.b), list = m.rotors.map((r) => { const w = 2 * Math.PI * r.at_n, T = (kg * 9.81) / m.rotors.length; return Math.abs(r.at[1] / 1000 - com[1]) * ((2 * T) / w) * ((0.75 * r.imax * 60) / (2 * Math.PI * r.kv) / r.inertia); });
  return Math.cbrt((0.7 * list.reduce((a, x) => a + x, 0)) / Math.max(I[0], 1e-6) / 2700);
}
function droneBrain(s: Sim, o: Flight): Brain {
  const { fast, gps } = o, guard = gps && o.sees ? new Guard(s, 9.81 * Math.tan(Math.min(0.35, (o.tilt ?? 0.6) * 0.6)) * Math.min(1, o.firm ?? 1), 9.81 * Math.tan(o.tilt ?? 0.6)) : undefined, h = hoverBrain(s, { guard, fast, feels: o.feels, firm: o.firm && Math.min(o.firm, nimble(s)), tilt: o.tilt, climb: o.climb, yaw: o.yaw }), { to, over, jobs } = hoverJobs(s, h, { height: o.height, fast, round: o.round, down: o.firm && o.firm < 1 ? 1.6 : undefined }), carry = s.b.m.grips.length > 0; if (carry) s.w.weld(0, true);
  const steady = gps ? h.tick : adrift(s, h), radio = new Pilot(s, h, { able: ableOf(s, gps, !!guard), steady, loose: adrift(s, h), home: jobs.home, guard }); let tipped = 0;
  return flashing(s, { radio, tick: (dt, want) => (radio.on ? radio.tick(dt, want) : steady(dt, want)), /** On its back, or on its side, and not going anywhere. */ down: () => { tipped = radio.on && s.turn[8] < 0.35 && Math.hypot(...s.w.speed(0)) < 0.4 ? tipped || s.w.t : 0; return tipped && s.w.t - tipped > 1.5 ? "It has tipped over" : ""; }, hud: () => { const p = s.w.pack(0); return [["Height", `${Math.max(0, s.at[2] - (h.floor ?? 0)).toFixed(1)} m`], ["Speed", `${Math.hypot(...s.w.speed(0)).toFixed(1)} m/s`], ["Battery", `${Math.round(p.soc * 100)}%`], ["Power", `${Math.round(p.volts * p.amps)} W`], ...((s.place.wind ? [["Wind", `${Math.hypot(...s.w.air).toFixed(1)} m/s`]] : []) as [string, string][]), ...((guard && guard.near < 30 ? [["Nearest thing", `${guard.near.toFixed(1)} m`]] : []) as [string, string][])]; }, skills: {
    ...jobs,
    // A gate is 1.4 metres across, so it waits until it is square in front and has stopped sliding sideways before it goes for it.
    *gates() { const room = Math.max(0.1, 0.62 - (s.b.hi[1] - s.b.lo[1]) / 2000);
      for (const t of s.place.things.filter((t) => t.id.startsWith("gate-"))) { const y = t.yaw ?? 0, f: Vec = [Math.cos(y), Math.sin(y), 0], says = t.id.replace("-", " "), by = (d: number): Vec => [t.at[0] + f[0] * d, t.at[1] + f[1] * d, t.at[2]], v = () => s.w.speed(0), aside = (p: number[]) => Math.hypot(p[0] * f[1] - p[1] * f[0], p[2]);
        yield* to(by(-2.2), `Lining up on ${says}`, 0.5); for (const from = s.w.t; s.w.t - from < 8 && aside([s.at[0] - t.at[0], s.at[1] - t.at[1], s.at[2] - t.at[2]]) + aside(v()) * 0.4 > room; ) yield `Lining up on ${says}`; yield* to(by(1.8), `Through ${says}`, 0.6); } },
    // The clear strip of the field, south of the pad.
    *rows() { const gap = clamp(o.row ?? 4, 3, 7), n = Math.max(2, Math.floor(14 / gap) + 1), z = o.height; for (let i = 0; i < n; i++) { const y = -15 - i * gap, ends = i % 2 ? [20, 2] : [2, 20]; yield* i ? to([ends[0], y, z], "Moving over one row", 0.6, false) : over([ends[0], y, z], "Going to the first row", 0.6); yield* to([ends[1], y, z], `Row ${i + 1} of ${n}`, 0.6, false); } },
    // Two metres a second more each time. It's lost when it's blown further off than its own width and a bit.
    *blow(a) { const w = s.o.weather; if (!w) { yield* wait(s, 2, "There's no wind in here"); return; } const start = s.place.wind ?? [1, 0, 0], l = Math.hypot(...start) || 1, way = [start[0] / l, start[1] / l] as const, lean = 1 / Math.log(10 / (s.place.rough ?? 0.05)), give = Math.max(1.5, (s.b.hi[0] - s.b.lo[0]) / 1000), at: Vec = [0, 0, Math.max(o.height, 3)]; yield* jobs.takeoff(a); let ok = 0, strongest = 0, how = "";
      const set = (v: number) => s.w.wind([way[0] * v, way[1] * v, 0], v * lean); try { for (let v = 4; v <= 40; v += 2) { set(v); h.go(at, false); let t = s.w.t; while (s.w.t - t < 5) yield `${v} m/s of wind, and it's settling`; let far = 0, top = 0; t = s.w.t; while (s.w.t - t < 12 && far < give) { far = Math.max(far, Math.hypot(s.at[0] - at[0], s.at[1] - at[1])); top = Math.max(top, Math.hypot(...s.w.air)); yield `${v} m/s of wind: ${far.toFixed(1)} m off its spot`; } if (far >= give) { how = `at ${v} it was blown off its spot`; break; } ok = v; strongest = top; } } finally { set(w.wind); }
      yield* wait(s, 3, ok ? `It held still in ${ok} m/s of wind, with gusts to ${strongest.toFixed(0)}${how ? `, and ${how}` : ", which is a storm"}` : `Even 4 m/s of wind blew it off its spot`); },
    *drop() { if (carry) { radio.drop(); yield* wait(s, 1.2, "Parcel away"); } } } });
}
