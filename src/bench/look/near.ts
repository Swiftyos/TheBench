// What's under the pointer: which piece of which part, found quickly enough to ask every frame, and a soft line round it. Boxes rule out nearly everything, so only a few triangles are ever looked at.
import * as THREE from "three";
import type { Shared } from "./skin";

type Held = { group: THREE.Object3D };
/** Triangles in a row that share one box. The solid modeller leaves neighbours next to each other, so the boxes come out small. */ const LOT = 32;
/** Every box as two corners, the one round all of them first. */
type Lots = { box: Float32Array; pos: ArrayLike<number>; tri: ArrayLike<number> | null; n: number };
const kept = new WeakMap<THREE.BufferGeometry, Lots>();
function lotsOf(g: THREE.BufferGeometry): Lots {
  const had = kept.get(g); if (had) return had; const pos = g.attributes.position.array, tri = g.index?.array ?? null, n = Math.floor((tri ? tri.length : pos.length / 3) / 3), lots = Math.ceil(n / LOT), box = new Float32Array((lots + 1) * 6); for (let i = 0; i < box.length; i++) box[i] = i % 6 < 3 ? Infinity : -Infinity;
  for (let c = 0; c < n * 3; c++) { const v = (tri ? tri[c] : c) * 3, o = (Math.floor(c / (LOT * 3)) + 1) * 6; for (let k = 0; k < 3; k++) { const x = pos[v + k]; if (x < box[o + k]) box[o + k] = x; if (x > box[o + k + 3]) box[o + k + 3] = x; } }
  for (let o = 6; o < box.length; o += 6) for (let k = 0; k < 3; k++) { if (box[o + k] < box[k]) box[k] = box[o + k]; if (box[o + k + 3] > box[k + 3]) box[k + 3] = box[o + k + 3]; } const out = { box, pos, tri, n }; kept.set(g, out); return out;
}
/** How far along the line it goes into a box, or infinity if it misses. The box is let out by a hair, so that rounding never loses a flat face. */
function into(b: Float32Array, at: number, o: number[], d: number[], slack: number): number {
  let from = 0, to = Infinity; for (let k = 0; k < 3; k++) { const lo = b[at + k] - slack - o[k], hi = b[at + k + 3] + slack - o[k], v = d[k]; if (v === 0) { if (lo > 0 || hi < 0) return Infinity; continue; } const p = lo / v, q = hi / v; if (p < q) { if (p > from) from = p; if (q < to) to = q; } else { if (q > from) from = q; if (p < to) to = p; } if (from > to) return Infinity; } return from;
}
export type Mark = { key: string; bit: number; /** Metres from the eye. */ far: number; /** Where, as the piece itself measures: millimetres. */ on: [number, number, number] };
type Maybe = { key: string; bit: number; mesh: THREE.Mesh; lots: Lots; o: number[]; d: number[]; from: number; slack: number; n: number };
const back = new THREE.Matrix4(), mid = new THREE.Vector3(), spot = new THREE.Vector3();
/** The first thing a line meets, the same as three.js would find by trying every triangle. `keep` says whether a spot counts, for a machine that's been cut open. */
export function nearest(ray: THREE.Ray, parts: Iterable<readonly [string, Held]>, keep?: (at: THREE.Vector3) => boolean, most = Infinity): Mark | null {
  const { origin: O, direction: D } = ray, some: Maybe[] = []; let n = 0;
  for (const [key, { group }] of parts) { if (!group.visible) continue; const l = group.children; for (let bit = 0; bit < l.length; bit++) {
    const mesh = l[bit] as THREE.Mesh; if (!mesh.isMesh || !mesh.material) continue; const g = mesh.geometry, e = mesh.matrixWorld.elements; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere!.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])) * 1.0001;
    mid.copy(g.boundingSphere!.center).applyMatrix4(mesh.matrixWorld).sub(O); const along = mid.dot(D); if (along < -r || along - r > most || mid.lengthSq() - along * along > r * r) continue;
    const m = back.copy(mesh.matrixWorld).invert().elements, o = [0, 1, 2].map((k) => m[k] * O.x + m[k + 4] * O.y + m[k + 8] * O.z + m[k + 12]), d = [0, 1, 2].map((k) => m[k] * D.x + m[k + 4] * D.y + m[k + 8] * D.z), lots = lotsOf(g), slack = g.boundingSphere!.radius * 1e-6 + 1e-9, from = into(lots.box, 0, o, d, slack); if (from < most) some.push({ key, bit, mesh, lots, o, d, from, slack, n: n++ });
  } }
  some.sort((a, b) => a.from - b.from); let best: Maybe | null = null, far = most;
  for (const c of some) { if (c.from > far) break; const { lots: { box, pos, tri, n: all }, o: [ox, oy, oz], d: [dx, dy, dz] } = c, side = (c.mesh.material as THREE.Material).side;
    for (let lot = 0, at = 6; at < box.length; lot++, at += 6) { if (into(box, at, c.o, c.d, c.slack) > far) continue; for (let t = lot * LOT, end = Math.min(all, t + LOT); t < end; t++) {
      const A = (tri ? tri[t * 3] : t * 3) * 3, B = (tri ? tri[t * 3 + 1] : t * 3 + 1) * 3, C = (tri ? tri[t * 3 + 2] : t * 3 + 2) * 3, ax = pos[A], ay = pos[A + 1], az = pos[A + 2], ux = pos[B] - ax, uy = pos[B + 1] - ay, uz = pos[B + 2] - az, vx = pos[C] - ax, vy = pos[C + 1] - ay, vz = pos[C + 2] - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      let w = dx * nx + dy * ny + dz * nz, s = -1; /* Paint only shows on the front of a face, so a line that comes from behind goes through. */ if (w === 0 || (side === THREE.FrontSide && w > 0) || (side === THREE.BackSide && w < 0)) continue; if (w > 0) s = 1; else w = -w;
      const qx = ox - ax, qy = oy - ay, qz = oz - az, p = s * (dx * (qy * vz - qz * vy) + dy * (qz * vx - qx * vz) + dz * (qx * vy - qy * vx)); if (p < 0) continue; const q = s * (dx * (uy * qz - uz * qy) + dy * (uz * qx - ux * qz) + dz * (ux * qy - uy * qx)); if (q < 0 || p + q > w) continue;
      const f = (-s * (qx * nx + qy * ny + qz * nz)) / w; /* Two parts that touch are the same way off, and then the first in the list has it. */ if (f < 0 || f > far || (f === far && (!best || best.n <= c.n)) || (keep && !keep(ray.at(f, spot)))) continue; far = f; best = c; } } }
  return best && { key: best.key, bit: best.bit, far, on: [0, 1, 2].map((k) => best!.o[k] + best!.d[k] * far) as Mark["on"] };
}

