// How somebody stands, sits, turns round, looks and waves. It's all worked out as they go: feet stay where they were put until a step is taken, and hands are sent to a place and the arm follows. Metres, z up, facing +x.
import * as THREE from "three";

/** `flies`: has a controller in both hands. `waves`: wants to be found. `watches`: looks on. `sits`: on a seat. */
export type Doing = "flies" | "waves" | "watches" | "sits";
type V3 = THREE.Vector3;
type Q = THREE.Quaternion;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const UP = v3(0, 0, 1);

/** The turn that takes one pair of directions to another. The first of each pair is matched exactly, the second as nearly as it can be. */
const frame = (along: V3, side: V3) => {
  const x = along.clone().normalize();
  let z = x.clone().cross(side);
  if (z.lengthSq() < 1e-8) z = x.clone().cross(Math.abs(x.z) < 0.9 ? UP : v3(1));
  z.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
};
const between = (a: V3, a2: V3, b: V3, b2: V3): Q => frame(b, b2).multiply(frame(a, a2).invert());
/** As far as a wrist bends before it looks wrong, and as far as a forearm rolls. A real wrist goes about twice as far, but nobody holds anything like that. */
const BEND = 0.6,
  ROLL = 1.5;
const FINGERS = ["index", "middle", "ring", "pinky"];

/** A foot stays put until it's lifted. */
type Foot = { x: number; y: number; way: number; from?: { x: number; y: number; way: number }; t: number };
type Hand = { at: V3 /** Which way the fingers point, and which way the palm faces. */; fingers: V3; palm: V3; elbow: V3; curl: number };

