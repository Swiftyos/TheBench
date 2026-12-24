// Numbers inside a part, painted on it. They're read at every dot on the screen, not at the corners of its triangles, so a big flat face shows what goes on in the middle of it too.
import * as THREE from "three";
import type { Room } from "../sim/engine";
import { madeOf, type Shared } from "./skin";

/** A number at every corner of a block of little cubes (in the part's own frame, mm), x first, as something the graphics chip can look up. 1 is the top of the scale. Corners with nothing at them take after their neighbours, or the outside of the part would fade towards nothing. */
export function cloud(r: Room, v: ArrayLike<number>, top: number): THREE.Data3DTexture {
  const [X, Y, Z] = r.n.map((n) => n + 1), a = new Float32Array(X * Y * Z), step = [1, X, X * Y], size = [X, Y, Z]; for (let i = 0; i < a.length; i++) a[i] = v[i] > 0 ? Math.min(8, v[i] / top) : -1;
  for (let round = 0; round < 3; round++) for (let q = 0; q < 3; q++) { const was = a.slice(), s = step[q], n = size[q]; for (let i = 0; i < a.length; i++) { if (was[i] >= 0) continue; const k = Math.floor(i / s) % n, p = k > 0 ? was[i - s] : -1, u = k < n - 1 ? was[i + s] : -1; if (p >= 0 || u >= 0) a[i] = p < 0 ? u : u < 0 ? p : (p + u) / 2; } }
  const half = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.max(0, a[i]));
  const t = new THREE.Data3DTexture(half, X, Y, Z); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/** The legend's colours: `hsl(223 86% 50%)` for nothing down to `hsl(0 86% 50%)` for the most. Thin lines go round at every tenth, like the heights on a map. */
const RAMP = `vec3 ramp(float t) { vec3 c = .07 + .86 * clamp(abs(mod(3.72 * (1. - clamp(t, 0., 1.)) + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }`;
export function clouded(t: THREE.Data3DTexture, r: Room, all: Shared): THREE.MeshStandardMaterial {
  // Drawn with the see-through things, in its turn, or the faded parts round it would lie over it.
  return madeOf(new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true }), all, { key: "cloud", own: { uCloud: { value: t }, uLow: { value: new THREE.Vector3(...r.lo) }, uSpan: { value: new THREE.Vector3(...r.n.map((n) => 1 / ((n + 1) * r.h))) }, uHalf: { value: new THREE.Vector3(...r.n.map((n) => 0.5 / (n + 1))) } }, vars: "varying vec3 vPart;", vertex: "vPart = position;", vars2: `uniform highp sampler3D uCloud; uniform vec3 uLow, uSpan, uHalf; ${RAMP}`,
    color: "{ float v = texture(uCloud, (vPart - uLow) * uSpan + uHalf).r, t = v * 10., w = max(fwidth(t), 1e-4), ring = (1. - smoothstep(.6, 1.6, abs(fract(t - .5) - .5) / w)) * step(.5, t) * step(t, 10.5) * (1. - smoothstep(.12, .4, w)); diffuseColor.rgb = ramp(v) * (1. - .3 * ring); }" });
}
