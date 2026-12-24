// A mower's blade: a motor hangs face down in a cup through the floor, a steel hub grips its shaft, and a disc with three loose blades spins under a guard.
import type { Vec } from "../../sim/engine";
import { bladeMotor, estop, flangeHub, LOCK, M3, metal, part, WASHER } from "../shelf";
import { box, cut, disc, join, plate, rod, slot, tube } from "../solid";
import { kind, type Kit } from "./kit";
import { rows } from "./parts";
import { clear, scatter } from "./roam";
import { feeler } from "./safe";

/** From the underside of the disc up to the motor's face: the disc, the hub, and 1 mm to spare under the motor. */
const UP = 20.5, /** The motor above its face, with its plugs on. */ TALL = 81;
/** Where the disc hangs, measured from the bottom of the body. */
const hang = (k: Kit, cut: unknown, low = k.low) => Math.min(-10, low + Number(cut));
const round = (n: number, r: number, from = 0): [number, number][] => Array.from({ length: n }, (_, i) => [r * Math.cos(((from + (i * 360) / n) * Math.PI) / 180), r * Math.sin(((from + (i * 360) / n) * Math.PI) / 180)]);
kind("mower", {
  name: "Grass blade", says: "spinning blade under a guard", group: "tool", likes: "bottom", slots: [{ id: "cut", name: "Cut height", unit: "mm", says: "how tall it leaves the grass", min: 20, max: 60, step: 5, usual: 35 }], least: (_, k) => [Math.min(556, Math.max(330, Number(k.sets[k.homeId].wide)) + 160), 330, 90], takes: (v, k) => ({ bottom: hang(k, v.cut, k.lowBefore ?? 0) + UP + TALL }),
  need: () => ({ watts: 32, peak: 90, volts: 22.2, brain: 2, wires: [{ as: "motor", name: "blade motor", part: "775 motor, 24 V, 3,000 rpm", volts: 24, amps: 5.6 }, { as: "pin", name: "lift switch" }, { as: "pin", name: "stop button" }, { as: "i2c", name: "tilt sensor", part: "MPU-6050" }] }),
  build(k, _, v) {
    const [L, B, H] = k.gear.size as Vec, t = k.thick, z = hang(k, v.cut), /* the skirt goes out as far as the body, and the blade tips stay 60 mm inside it: longer than toes */ guard = Math.min(190, B / 2 - 8, /* ahead of the lift arm */ L / 2 - 88), r = guard - 70, tall = Math.abs(z) + 5.9, face = z + UP, sunk = face - 5 < t - 0.01, way = sunk ? 26.5 : 20, lo = Math.min(t, face - 5), hi = Math.max(face, t + 4), screws = round(6, guard - 15, 30), feet = round(4, 31.6, 45), four = round(4, 8, 45), three = round(3, r - 30);
    k.m.made(0, "blade-guard", "Blade guard", cut(rod(guard, tall), rod(guard - 5, tall, "z", [0, 0, -3]), rod(way, tall * 2), ...[...screws, ...feet].map(([p, q]) => rod(1.7, tall * 2, "z", [p, q, 0]))), "asa", { at: [0, 0, -0.1 - tall / 2], color: "#ff501d", fill: 0.4 }).mounts = [{ m: 3, flange: 3, least: 3, holes: screws.map(([p, q]) => ({ at: [p, q, tall / 2], into: [0, 0, 1] })) }];
    k.bore(k.bodyId, rod(way, 24, "z", [0, 0, 0]));
    // The cup: the motor's face sits on its floor, which hangs through the body or stands on it, whichever puts the blade at the right height.
    k.m.made(0, "blade-cup", "Blade motor cup", cut(join(rod(26, 5, "z", [0, 0, face - 2.5]), tube(26, 22.8, hi - lo, "z", [0, 0, (hi + lo) / 2]), tube(37, 22.8, 4, "z", [0, 0, t + 2.05])), rod(9.1, 30, "z", [0, 0, face]), ...[1, -1].map((q) => rod(2.25, 30, "z", [q * 14.5, 0, face])), ...feet.map(([p, q]) => rod(1.7, 30, "z", [p, q, t]))), "asa", { color: "#23221f", fill: 0.7 }).mounts = [{ m: 3, flange: 4, least: 3, holes: feet.map(([p, q]) => ({ at: [p, q, t + 0.05], into: [0, 0, -1] })) }];
    k.m.buy(0, bladeMotor(), [0, 0, face], [180, 0, 0]);
    const l = k.m.link("blade", { on: 0, joint: "hinge", at: [0, 0, z], damping: 1e-5 });
    k.m.made(l, "blade-disc", "Blade disc", plate(disc(r - 22, 48), 3, [disc(3, 24), ...four.map(([p, q]) => disc(1.6, 16, p, q)), ...three.map(([p, q]) => disc(1.6, 16, p, q))]), "al", { fix: "four M3 × 10 mm screws and lock nuts, to the hub" }); k.m.buy(l, flangeHub(), [0, 0, 3]);
    for (const [p, q] of four) { k.m.buy(l, M3(10), [p, q, 5]); k.m.buy(l, LOCK(), [p, q, -2]); }
    for (const [i, [p, q]] of three.entries()) { k.m.buy(l, { ...part("mower-blade", "Pivoting mower blade", 0.004, 0.8, [metal(cut(plate(slot([0, 0], [26, 0], 7), 0.8), rod(1.75, 4)))]), fix: "its own screw and lock nut, loose enough to swing" }, [p, q, -1.2], [0, 0, i * 120]); k.m.buy(l, WASHER(), [p, q, -1.5]); k.m.buy(l, M3(10), [p, q, -1.8], [180, 0, 0]); k.m.buy(l, LOCK(), [p, q, 5]); }
    k.m.drive("blade", l, { mode: "speed", kd: 0.01, max: 0.43, top: 320 }); k.log("Blade motor", "775, 24 V, 3,000 rpm", `The tips do ${Math.round((r * 320) / 1000)} m/s. Many 775s turn two or three times as fast, which would throw stones and break blades, so check its speed at 24 V before you buy`);
    k.step("Fit the blade motor", "Screw the motor into its cup by its face. Try the screws by hand first: some 775 motors want a fine M4 thread, 0.5 mm. Hold the guard under the floor, stand the cup in the hole and screw down through all three. Then screw the guard up round its edge.", ["blade-cup", "rs775", "blade-guard"], 58);
    k.step("Fit the blades last of all", "Take the battery out and put gloves on. Bolt the steel hub to the disc. Hang each blade from its own screw: tighten the lock nut, then back it off a quarter turn so the blade swings freely. Slide the hub up the motor's shaft until it nearly touches the motor, and tighten both of its grub screws with threadlock. Spin it by hand and listen for rubbing.", ["blade-disc", "flange-hub-5", "mower-blade", "washer-m3", "nut-m3-lock", "screw-m3x10"], 94);
    feeler(k, -L / 2 + 76); k.m.note("warn", "Spinning blade", "The blade must stop within two seconds of being lifted, tipped or stopped. The stop button, the lift switch and both bumper switches sit one after another in the blade driver's own enable wire, so any one of them stops it whatever the program is doing. Keep children and pets indoors while it mows.");
    k.skill({ id: "mow", name: "Mow the lawn", says: "mow the grass in lines, staying off the beds" }); k.self.unshift({ do: "mow" }); const wide = ((r - 4) * 2) / 1000;
    k.act((sim) => { const grass = scatter(sim, 5200, 12.6, 9.8, { color: "#6f9a48", size: 0.06, tall: true, z: 0 }), n0 = grass.on.length; let got = 0, lifted = false; return { tick() { lifted = Math.abs(sim.pitch) > 0.5 || Math.abs(sim.roll) > 0.5; sim.drive("blade", lifted ? 0 : 260); if (!lifted) got += clear(sim, grass, 0, wide, wide / 2); }, hud: () => [["Lawn cut", `${Math.round((got / n0) * 100)}%`], ["Blade", lifted ? "stopped" : "spinning"]], skills: { *mow() { yield* rows(sim, 6.1, 4.6, wide * 0.86, "Mowing"); } } }; });
  },
});
/** Goes on the lid of anything with a blade. Its contacts hang down inside it, so it stands on a short turret and takes no room from the electronics. */
kind("kill", {
  name: "Stop button", says: "a big red button that stops the blade", group: "power", likes: "top", slots: [], foot: () => [70, 70, 0], takes: (_, k) => ({ top: k.wooden ? 4 : 6 }),
  build(k, s) {
    const tall = 40, ring = round(4, 29.9, 45); k.made(s, "stop-box", "Stop button's turret", cut(join(tube(26.5, 23.5, tall, "z", [0, 0, tall / 2 + 0.05]), rod(26.5, 3, "z", [0, 0, tall - 1.45]), tube(34, 23.5, 3, "z", [0, 0, 1.55])), box(29, 29, 20, [0, 0, tall], 0)), "asa", { color: "#ffcb2e", fill: 0.5, note: "Print it upside down" }).mounts = [{ m: 3, flange: 3, least: 3, holes: ring.map(([p, q]) => ({ at: [p, q, 0.05], into: [0, 0, -1] })) }];
    k.buy(s, estop(), [0, 0, tall + 0.05]); k.hole(s, rod(6, 40)); if (!k.wooden) k.rest(s, ring.map((at) => ({ at, size: 4.6 })), Math.min(6, k.hang));
    k.step("Fit the stop button", "Screw the button into its turret and lead its two wires down through the lid before you screw the turret on. They go in the blade driver's own enable wire, so pressing it stops the blade whatever the program is doing.", ["stop-box", "estop"], 58);
  },
});