// ---- the line round it ----
const LINE = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D tMask; uniform vec2 uDot; uniform vec3 uColor; in vec2 vUv; layout(location = 0) out vec4 o;
void main() { float c = textureLod(tMask, vUv, 0.).r, near = 0., wide = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 q = vec2(cos(a), sin(a)) * uDot; near += textureLod(tMask, vUv + q * 1.7, 0.).r / 12.; wide += textureLod(tMask, vUv + q * 4., 0.).r / 12.; } c = smoothstep(.3, .9, c); float a = max((1. - c) * smoothstep(.02, .42, near) * .85, c * .07), dark = max(a, (1. - c) * wide * .5); if (dark < .004) discard; /* Dark just outside the line, so that it shows on a pale part as well as on a dark one. */ o = vec4(uColor * a, dark); }`;
/** A soft line round the part the pointer is over, laid on top of a finished picture. The scene itself isn't drawn again for it. */
export class Halo {
  key: string | null = null; private to?: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private flat = new THREE.Scene(); private cam = new THREE.Camera();
  private mask: THREE.ShaderMaterial; private line = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: LINE, uniforms: { tMask: { value: null }, uDot: { value: new THREE.Vector2() }, uColor: { value: new THREE.Vector3(0.93, 1, 0.68) } }, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  private none: THREE.Plane[] = []; private one: THREE.Plane[] = [];
  constructor(private r: THREE.WebGLRenderer, private all: Shared) {
    // Only what can be seen of it: anything further off than the picture's own nearest thing is behind something.
    this.mask = new THREE.ShaderMaterial({ clipping: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tNear: all.tNear }, vertexShader: "#include <clipping_planes_pars_vertex>\nvarying float vFar; void main() { vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vFar = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;\n#include <clipping_planes_vertex>\n}", fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform highp sampler2D tNear; varying float vFar; void main() {\n#include <clipping_planes_fragment>\nfloat b = texelFetch(tNear, ivec2(gl_FragCoord.xy), 0).b; if (vFar > b * 1.0012 + fwidth(vFar)) discard; gl_FragColor = vec4(1.); }" });
    this.scene.matrixWorldAutoUpdate = false; this.scene.overrideMaterial = this.mask; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.line); quad.frustumCulled = false; this.flat.add(quad);
  }
  /** Draws it over what's on the canvas. `plane` is where the machine has been cut open. */
  draw(group: THREE.Object3D | undefined, cam: THREE.Camera, plane: THREE.Plane | null) {
    const near = this.all.tNear.value, size = near?.image as { width: number; height: number } | undefined; if (!group?.visible || !size || !this.all.uNear.value) return; const r = this.r, auto = r.autoClear, { width: w, height: h } = size;
    this.to ??= new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false }); if (this.to.width !== w || this.to.height !== h) this.to.setSize(w, h); if (plane) this.one[0] = plane; this.mask.clippingPlanes = plane ? this.one : this.none;
    // The part stays where it is in the machine. This only borrows it for one look.
    this.scene.children[0] = group; r.autoClear = false; r.setRenderTarget(this.to); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); this.scene.children.length = 0; const u = this.line.uniforms; u.tMask.value = this.to.texture; u.uDot.value.set(0.5 / w, 0.5 / h).multiplyScalar(r.getPixelRatio()); r.setRenderTarget(null); r.render(this.flat, this.cam); r.autoClear = auto;
  }
  /** Gives back what it was drawn on. It's made again when it's next wanted. */
  rest() { this.key = null; this.to?.dispose(); this.to = undefined; }
}
