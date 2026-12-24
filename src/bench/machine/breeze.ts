// The air round an aircraft, drawn: streams that run along the way the air goes, and the skin coloured by how hard the air pulls or pushes on it. What to draw comes from `air/shown.ts`. This only puts it on the screen, and takes it off again.
import * as THREE from "three";
import type { Breeze as Seen } from "../air/shown";
import { madeOf, type Shared } from "../look/skin";

/** What to look at. On the skin, or in the air. */
export type Show = "press" | "speed";
type Part = { group: THREE.Group };
/** The legend's colours, the same as stress and heat use: blue for the least up to red for the most. */
const RAMP = "vec3 ramp(float t) { vec3 c = .07 + .86 * clamp(abs(mod(3.72 * (1. - clamp(t, 0., 1.)) + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }";
const SIDES = 5;

/** Every stream as one thin tube, with how long the air took to get to each place and how fast it goes there. Metres. */
function tubes(l: Seen["lines"], r: number, lo: number, hi: number, step: number): THREE.BufferGeometry {
  const pts = l.at.length / 4, at = new Float32Array(pts * SIDES * 3), run = new Float32Array(pts * SIDES * 3), tri: number[] = [], T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1); let from = 0;
  l.n.forEach((n, k) => {
    let t = 0; const seed = (k * 0.618034) % 1; for (let i = 0; i < n; i++) {
      const p = (from + i) * 4, a = (from + Math.max(0, i - 1)) * 4, b = (from + Math.min(n - 1, i + 1)) * 4; T.set(l.at[b] - l.at[a], l.at[b + 1] - l.at[a + 1], l.at[b + 2] - l.at[a + 2]).normalize(); U.crossVectors(T, up).normalize(); V.crossVectors(U, T); const v = l.at[p + 3]; if (i) t += step / Math.max(0.05, v);
      for (let s = 0; s < SIDES; s++) { const q = (s / SIDES) * 2 * Math.PI, c = Math.cos(q) * r, z = Math.sin(q) * r, o = ((from + i) * SIDES + s) * 3; at[o] = l.at[p] / 1000 + U.x * c + V.x * z; at[o + 1] = l.at[p + 1] / 1000 + U.y * c + V.y * z; at[o + 2] = l.at[p + 2] / 1000 + U.z * c + V.z * z; run[o] = t; run[o + 1] = (v - lo) / Math.max(1e-6, hi - lo); run[o + 2] = seed; if (i < n - 1) { const m = (from + i) * SIDES + s, w = (from + i) * SIDES + ((s + 1) % SIDES); tri.push(m, w, m + SIDES, w, w + SIDES, m + SIDES); } }
    } from += n; });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setAttribute("aRun", new THREE.BufferAttribute(run, 3)); g.setIndex(tri); return g;
}
export class Breeze {
  private air = new THREE.Group(); private streams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private skins: { mesh: THREE.Mesh; part: Part; hid: THREE.Object3D[] }[] = []; private bare: { mesh: THREE.Mesh; was: THREE.Material | THREE.Material[] }[] = []; private grey?: THREE.Material; private moves: boolean;
  /** `home` is where the aircraft's own frame sits, mm. `still` leaves the streams standing, for somebody who has asked their computer for less movement. */
  constructor(readonly seen: Seen, readonly show: Show, parts: Map<string, Part>, private root: THREE.Object3D, all: Shared, home: readonly number[], still = false) {
    const { lines, speed, press, v, size } = seen, far = size / 1000, step = lines.step * v; this.moves = !still;
    // A burst of air crosses the picture in a couple of seconds, however fast or slow the real thing goes.
    this.streams = new THREE.Mesh(tubes(lines, far * 0.0011, speed.lo, speed.hi, step), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uLong: { value: (far * 0.5) / v }, uPlain: { value: show === "press" ? 1 : 0 }, uStill: { value: still ? 1 : 0 } }, vertexShader: "attribute vec3 aRun; varying vec3 vRun; void main() { vRun = aRun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      // A bright head with a tail behind it. Between bursts the stream still shows faintly, so its path can be followed.
      fragmentShader: `uniform float uT, uLong, uPlain, uStill; varying vec3 vRun; ${RAMP} void main() { float k = fract((uT - vRun.x) / uLong + vRun.z), glow = pow(1. - k, 3.) * smoothstep(0., .02, k); vec3 c = mix(ramp(vRun.y), vec3(.86, .92, 1.), uPlain); float a = mix(mix(.2, 1., glow), .62, uStill) * mix(1., .72, uPlain); gl_FragColor = vec4(c * mix(.8, 1.35, glow) / .42, a); }` }));
    this.streams.userData.unseen = true; this.streams.renderOrder = 5; this.streams.frustumCulled = false; this.air.position.set(home[0] / 1000, home[1] / 1000, home[2] / 1000); this.air.add(this.streams); root.add(this.air); if (show !== "press") return;
    const { lo, hi } = press; for (const s of seen.skin) {
      const part = parts.get(s.key); if (!part) continue; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(s.at, 3)); g.setAttribute("normal", new THREE.BufferAttribute(s.face, 3)); g.setAttribute("aPress", new THREE.BufferAttribute(Float32Array.from(s.pa, (p) => (p - lo) / Math.max(1e-6, hi - lo)), 1));
      // Thin lines join places where the pressure is the same, like the heights on a map.
      const m = madeOf(new THREE.MeshStandardMaterial({ roughness: 0.62 }), all, { key: "breeze", vars: "varying float vPress;", vertexVars: "attribute float aPress;", vertex: "vPress = aPress;", vars2: RAMP, color: "{ float t = vPress * 14., w = max(fwidth(t), 1e-4), ring = (1. - smoothstep(.5, 1.5, abs(fract(t - .5) - .5) / w)) * (1. - smoothstep(.12, .45, w)); diffuseColor.rgb = ramp(vPress) * (1. - .28 * ring); }" });
      const mesh = new THREE.Mesh(g, m), hid = part.group.children.filter((c) => c.visible); mesh.castShadow = mesh.receiveShadow = true; for (const c of hid) c.visible = false; part.group.add(mesh); this.skins.push({ mesh, part, hid }); }
    // Propellers, legs and the like weren't measured. Grey keeps their own paint from being read as push or pull.
    const done = new Set(this.skins.map((s) => s.part)); this.grey = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.7 }); for (const p of parts.values()) if (!done.has(p)) p.group.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { this.bare.push({ mesh, was: mesh.material }); mesh.material = this.grey!; } });
  }
  /** Moves the air on. Says whether anything has changed. */
  tick(dt: number): boolean { if (!this.moves) return false; const u = this.streams.material.uniforms; u.uT.value = ((u.uT.value as number) + (dt * (u.uLong.value as number)) / 1.7) % ((u.uLong.value as number) * 1000); return true; }
  /** Puts everything back as it was. */
  leave() { for (const { mesh, was } of this.bare) mesh.material = was; this.bare = []; this.grey?.dispose(); this.root.remove(this.air); this.streams.geometry.dispose(); this.streams.material.dispose(); for (const { mesh, part, hid } of this.skins) { part.group.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); for (const c of hid) c.visible = true; } this.skins = []; }
}
