// Propellers, rotors and fans going round. The engine works out how fast each one turns but keeps it as a number, since nothing it sums up cares where a blade is at any moment. So the turning is done here, from that number.
// A drone's propeller goes round three times between one frame and the next, and blades drawn wherever they happened to be would only flicker. The faster they go the more they fade into the smear a camera sees, which covers as much of each ring round the middle as the blades do. How fast is judged against the simulator's own clock, so slowed right down the blades themselves come back.
import * as THREE from "three";
import { painted, underLight, type shared } from "../look/skin";
import type { Paint } from "../look/surface";
import type { Item, Rotor } from "./model";
import type { Sim } from "./play";

const RINGS = 40, ROUND = 96, UP = new THREE.Vector3(0, 0, 1), TURN = 2 * Math.PI;
/** A piece in two: what looks the same however far round it is, and the blades. `cover` is how much of each ring the blades fill, `high` how far along the axis they are there, and `reach` how far out they go, mm. */
type Halves = { core?: THREE.BufferGeometry; blades?: THREE.BufferGeometry; cover: number[]; high: number[]; reach: number; from: number };
const known = new WeakMap<THREE.BufferGeometry, Halves>();
/** `to` takes the piece's own places to the rotor's, where z is the axle. */
function halve(g: THREE.BufferGeometry, to: THREE.Matrix4): Halves {
  const was = known.get(g); if (was) return was; const p = g.attributes.position, n = g.index ? g.index.count : p.count, at = (i: number) => (g.index ? g.index.getX(i) : i), v = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(to)), out = v.map((q) => Math.hypot(q.x, q.y)), reach = out.reduce((a, b) => Math.max(a, b), 0.01), wide = reach / RINGS, area = new Array<number>(RINGS).fill(0), high = new Array<number>(RINGS).fill(0);
  // Seen from the front, each face that looks that way hides its own share of the rings it lies over.
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [v[at(i)], v[at(i + 1)], v[at(i + 2)]], s = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2; if (s <= 1e-9) continue; const k = Math.min(24, 1 + Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / wide)); for (let x = 0; x < k; x++) for (let y = 0; y < k - x; y++) for (const up of y < k - x - 1 ? [1 / 3, 2 / 3] : [1 / 3]) { const f = (x + up) / k, h = (y + up) / k, r = Math.min(RINGS - 1, Math.floor(Math.hypot(a.x + (b.x - a.x) * f + (c.x - a.x) * h, a.y + (b.y - a.y) * f + (c.y - a.y) * h) / wide)), q = s / (k * k); area[r] += q; high[r] += q * (a.z + (b.z - a.z) * f + (c.z - a.z) * h); } }
  const cover = area.map((x, r) => Math.min(1, x / (Math.PI * wide * wide * (2 * r + 1)))), mean = high.map((z, r) => (area[r] ? z / area[r] : 0)); let solid = 0; while (solid < RINGS && cover[solid] > 0.8) solid++;
  const near: number[] = [], far: number[] = []; for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; (Math.max(...t.map((j) => out[j])) <= solid * wide + 0.01 ? near : far).push(...t); }
  // Something round all the way out, like a motor's bell, has no blades to smear.
  const whole = solid >= RINGS - 2, cut = (l: number[]) => { if (!l.length) return undefined; const c = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a.clone()); c.setIndex(l); return c; };
  const h: Halves = { core: whole ? g : cut(near), blades: whole ? undefined : cut(far), cover, high: mean, reach, from: solid }; known.set(g, h); return h;
}
/** The smear: a flat ring, as see-through as the blades leave it. It's a little stronger where a blade would be, so it's seen to go round. */
function smear(h: Halves, blades: number): THREE.BufferGeometry {
  const at: number[] = [], c: number[] = [], t: number[] = [], w = h.reach / RINGS, rows = RINGS - h.from + 1; for (let i = 0; i < rows; i++) { const r = h.from + i, k = Math.min(RINGS - 1, r), a = r === RINGS ? 0 : ((h.cover[k] + h.cover[Math.max(h.from, k - 1)]) / 2) ** 0.62; for (let j = 0; j <= ROUND; j++) { const q = (j / ROUND) * TURN; at.push(r * w * Math.cos(q), r * w * Math.sin(q), h.high[k]); c.push(1, 1, 1, Math.min(0.92, a * (1 + 0.5 * Math.cos(blades * q)))); } }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < ROUND; j++) { const a = i * (ROUND + 1) + j, b = a + ROUND + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4)); g.setIndex(t); g.computeVertexNormals(); return g;
}
type Turning = { rotor: number; way: number; blades: number; angle: number; drift: number; swept: number; /** From the axle's places to the piece's, and back. */ out: THREE.Matrix4; back: THREE.Matrix4; own: THREE.Mesh; core?: THREE.Mesh; vanes?: THREE.Mesh; disc?: THREE.Mesh };
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export class Whirl {
  private list: Turning[] = []; private t = -1; private made: { dispose(): void }[] = [];
  /** `parts` finds what's drawn for a part: one mesh for each of its pieces, in order. */
  constructor(rotors: Rotor[], items: Item[], parts: Map<string, { group: THREE.Group; home: THREE.Matrix4 }>, all: ReturnType<typeof shared>) {
    rotors.forEach((r, rotor) => {
      const axis = new THREE.Vector3(...r.axis).normalize(), mid = new THREE.Vector3(...r.at), axle = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, axis)).setPosition(mid);
      for (const item of items) {
        if (item.link !== r.link || !item.bits.some((b) => b.whirls)) continue; const d = new THREE.Vector3(...item.at).sub(mid), along = d.dot(axis); if (d.addScaledVector(axis, -along).length() > 1.5 || Math.abs(along) > r.prop.d * 500 + 60) continue; const part = parts.get(item.key); if (!part) continue; const back = axle.clone().invert().multiply(part.home), out = back.clone().invert();
        item.bits.forEach((b, i) => {
          const own = part.group.children[i] as THREE.Mesh | undefined; if (!b.whirls || !own?.isMesh) return; const h = halve(own.geometry, back), paint = own.userData.paint as Paint, w: Turning = { rotor, way: Math.sign(r.dir) || 1, blades: Math.max(1, Math.min(16, r.prop.blades)), angle: 0, drift: 0, swept: 0, out, back, own }, put = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); Object.assign(x, { matrixAutoUpdate: false, raycast: () => {} }); Object.assign(x.userData, { paint }); part.group.add(x); return x; };
          if (h.core) { w.core = put(h.core, own.material as THREE.Material); w.core.castShadow = own.castShadow; w.core.receiveShadow = true; } if (h.blades) { const m = painted(paint, all, true), s = underLight(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.55 }), all), g = smear(h, w.blades); m.userData.thin = m.opacity; w.vanes = put(h.blades, m); w.vanes.castShadow = own.castShadow; w.vanes.receiveShadow = true; w.disc = put(g, s); w.disc.userData = { unseen: true }; w.disc.renderOrder = 7; this.made.push(m, s, g); }
          own.visible = false; this.list.push(w); });
      } });
  }
  /** Turns everything on to now. */
  update(s: Sim) {
    const t = s.now, first = this.t < 0, dt = first ? 1 / 60 : t - this.t; if (dt < 0) { this.t = t; return; } const went = dt > 0; this.t = t; const q = new THREE.Matrix4();
    for (const w of this.list) {
      w.own.visible = false; if (went) { const go = Math.abs(s.w.rotor(w.rotor).omega) * dt; w.angle = (w.angle + w.way * go) % TURN; w.swept = go / (TURN / w.blades); /* The smear drifts round at a speed that can be followed, which is what the eye makes of it. */ w.drift = (w.drift + w.way * Math.min(go, 0.11 / Math.sqrt(w.blades))) % TURN; }
      const gone = smooth((w.swept - 0.22) / 0.4), set = (m: THREE.Mesh | undefined, a: number) => { if (!m) return; m.matrix.copy(w.out).multiply(q.makeRotationZ(a)).multiply(w.back); m.matrixWorldNeedsUpdate = true; }; set(w.core, w.angle); set(w.vanes, w.angle);
      const paint = w.own.material as THREE.MeshPhysicalMaterial; if (w.vanes) { const m = w.vanes.material as THREE.MeshPhysicalMaterial, thin = m.userData.thin as number, through = gone > 0 || thin < 1; w.vanes.visible = gone < 1; m.color.copy(paint.color); if (m.transparent !== through) { m.transparent = through; m.needsUpdate = true; } m.opacity = thin * (1 - gone); m.depthWrite = gone < 0.5; }
      if (w.disc) { w.disc.visible = gone > 0; w.disc.matrix.copy(w.out).multiply(q.makeRotationZ(w.drift)); w.disc.matrixWorldNeedsUpdate = true; const m = w.disc.material as THREE.MeshStandardMaterial; m.color.copy(paint.color); m.opacity = gone; }
    }
  }
  dispose() { for (const x of this.made) x.dispose(); this.made = []; this.list = []; }
}
