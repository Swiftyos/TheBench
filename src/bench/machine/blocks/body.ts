// Arms, and what they do with them.
import { clamp, type Vec } from "../../sim/engine";
import { chute, eulerOf, foldRoom, paw, pocket, shortest, sizesOf, swept } from "../limbs";
import { creep, wait } from "../play";
import { SERVOS, type Servo } from "../shelf";
import { kind, type Kit } from "./kit";
import { dressOf } from "./dress";
import { stance } from "./move";
import { mindOf } from "./parts";
import { name } from "./roam";

/** Arms use the same servos as the legs, so one cable can run them all. A stronger battery means the 12 V version. */
const armServo = (k: Kit): Servo => { const legs = k.of("legs")[0], own = legs && stance(k.sets[legs.id], k).v, small = own ? own.id === "xl330" : k.kg <= 1; return small ? SERVOS.xl330 : k.volts > 9 || own?.id === "sts3215x" ? SERVOS.sts3215x : SERVOS.sts3215; };
kind("arms", {
  name: "Arms", says: "two arms with hands", group: "limb", slots: [{ id: "long", name: "Arm length", unit: "mm", says: "shoulder to hand", min: 90, max: 400, step: 1, usual: 170 }], takes: (v, k) => { const sv = armServo(k), s = sizesOf(sv), own = dressOf(k)?.arms; if (own) return own.takes?.(v, k, sv) ?? {}; return { top: Number(k.sets[k.o.blocks[0].id].tall) * 0.18 + s.T + 4 }; }, need: (_, k) => { const sv = armServo(k); return { watts: 1, peak: 12, volts: sv.volts, brain: 2, wires: Array.from({ length: 6 }, (_, i) => ({ as: "bus" as const, name: `arm servo ${i + 1}`, part: sv.name, volts: sv.volts, amps: sv.amps })) }; },
  build(k, _, v) {
    const sv = armServo(k), f = sizesOf(sv), [, W, H] = k.gear.size as Vec, thigh = Math.max(Math.round(Number(v.long) * 0.5), shortest(sv)), shank = Math.max(Math.round(Number(v.long) * 0.46), Math.ceil(foldRoom(sv, 2.1) + f.floor + 26)), z = H * 0.82, leans: [number, number] = [0.12, 0.7], own = dressOf(k)?.arms; if (own) own.build(k, v, sv); else k.gear.cap = z - f.T - 12; // the body splits under the shoulders, so each one is printed whole
    if (!own) for (const side of [1, -1] as const) { const at: Vec = [0, side * (W / 2 - f.near - 1), z], [cup, room] = pocket(sv, at, [1, 0, 0], [0, -side, 0], { up: 60 }), lie = eulerOf([0, 1, 0, 0, 0, -side, -side, 0, 0]); k.pad(k.bodyId, cup); k.nook(k.bodyId, room, chute(sv, at, [1, 0, 0], [0, -side, 0], 60)); k.nook(k.bodyId, ...swept(sv, at, lie, (side > 0 ? [-0.12, 0.3, 0.7] : [0.12, -0.3, -0.7]), k.wall, -side as 1 | -1), cup);
      paw(k.m, 0, { v: sv, tag: side > 0 ? "-al" : "-ar", at, thigh, shank, bend: 0.35, lift: 0.1, lean: "x", side, leans, color: k.o.color, knee: -1, hand: k.o.accent }); }
    k.skill({ id: "wave", name: "Wave", says: "wave hello" }); k.act((s) => { let up = 0, hello = 0; return { tick(dt) { hello = creep(hello, up, dt * 2); const g = s.w.n.walkers ? s.w.gait(0) : null, swing = g?.moving ? 0.35 * Math.sin((g.steps % 2 ? 1 : -1) * Math.PI * (g.through - 0.5)) : 0; for (const [tag, q] of [["-al", 1], ["-ar", -1]] as const) { const w = q < 0 ? hello : 0; s.drive("hip-lean" + tag, q * (Number(k.gear.rest ?? 0.08) + w * 0.5)); s.drive("hip-swing" + tag, 0.1 - q * swing - w * 2.1); s.drive("knee" + tag, -0.35 - w * (0.7 + 0.35 * Math.sin(s.w.t * 9))); } }, skills: { *wave() { up = 1; mindOf(s).mood = "happy"; yield* wait(s, 2.6, "Waving"); up = 0; mindOf(s).mood = "calm"; yield* wait(s, 0.8); } } }; }); k.self.unshift({ do: "wave" });
  },
});
/** Picks loose things up with its beak or jaws and carries them somewhere. */
export function carrier(k: Kit) {
  k.skill({ id: "fetch", name: "Fetch", says: "pick something up and bring it back", needs: "thing" }); k.act((s) => ({ skills: { *fetch(a) { const th = a.thing ?? "ball", back = [...s.at] as Vec, find = s.brain.skills!.find; yield* find({ thing: th }); s.want.extra.duck = 0.7; yield* wait(s, 1, `Reaching for ${name(s, th)}`); const got = s.grab("beak", th); s.want.extra.duck = 0; yield* wait(s, 0.8, got ? "Got it" : "Missed it"); yield* s.brain.skills!.goto({ at: back }); s.drop("beak"); yield* wait(s, 0.8, got ? "Brought it back" : "Came back without it"); } } }));
}
