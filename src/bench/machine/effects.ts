// What a flying machine does to the air and the light round it: dust blown out from under it, spray and seed falling, a parachute opening, a line let out, and lamps that light the ground. The simulator says what's happening. This only draws it. Metres, z up.
import * as THREE from "three";
import { AIR, GRAIN, LAMPS } from "../look/air";
import type { Quality } from "../look/quality";
import { GLOWING, type Shared, underLight } from "../look/skin";
import type { Vec } from "../sim/engine";
import type { Ground } from "./place";
import type { Sim } from "./play";

/** How dusty each kind of ground is, and its colour. Hard floors have next to nothing to blow about. */
const DUST: Record<Ground, [number, string]> = { earth: [1, "#8f7657"], sand: [1, "#cdb58a"], grass: [0.3, "#a59d6c"], concrete: [0.22, "#a9a59c"], tarmac: [0.18, "#8d8b86"], tiles: [0.08, "#aaa59a"], boards: [0, "#fff"], bench: [0, "#fff"], carpet: [0, "#fff"] };
const G = 9.81;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

/** Soft little blobs, each drawn as a square that faces the eye. The oldest makes way for the newest. */
class Puffs {
  readonly mesh: THREE.Mesh;
  private at: Float32Array;
  private look: Float32Array;
  private go: Float32Array;
  private life: Float32Array;
  private next = 0;
  private live = 0;
  constructor(
    all: Shared,
    private most: number,
    private how: { color: string /** Pull of the ground, m/s², and how fast the air slows it, a second. */; fall: number; drag: number /** How much it spreads as it ages. */; grow: number; thick: number /** Drops are drawn out along the way they're going. */; long?: number },
  ) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new Float32Array(most * 4);
    this.look = new Float32Array(most * 4);
    this.go = new Float32Array(most * 3);
    // How old each one is, how long it lasts, and how big it began.
    this.life = new Float32Array(most * 3);
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aGo", new THREE.InstancedBufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...(all as unknown as Record<string, THREE.IUniform>), uHue: { value: new THREE.Color(how.color) }, uLong: { value: how.long ?? 0 } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `attribute vec4 aAt, aGo; uniform float uLong; varying vec2 vQ; varying vec3 vAt; varying float vA; void main() {
        vec4 p = viewMatrix * vec4(aAt.xyz, 1.); vec3 v = mat3(viewMatrix) * aGo.xyz * uLong; float l = length(v.xy); vec2 y = l > 1e-4 ? v.xy / l : vec2(0., 1.), x = vec2(y.y, -y.x);
        p.xy += x * position.x * aAt.w + y * position.y * (aAt.w + l); vQ = position.xy; vAt = aAt.xyz; vA = aGo.w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: /* glsl */ `${GRAIN}\n${AIR}\n${GLOWING}\nuniform vec3 uKey, uHue; varying vec2 vQ; varying vec3 vAt; varying float vA; void main() {
        float r = dot(vQ, vQ); if (r > 1. || vA <= 0.) discard; float a = vA * (1. - r) * (1. - r); vec3 d = normalize(cameraPosition - vAt); float through = pow(max(dot(-d, uSunTo), 0.), 6.);
        vec3 e = uKey * (.28 + 1.3 * through) + softly(vec3(0., 0., 1.)) + lamplit(vAt, vec3(0., 0., 1.)) * 3.; gl_FragColor = vec4(hazed(uHue * e * .3183, vAt), a); }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 7 });
    this.mesh.userData.unseen = true;
  }
  add(p: Vec, v: Vec, size: number, lasts: number) {
    const i = this.next;
    this.next = (i + 1) % this.most;
    this.live = Math.max(this.live, i + 1);
    this.at.set([...p, size], i * 4);
    this.go.set(v, i * 3);
    this.life.set([0, lasts, size], i * 3);
  }
  step(dt: number, wind: Vec, floor: (x: number, y: number) => number) {
    const { at, go, life, look, how } = this,
      slow = Math.exp(-how.drag * dt);
    let any = false;
    for (let i = 0; i < this.live; i++) {
      const l = i * 3,
        p = i * 4;
      if (life[l + 1] <= 0) continue;
      const age = (life[l] += dt) / life[l + 1];
      if (age >= 1) {
        life[l + 1] = look[p + 3] = 0;
        continue;
      }
      any = true;
      go[l + 2] -= how.fall * dt;
      for (let k = 0; k < 3; k++) {
        go[l + k] = wind[k] + (go[l + k] - wind[k]) * slow;
        at[p + k] += go[l + k] * dt;
      }
      const low = floor(at[p], at[p + 1]) + 0.01;
      if (at[p + 2] < low) {
        at[p + 2] = low;
        go[l + 2] = Math.abs(go[l + 2]) * 0.1;
        // A drop that lands is gone. Dust carries on along the ground.
        if (how.long) life[l] = Math.max(life[l], life[l + 1] * 0.9);
      }
      at[p + 3] = life[l + 2] * (1 + how.grow * age);
      look.set([go[l], go[l + 1], go[l + 2], how.thick * Math.min(1, age * 9) * (1 - age) ** 1.4], p);
    }
    this.mesh.visible = any;
    if (!any) return;
    const g = this.mesh.geometry as THREE.InstancedBufferGeometry;
    g.instanceCount = this.live;
    g.attributes.aAt.needsUpdate = g.attributes.aGo.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}

type Bulb = { link: number; at: Vec; hue: THREE.Color /** The name it's switched by. Without one it's a strip that's on whenever the power is. */; name?: string; mats: THREE.MeshPhysicalMaterial[] };
/** Everything here belongs to one test, and goes when it does. */
export class Effects {
  private dust?: Puffs;
  private spray?: Puffs;
  private canopy?: { group: THREE.Group; cloth: THREE.Mesh; cords: THREE.LineSegments };
  private cord?: THREE.Mesh;
  private bulbs: Bulb[] = [];
  private own: { dispose(): void }[] = [];
  private t = -1;
  private due = 0;
  private wetted = 0;
  constructor(
    private to: THREE.Group,
    private all: Shared,
    private s: Sim,
    parts: Map<string, { mats: THREE.MeshPhysicalMaterial[] }>,
    private q: Quality,
  ) {
    s.b.m.items.forEach((it) => {
      it.bits.forEach((b, i) => {
        if (!b.lamp && !(b.shine === "glow" && it.type.startsWith("ledstrip"))) return;
        const m = parts.get(it.key)?.mats[i];
        this.bulbs.push({ link: it.link, at: it.at, hue: new THREE.Color(b.c), name: b.lamp, mats: m ? [m] : [] });
      });
    });
  }
  /** Once a frame. `shine` is how much a little lamp shows up under this sky. */
  update(shine: number, floor: (x: number, y: number) => number) {
    const { s } = this,
      t = s.now,
      dt = this.t < 0 ? 0 : Math.min(0.1, Math.max(0, t - this.t));
    this.t = t;
    this.lamps(this.q.lamps ? shine : 0);
    this.chute();
    this.line();
    if (dt <= 0) return;
    const air = s.place.wind ? s.w.airAt([s.at[0], s.at[1], Math.max(0.5, s.at[2])]) : ([0, 0, 0] as Vec);
    this.blow(dt, air, floor);
    this.wet(dt, air, floor);
  }
  /** Air from the propellers reaches the ground, turns outwards and takes loose dust with it. */
  private blow(dt: number, air: Vec, floor: (x: number, y: number) => number) {
    const { s } = this,
      wet = !!s.place.rain,
      [much, color] = wet ? ([0.7, "#dfe8ec"] as const) : DUST[s.place.ground],
      over = s.place.water !== undefined;
    if (!much || over || !s.b.m.rotors.length) return;
    s.b.m.rotors.forEach((r, i) => {
      const d = r.prop.d,
        p = s.point(r.link, r.at),
        low = floor(p[0], p[1]),
        up = p[2] - low,
        wash = Math.abs(s.w.rotor(i).wash) * 2,
        // The jet spreads and slows, and by about four widths down there's little left of it.
        hits = wash * Math.max(0, 1 - up / (d * 5 + 0.6));
      if (hits < 2.2) return;
      this.due += dt * this.q.bits * much * Math.min(34, (hits - 2) * 4) * Math.min(2, 0.5 + d * 2);
      while (this.due > 1) {
        this.due -= 1;
        this.dust ??= this.puffs(Math.round(900 * this.q.bits), { color, fall: wet ? 5 : 0.25, drag: 1.5, grow: wet ? 1.5 : 5, thick: wet ? 0.22 : 0.15 });
        const a = Math.random() * 6.2832,
          far = d * (0.45 + Math.random() * 0.7),
          go = hits * (0.5 + Math.random() * 0.6);
        this.dust.add([p[0] + Math.cos(a) * far, p[1] + Math.sin(a) * far, low + 0.02], [Math.cos(a) * go, Math.sin(a) * go, go * (0.05 + Math.random() * 0.16)], (wet ? 0.012 : 0.03) + d * 0.06 * Math.random(), wet ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 1.6);
      }
    });
    this.dust?.step(dt, air, floor);
  }
  private puffs(most: number, how: ConstructorParameters<typeof Puffs>[2]) {
    const p = new Puffs(this.all, Math.max(60, most), how);
    this.to.add(p.mesh);
    this.own.push(p);
    return p;
  }
  /** What comes out of the nozzles, or off the spinning disc. */
  private wet(dt: number, air: Vec, floor: (x: number, y: number) => number) {
    const { s } = this,
      x = s.shows.sprays;
    if (x) {
      const seed = x.kind === "seed",
        going = s.w.speed(0);
      this.spray ??= this.puffs(Math.round(2600 * this.q.bits), seed ? { color: "#c9a457", fall: G, drag: 0.35, grow: 0, thick: 1 } : { color: "#f4fbff", fall: 6, drag: 2.4, grow: 2.2, thick: 0.4, long: 0.02 });
      this.wetted += dt * 1300 * this.q.bits;
      while (this.wetted > 1) {
        this.wetted -= 1;
        const p = x.from[Math.floor(Math.random() * x.from.length)],
          a = Math.random() * 6.2832,
          out = seed ? 5 + Math.random() * 5 : Math.random() * 2.6;
        // Drawn from somewhere along the last frame's way, so a fast pass leaves a sheet and not a row of puffs.
        const back = Math.random() * dt;
        this.spray.add([p[0] - going[0] * back, p[1] - going[1] * back, p[2] - going[2] * back], [going[0] + Math.cos(a) * out, going[1] + Math.sin(a) * out, going[2] - (seed ? rnd(0.6) : 7 + Math.random() * 3)], seed ? 0.008 : 0.012 + Math.random() * 0.012, seed ? 1.6 : 1.1 + Math.random() * 0.8);
      }
    } else this.wetted = 0;
    this.spray?.step(dt, air, floor);
  }
  private lamps(shine: number) {
    const { uLampAt, uLampTo, uLampHue } = this.all,
      on = this.bulbs.filter((b) => {
        const lit = b.name ? this.s.lamps[b.name] : this.s.shows.dark ? "" : "on";
        // The strips only show as lit when they are. Lamps with a name are seen to elsewhere.
        if (!b.name)
          for (const m of b.mats) {
            m.emissiveIntensity = lit ? 1 + 5 * Math.min(1, shine * 8) : 0;
            if (!m.userData.lit) m.userData.lit = m.color.clone();
            m.color.copy(m.userData.lit as THREE.Color).multiplyScalar(lit ? 1 : 0.35);
          }
        if (lit && b.name && lit.startsWith("#")) b.hue.set(lit);
        return !!lit;
      }),
      every = Math.max(1, on.length / LAMPS);
    for (let i = 0; i < LAMPS; i++) {
      const b = shine > 0 ? on[Math.floor(i * every)] : undefined;
      uLampAt.value[i].w = b && i * every < on.length ? 1 : 0;
      if (!b) continue;
      const p = this.s.point(b.link, b.at),
        m = this.s.w.turn(b.link);
      uLampAt.value[i].set(p[0], p[1], p[2] - 0.03, uLampAt.value[i].w);
      // Under an arm, so it shines down and out and not up through the machine.
      uLampTo.value[i].set(-m[2], -m[5], -m[8], -0.25);
      uLampHue.value[i].set(b.hue.r, b.hue.g, b.hue.b).multiplyScalar(shine * every);
    }
  }
  /** The parachute: twelve panels that fill from the middle, and a cord to each seam. */
  private chute() {
    const x = this.s.shows.chute;
    if (!x) {
      if (this.canopy) this.canopy.group.visible = false;
      return;
    }
    if (!this.canopy) {
      const N = 12,
        rows = 10,
        cols = N * 6,
        at: number[] = [],
        c: number[] = [],
        ix: number[] = [],
        A = new THREE.Color("#ff6a2b"),
        B = new THREE.Color("#f4f1e8");
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const a = (i / cols) * 6.28319,
            k = 0.05 + (0.95 * j) / rows,
            // Each panel bulges out between its seams.
            bulge = 1 + 0.045 * k * Math.abs(Math.sin((a * N) / 2)),
            r = Math.sin(k * 1.45) / Math.sin(1.45);
          at.push(Math.cos(a) * r * bulge, Math.sin(a) * r * bulge, Math.cos(k * 1.45) * 0.72 * bulge);
          const h = Math.floor((i / cols) * N) % 2 ? A : B;
          c.push(h.r, h.g, h.b);
        }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) ix.push(j * (cols + 1) + i, (j + 1) * (cols + 1) + i, j * (cols + 1) + i + 1, j * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i, (j + 1) * (cols + 1) + i + 1);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      const cloth = new THREE.Mesh(g, underLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), this.all)),
        cords = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 6), 3)), new THREE.LineBasicMaterial({ color: "#d8d4c8" }));
      cloth.castShadow = cloth.receiveShadow = true;
      cloth.frustumCulled = cords.frustumCulled = false;
      const group = new THREE.Group();
      group.add(cloth, cords);
      this.to.add(group);
      this.canopy = { group, cloth, cords };
      this.own.push(g, cords.geometry);
    }
    const { group, cloth, cords } = this.canopy,
      up = new THREE.Vector3(...x.way).normalize(),
      knot = new THREE.Vector3(...x.knot),
      open = Math.max(0.06, x.open),
      wide = x.r * (0.12 + 0.88 * open) * (1 + 0.03 * Math.sin(this.t * 7)),
      // Twice as far up as it's wide, which is how long the lines on one like this are.
      rim = knot.clone().addScaledVector(up, x.r * 2.1 * Math.min(1, 0.35 + open));
    group.visible = true;
    cloth.position.copy(rim);
    cloth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);
    cloth.scale.set(wide, wide, x.r * (1.25 - 0.35 * open));
    const p = cords.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28319,
        q = new THREE.Vector3(Math.cos(a) * wide, Math.sin(a) * wide, 0).applyQuaternion(cloth.quaternion).add(rim);
      p.setXYZ(i * 2, knot.x, knot.y, knot.z);
      p.setXYZ(i * 2 + 1, q.x, q.y, q.z);
    }
    p.needsUpdate = true;
  }
  /** The winch's line, from the drum to what hangs on it. */
  private line() {
    const x = this.s.shows.line;
    if (!x) {
      if (this.cord) this.cord.visible = false;
      return;
    }
    if (!this.cord) {
      this.cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6).rotateX(Math.PI / 2), underLight(new THREE.MeshStandardMaterial({ color: "#e8e2cf", roughness: 0.9 }), this.all));
      this.cord.castShadow = true;
      this.cord.frustumCulled = false;
      this.to.add(this.cord);
      this.own.push(this.cord.geometry);
    }
    const a = new THREE.Vector3(...x[0]),
      d = new THREE.Vector3(...x[1]).sub(a),
      l = Math.max(1e-3, d.length());
    this.cord.visible = true;
    this.cord.position.copy(a).addScaledVector(d, 0.5);
    this.cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.divideScalar(l));
    this.cord.scale.set(1, 1, l);
  }
  dispose() {
    for (const x of this.own) x.dispose();
    for (const p of this.all.uLampAt.value) p.w = 0;
  }
}