export class Pose {
  /** Which way they're facing now, against where they were put. */ way = 0;
  /** How far they've walked from there. */ readonly gone = { x: 0, y: 0 };
  /** How fast they're going, m/s. */ private pace = { x: 0, y: 0 };
  /** 1 for somebody 1.75 m tall. */ readonly size: number;
  /** Middle of the controller, for whoever has one. */ readonly held = v3(0.3, 0, 1.1);
  private off = new Map<string, V3>();
  private up = new Map<string, string>();
  private at = new Map<string, V3>();
  private turn = new Map<string, Q>();
  private rest = new Map<string, V3>();
  private feet: Foot[];
  private hands: Hand[] = [];
  private gaze = { way: 0, up: 0 };
  private turning = false;
  constructor(
    private bones: Map<string, THREE.Object3D>,
    private doing: Doing,
    /** So that no two do the same thing at the same time. */ private beat = 0,
    /** Height of the seat, m. */ private seat = 0.45,
  ) {
    for (const [n, b] of bones) {
      this.off.set(n, b.position.clone());
      const p = b.parent && bones.get(b.parent.name) === b.parent ? b.parent.name : "";
      this.up.set(n, p);
      this.rest.set(n, b.position.clone().add(p ? this.rest.get(p)! : v3()));
    }
    this.size = this.rest.get("head")!.z / 1.53;
    const wide = 0.1 * this.size;
    this.feet = [1, -1].map((s) => ({ x: 0, y: s * wide, way: s * 0.16, t: 1 }));
  }
  private put(name: string, world: Q, at?: V3) {
    const p = this.up.get(name)!;
    const pq = p ? this.turn.get(p)! : new THREE.Quaternion();
    const bone = this.bones.get(name)!;
    const to =
      at ??
      this.off
        .get(name)!
        .clone()
        .applyQuaternion(pq)
        .add(p ? this.at.get(p)! : v3());
    if (at)
      bone.position.copy(
        at
          .clone()
          .sub(p ? this.at.get(p)! : v3())
          .applyQuaternion(pq.clone().invert()),
      );
    bone.quaternion.copy(pq.clone().invert().multiply(world));
    this.at.set(name, to);
    this.turn.set(name, world);
  }
  /** Bends two bones so the end of the second gets to `to`, with the joint between them out towards `out`. */
  private reach(a: string, b: string, end: string, to: V3, out: V3, bent: V3) {
    const p = this.up.get(a)!,
      from = this.off.get(a)!.clone().applyQuaternion(this.turn.get(p)!).add(this.at.get(p)!),
      oa = this.off.get(b)!,
      ob = this.off.get(end)!;
    const la = oa.length(),
      lb = ob.length(),
      d = to.clone().sub(from),
      far = clamp(d.length(), Math.abs(la - lb) + 0.02, (la + lb) * 0.997);
    d.normalize();
    const side = out.clone().addScaledVector(d, -out.dot(d)).normalize(),
      c = clamp((la * la + far * far - lb * lb) / (2 * la * far), -1, 1);
    const da = d
        .clone()
        .multiplyScalar(c)
        .addScaledVector(side, Math.sqrt(1 - c * c)),
      db = d.clone().multiplyScalar(far).addScaledVector(da, -la);
    this.put(a, between(oa, bent, da, side));
    this.put(b, between(ob, bent, db, side));
  }
  /** `look` is what they're watching, from where they were put. `walk` is where they've been sent, which way they face and how fast they're going, for somebody who's being walked about. */
  step(t: number, dt: number, look?: V3, walk?: { x: number; y: number; way: number; vx: number; vy: number }) {
    const s = this.size,
      sits = this.doing === "sits",
      life = t + this.beat * 7.3;
    if (walk) {
      Object.assign(this.gone, { x: walk.x, y: walk.y });
      this.pace = { x: walk.vx, y: walk.vy };
      this.way = walk.way;
    } else this.pace = { x: 0, y: 0 };
    const { gone, pace } = this,
      quick = Math.hypot(pace.x, pace.y);
    const to = look?.clone().sub(v3(gone.x, gone.y)),
      flat = to ? Math.hypot(to.x, to.y) : 0;
    // ---- turning to face it, a step at a time ----
    if (!walk && !sits && to && flat > 1) {
      const want = Math.atan2(to.y, to.x),
        gap = near(want - this.way);
      if (Math.abs(gap) > 0.5) this.turning = true;
      if (this.turning) this.way = near(this.way + clamp(gap, -2.2 * dt, 2.2 * dt));
      if (Math.abs(gap) < 0.04) this.turning = false;
    }
    const cw = Math.cos(this.way),
      sw = Math.sin(this.way),
      wide = 0.1 * s;
    // Walking, a foot is put down ahead of the body by half the ground it covers while the other one swings.
    const swing = quick > 0.2 ? clamp(0.42 - 0.045 * quick, 0.24, 0.42) : 0.34,
      lead = quick > 0.2 ? swing * 0.5 : 0;
    const goal = (i: number) => {
      const q = i ? -wide : wide;
      return { x: gone.x - sw * q + pace.x * lead, y: gone.y + cw * q + pace.y * lead, way: this.way + (i ? -0.16 : 0.16) * (quick > 0.2 ? 0.4 : 1) };
    };
    for (const f of this.feet) if (f.t < 1) f.t = Math.min(1, f.t + dt / swing);
    if (this.feet.every((f) => f.t >= 1)) {
      const off = this.feet.map((f, i) => Math.abs(near(goal(i).way - f.way)) + Math.hypot(goal(i).x - f.x, goal(i).y - f.y) * 3),
        i = off[0] >= off[1] ? 0 : 1;
      if (off[i] > (this.turning ? 0.5 : 0.12) || (quick > 0.2 && off[i] > 0.02)) {
        const f = this.feet[i];
        f.from = { x: f.x, y: f.y, way: f.way };
        f.t = 0;
      }
    }
    // ---- where the head points ----
    const eye = 1.62 * s,
      turn = to ? clamp(near(Math.atan2(to.y, to.x) - this.way), -1.15, 1.15) : 0.25 * Math.sin(life * 0.23),
      tilt = to ? clamp(Math.atan2(to.z - (sits ? this.seat + 0.75 : eye), Math.max(0.3, flat)), -0.6, 0.95) : 0;
    const k = dt ? 1 - Math.exp(-dt * 6) : 1;
    this.gaze.way += (turn - this.gaze.way) * k;
    this.gaze.up += (tilt - this.gaze.up) * k;
    // ---- hips and back ----
    // Weight goes from one foot to the other every few seconds, and the hips go with it.
    const lean = sits || quick > 0.2 ? 0 : Math.tanh(3 * Math.sin(life * 0.41)) * 0.026 * s,
      breath = Math.sin(life * 1.45),
      q = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "ZYX"));
    const root = this.off.get("Root")!;
    this.put("Root", q(0, 0, 0), root);
    const hips = this.rest.get("pelvis")!,
      bx = -0.012 * s,
      high = sits ? this.seat + 0.1 * s : hips.z - 0.012 * s - Math.abs(lean) * 0.15 - Math.min(0.06, quick * 0.022) * s;
    this.put("pelvis", q(lean * 1.2, sits ? -0.12 : 0.02 + quick * 0.025, 0), v3(sits ? -0.02 : bx, lean, high));
    const gaze = this.gaze,
      y = gaze.way;
    this.put("spine_01", q(lean * 0.4, sits ? 0 : 0.02, y * 0.05));
    this.put("spine_02", q(-lean * 0.6, -0.01 + 0.006 * breath - gaze.up * 0.05, y * 0.1));
    this.put("spine_03", q(-lean * 0.9, 0.03 - 0.012 * breath - gaze.up * 0.1, y * 0.18));
    const nod = 0.03 * Math.sin(life * 0.31);
    this.put("neck_01", q(0, 0.12 - gaze.up * 0.45, y * 0.5));
    this.put("head", q(0.03 * Math.sin(life * 0.19), nod - gaze.up * 0.95, y));
    for (const [n, i] of [
      ["l", 1],
      ["r", -1],
    ] as const)
      this.put(
        `clavicle_${n}`,
        this.turn
          .get("spine_03")!
          .clone()
          .multiply(q(i * (0.012 * breath + (this.doing === "waves" ? 0.32 : 0)), 0, 0)),
      );
    // ---- legs ----
    (["l", "r"] as const).forEach((n, i) => {
      const f = this.feet[i],
        g = goal(i),
        e = f.t * f.t * (3 - 2 * f.t),
        ankle = this.rest.get(`foot_${n}`)!.z;
      if (f.from) {
        f.x = f.from.x + (g.x - f.from.x) * e;
        f.y = f.from.y + (g.y - f.from.y) * e;
        f.way = near(f.from.way + near(g.way - f.from.way) * e);
        if (f.t >= 1) f.from = undefined;
      }
      const lift = f.t < 1 ? Math.sin(Math.PI * f.t) * (0.07 + 0.03 * Math.min(3, quick)) * s : 0,
        own = near(f.way - this.way);
      // The feet are kept in the place they were put, and the body in its own way round.
      const fx = f.x - gone.x,
        fy = f.y - gone.y,
        x = fx * cw + fy * sw,
        yy = -fx * sw + fy * cw,
        side = i ? -1 : 1,
        sole = sits ? v3(0.43 * s, side * 0.13, ankle) : v3(x - 0.03 * s, yy, ankle + lift);
      this.reach(`thigh_${n}`, `calf_${n}`, `foot_${n}`, sole, v3(1, side * (sits ? 0.1 : 0.12), sits ? 0.6 : 0), v3(1));
      this.put(`foot_${n}`, q(0, lift * 3, sits ? side * 0.12 : own));
      this.put(`ball_${n}`, q(0, 0, sits ? side * 0.12 : own));
    });
    // ---- arms ----
    this.held.set(0.3 * s, 0, this.at.get("spine_03")!.z - 0.1 * s + 0.003 * breath);
    (["l", "r"] as const).forEach((n, i) => {
      const side = i ? -1 : 1,
        want = this.wants(side, life, flat),
        h = (this.hands[i] ??= want),
        j = dt ? 1 - Math.exp(-dt * 7) : 1;
      h.at.lerp(want.at, this.doing === "waves" ? Math.min(1, j * 2.2) : j);
      h.fingers.lerp(want.fingers, j);
      h.palm.lerp(want.palm, j);
      h.elbow.lerp(want.elbow, j);
      h.curl += (want.curl - h.curl) * j;
      this.reach(`upperarm_${n}`, `lowerarm_${n}`, `hand_${n}`, h.at, h.elbow, v3(-1));
      const point = this.off.get(`middle_01_${n}`)!,
        across = this.off
          .get(`pinky_01_${n}`)!
          .clone()
          .sub(this.off.get(`index_01_${n}`)!),
        palm = point.clone().cross(across);
      if (palm.z > 0) palm.negate();
      this.wrist(n, between(point, palm, h.fingers, h.palm));
      const curl = palm.clone().normalize().cross(point.clone().normalize()).negate(),
        own = this.turn.get(`hand_${n}`)!;
      FINGERS.forEach((g, m) => {
        let sum = 0;
        for (const p of ["01", "02", "03"]) {
          sum += h.curl * (0.85 + 0.12 * m) * (p === "01" ? 0.7 : 1);
          this.put(`${g}_${p}_${n}`, own.clone().multiply(new THREE.Quaternion().setFromAxisAngle(curl, sum)));
        }
      });
      const thumb = point.clone().normalize();
      let sum = 0;
      for (const p of ["01", "02", "03"]) {
        sum += h.curl * 0.22 * side;
        this.put(`thumb_${p}_${n}`, own.clone().multiply(new THREE.Quaternion().setFromAxisAngle(thumb, sum)));
      }
    });
  }
  /** Turns a hand the way it wants to go, as far as a wrist does. Most of the roll comes from the forearm, whose two bones cross over each other, and only a little is left for the hand. */
  private wrist(n: string, want: Q) {
    const arm = this.turn.get(`lowerarm_${n}`)!,
      long = this.off.get(`hand_${n}`)!.clone().normalize(),
      rel = arm.clone().invert().multiply(want);
    if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
    const roll = 2 * Math.atan2(long.x * rel.x + long.y * rel.y + long.z * rel.z, rel.w),
      spun = (a: number) => new THREE.Quaternion().setFromAxisAngle(long, a),
      bend = rel.clone().multiply(spun(-roll)),
      far = 2 * Math.acos(clamp(Math.abs(bend.w), 0, 1)),
      held = clamp(near(roll), -ROLL, ROLL);
    if (far > BEND) bend.copy(new THREE.Quaternion().slerp(bend, BEND / far));
    const up = this.turn.get(`upperarm_${n}`)!,
      along = this.off.get(`lowerarm_${n}`)!.clone().normalize();
    // The shoulder takes a share of it too.
    this.put(`upperarm_${n}`, up.clone().multiply(new THREE.Quaternion().setFromAxisAngle(along, held * 0.2)));
    this.put(`lowerarm_${n}`, arm.clone().multiply(spun(held * 0.75)));
    this.put(`hand_${n}`, arm.clone().multiply(bend).multiply(spun(held)));
    this.bent[n as "l"] = Math.min(far, BEND);
  }
  /** How far each wrist is bent, radians. */ readonly bent = { l: 0, r: 0 };
  /** What a hand would like to be doing. */
  private wants(side: 1 | -1, t: number, far: number): Hand {
    const s = this.size,
      n = side > 0 ? "l" : "r",
      sh = this.off
        .get(`upperarm_${n}`)!
        .clone()
        .applyQuaternion(this.turn.get(`clavicle_${n}`)!)
        .add(this.at.get(`clavicle_${n}`)!),
      long = this.off.get(`lowerarm_${n}`)!.length() + this.off.get(`hand_${n}`)!.length();
    const loose: Hand = { at: sh.clone().add(v3(0.05 * s, side * 0.075 * s, -long * 0.975)), fingers: v3(0.12, side * 0.02, -1), palm: v3(0.15, -side, 0), elbow: v3(-1, side * 0.35, 0), curl: 0.3 };
    if (this.doing === "flies") {
      // The hands come in from the sides with the wrists straight, so the fingers carry on the way the forearm was going and close round the grips.
      const at = this.held.clone().add(v3(-0.088 * s, side * 0.118 * s, -0.036 * s)),
        elbow = sh.clone().add(v3(-0.05 * s, side * 0.07 * s, -this.off.get(`lowerarm_${n}`)!.length() * 0.96)),
        along = at.clone().sub(elbow).normalize();
      return { at, fingers: along.add(v3(0.12, -side * 0.1, 0.08)).normalize(), palm: v3(0.05, -side * 0.85, 0.5), elbow: v3(-0.35, side * 0.4, -1), curl: 0.6 };
    }
    if (this.doing === "sits") return { at: v3(0.27 * s, side * 0.13 * s, this.seat + 0.19 * s), fingers: v3(1, -side * 0.15, -0.18), palm: v3(0, 0, -1), elbow: v3(-0.5, side * 0.8, -0.2), curl: 0.12 };
    if (this.doing === "waves") {
      // A while of waving, then a rest. Once it's nearly here there's no need.
      if (far < 7 || t % 13 > 9) return loose;
      const w = Math.sin(t * 5.2);
      return { at: v3(0.14 * s, side * (0.45 + 0.13 * w) * s, sh.z + long * (0.6 - 0.05 * w)), fingers: v3(0.05, side * (0.12 + 0.5 * w), 1), palm: v3(1, 0, 0), elbow: v3(-0.05, side, -0.75), curl: 0.06 };
    }
    // Looking on, with a hand up against the light every so often.
    if (side < 0 && far > 3 && (t * 0.045 + 0.2) % 1 < 0.42) {
      const h = this.at.get("head")!;
      return { at: h.clone().add(v3(0.135 * s, -0.125 * s, 0.075 * s)), fingers: v3(0.25, 0.95, 0.12), palm: v3(0.1, 0.1, -1), elbow: v3(0.25, -1, -0.45), curl: 0.08 };
    }
    return loose;
  }
  /** Where a bone is, against the middle of their feet, the way they face. */
  mine(bone: string): V3 {
    return this.at.get(bone)!;
  }
  /** Where a bone is, from where they were put. */
  where(bone: string): V3 {
    return this.at.get(bone)!.clone().applyAxisAngle(UP, this.way).add(v3(this.gone.x, this.gone.y));
  }
}
