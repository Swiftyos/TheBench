// Trees and hedges for the places things are tested in, grown from a number so no two are alike. A tree one metre tall is made once and stretched to size. Metres, z up.
import * as THREE from "three";
import { madeOf, type Shared } from "./skin";

export type Sort = "broad" | "tall" | "pine";
type Tree = { leaves: THREE.BufferGeometry; wood: THREE.BufferGeometry };
type V = [number, number, number];
const unit = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dice = (seed: number) => { let s = (seed * 48271 + 11) % 2147483647 || 1; for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** Sprays of leaves, each one a little card. `n` is the way the whole tree bulges there, so it's lit as one soft mass and not as confetti. `dim` is how deep in the shade of the rest it is. */
class Sprays {
  pos: number[] = []; nor: number[] = []; tag: number[] = []; ix: number[] = [];
  add(at: V, n: V, face: V, size: number, dim: number, hue: number) {
    const f = unit(face), x = unit(cross(Math.abs(f[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], f)), y = cross(f, x), a = hue * 41, c = Math.cos(a) * size, s = Math.sin(a) * size, i = this.pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = (u * c - v * s) / 2, q = (u * s + v * c) / 2; this.pos.push(at[0] + x[0] * p + y[0] * q, at[1] + x[1] * p + y[1] * q, at[2] + x[2] * p + y[2] * q); this.nor.push(...n); this.tag.push(u, v, dim, hue); } this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute("tag", new THREE.Float32BufferAttribute(this.tag, 4)); g.setIndex(this.ix); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}
/** Tapering limbs, each a tube through some points. */
function limbs(list: { at: V[]; r: number[] }[], sides: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], ix: number[] = []; for (const { at, r } of list) { const base = pos.length / 3; at.forEach((p, i) => { const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), x = unit(cross(Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d)), y = cross(d, x); for (let k = 0; k <= sides; k++) { const t = (k / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), n: V = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; pos.push(p[0] + n[0] * r[i], p[1] + n[1] * r[i], p[2] + n[2] * r[i]); nor.push(...n); } }); for (let i = 0; i + 1 < at.length; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + sides + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
const grown = new Map<string, Tree>();
/** `fine` is how many sprays, against a tree close enough to stand under. The trunk and crown fill the same room as the solid shapes that the simulator bumps into. */
export function tree(sort: Sort, seed: number, fine = 1): Tree {
  const id = `${sort} ${seed} ${fine}`, had = grown.get(id); if (had) return had; const r = dice(seed + (sort === "tall" ? 50 : sort === "pine" ? 90 : 0)), s = new Sprays(), wood: { at: V[]; r: number[] }[] = [], lean: V = [(r() - 0.5) * 0.05, (r() - 0.5) * 0.05, 0];
  if (sort === "pine") {
    const n = Math.round(1500 * fine); for (let i = 0; i < n; i++) { const u = r(), z = 0.13 + 0.87 * (1 - Math.sqrt(1 - u * 0.985)) ** 0.92, tier = (z * 13) % 1, wide = 0.2 * (1 - z) ** 0.86 * (1.14 - 0.42 * tier) + 0.008, a = r() * 6.2832, k = Math.sqrt(0.35 + 0.65 * r()), x = Math.cos(a), y = Math.sin(a); s.add([x * wide * k + lean[0] * z, y * wide * k + lean[1] * z, z - wide * k * 0.32], unit([x, y, 0.55]), [x * 0.5 + (r() - 0.5) * 0.7, y * 0.5 + (r() - 0.5) * 0.7, 0.9], (0.052 + 0.03 * r()) * (1.15 - 0.55 * z) / Math.sqrt(Math.min(1, fine * 1.6)), 0.34 + 0.66 * k ** 3 * (0.7 + 0.3 * tier), r()); }
    wood.push({ at: [[0, 0, -0.02], [lean[0] * 0.4, lean[1] * 0.4, 0.4], [lean[0], lean[1], 0.97]], r: [0.019, 0.012, 0.002] });
  } else {
    // A big middle with smaller heaps leaning out of it, all inside the ball it's bumped into by.
    const slim = sort === "tall" ? 0.62 : 1, heaps: { c: V; r: V }[] = [{ c: [lean[0], lean[1], 0.7], r: [0.19 * slim, 0.19 * slim, 0.23] }], m = 9; for (let i = 0; i < m; i++) { const a = i * 2.39996 + r(), up = -0.62 + (1.5 * (i + 0.5)) / m + (r() - 0.5) * 0.2, side = Math.sqrt(Math.max(0, 1 - up * up)), q = 0.088 + r() * 0.052; heaps.push({ c: [lean[0] + Math.cos(a) * side * 0.175 * slim, lean[1] + Math.sin(a) * side * 0.175 * slim, 0.69 + up * (sort === "tall" ? 0.25 : 0.19)], r: [q * (0.6 + 0.4 * slim), q * (0.6 + 0.4 * slim), q * 0.86] }); }
    const size = heaps.map((h) => h.r[0] * h.r[2]), sum = size.reduce((a, b) => a + b, 0), n = Math.round(2300 * fine); for (let i = 0; i < n; i++) {
      let pick = r() * sum, k = 0; while (k < heaps.length - 1 && (pick -= size[k]) > 0) k++; const h = heaps[k], z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z), d: V = [q * Math.cos(a), q * Math.sin(a), z], out = 0.8 + 0.3 * r(), p: V = [h.c[0] + d[0] * h.r[0] * out, h.c[1] + d[1] * h.r[1] * out, h.c[2] + d[2] * h.r[2] * out];
      if (heaps.some((o, j) => j !== k && ((p[0] - o.c[0]) / o.r[0]) ** 2 + ((p[1] - o.c[1]) / o.r[1]) ** 2 + ((p[2] - o.c[2]) / o.r[2]) ** 2 < 0.66)) { if (r() < 0.93) continue; } const g: V = unit([p[0] - lean[0], p[1] - lean[1], (p[2] - 0.64) * 0.9]), dim = (0.42 + 0.58 * Math.min(1, Math.max(0, (d[2] + 0.75) / 1.35))) * (0.62 + 0.38 * Math.min(1, Math.max(0, (p[2] - 0.44) / 0.3))) * (0.72 + 0.28 * (out - 0.8) / 0.3);
      s.add(p, unit([d[0] * 0.62 + g[0] * 0.5, d[1] * 0.62 + g[1] * 0.5, d[2] * 0.62 + g[2] * 0.5 + 0.12]), [d[0] + (r() - 0.5) * 1.5, d[1] + (r() - 0.5) * 1.5, d[2] + (r() - 0.5) * 1.5], (0.036 + 0.022 * r()) / Math.sqrt(Math.min(1, fine * 1.7)), dim, r()); }
    const fork = 0.4 + r() * 0.05, w = 0.024 * (sort === "tall" ? 0.8 : 1); wood.push({ at: [[0, 0, -0.03], [0, 0, 0.02], [lean[0] * 0.2, lean[1] * 0.2, 0.16], [lean[0] * 0.7, lean[1] * 0.7, fork], [lean[0], lean[1], 0.72]], r: [w * 1.75, w * 1.3, w, w * 0.78, w * 0.28] }); heaps.slice(1).forEach((h, i) => { const z = fork - 0.06 + (i % 4) * 0.035, a: V = [lean[0] * 0.7, lean[1] * 0.7, z]; wood.push({ at: [a, [a[0] + (h.c[0] - a[0]) * 0.45, a[1] + (h.c[1] - a[1]) * 0.45, z + (h.c[2] - z) * 0.3], [h.c[0], h.c[1], h.c[2]]], r: [w * 0.42, w * 0.28, w * 0.1] }); });
  }
  const t = { leaves: s.done(), wood: limbs(wood, fine < 0.5 ? 5 : 14) }; grown.set(id, t); return t;
}
/** A clipped hedge: x long, y thick, z tall, standing on the ground. */
export function hedge(long: number, thick: number, tall: number, seed = 1): THREE.BufferGeometry {
  const r = dice(seed), s = new Sprays(), faces: [number, (u: number, v: number) => V, V][] = [[long * tall, (u, v) => [(u - 0.5) * long, -thick / 2, v * tall], [0, -1, 0]], [long * tall, (u, v) => [(u - 0.5) * long, thick / 2, v * tall], [0, 1, 0]], [long * thick, (u, v) => [(u - 0.5) * long, (v - 0.5) * thick, tall], [0, 0, 1]], [thick * tall, (u, v) => [-long / 2, (u - 0.5) * thick, v * tall], [-1, 0, 0]], [thick * tall, (u, v) => [long / 2, (u - 0.5) * thick, v * tall], [1, 0, 0]]];
  for (const [area, at, n] of faces) for (let i = 0; i < area * 95; i++) { const v = r(), p = at(r(), v), k = (r() - 0.5) * 0.09 + Math.sin(p[0] * 2.1 + seed) * 0.03; s.add([p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k + (r() - 0.5) * 0.03], unit([n[0] + (r() - 0.5) * 0.5, n[1] + (r() - 0.5) * 0.5, n[2] + 0.3 + (r() - 0.5) * 0.4]), [n[0] + (r() - 0.5) * 1.4, n[1] + (r() - 0.5) * 1.4, n[2] + (r() - 0.5) * 1.4], 0.12 + 0.08 * r(), n[2] ? 0.95 : 0.4 + 0.5 * Math.min(1, p[2] / tall), r()); } return s.done();
}
/** Paint for leaves. They let some of the sun through, so a tree with the sun behind it glows at the edges. */
export function leafy(all: Shared, color: string, o: { /** How much it moves. */ sway?: number; needles?: boolean } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide, alphaToCoverage: true });
  return madeOf(m, all, { key: `leaf${o.needles ? "-needles" : ""}`, own: { uSway: { value: o.sway ?? 1 }, uKey: all.uKey }, vars: "varying vec4 vTag; varying vec3 vBulge;", vertexVars: "attribute vec4 tag; uniform float uSway;",
    vertex: "vTag = tag; vBulge = normalize(mat3(whole) * normal); { vec3 root = whole[3].xyz; float z = max(position.z, 0.), t = uTime * 1.25 + root.x * .37 + root.y * .21; transformed.xy += uSway * z * z * (uWind * .004 * (1. + sin(t)) + vec2(sin(t * 1.7 + position.y * 9.), cos(t * 1.3 + position.x * 9.)) * .0022) + uSway * sin(uTime * 5.3 + tag.w * 40. + position.x * 30.) * .0016 * tag.xy; }",
    vars2: "uniform vec3 uKey; float vLeaf = .5;",
    color: /* glsl */ `{ vec2 q = vTag.xy; float px = max(fwidth(q.x), fwidth(q.y)); ${o.needles ? "float a = atan(q.y, q.x), rr = length(q), edge = 1. - rr * (1.05 + .5 * abs(sin(a * 7. + vTag.w * 20.)));" : "/* A spray of small leaves on one card, each turned its own way. */ float rr = length(q), edge = -1.; for (int i = 0; i < 9; i++) { float k = float(i), t = k * 2.39996 + vTag.w * 40., r0 = .26 * sqrt(k + .4) * .98; vec2 c = vec2(cos(t), sin(t)) * r0 * .86, w = q - c; float b = t + vTag.w * 9. + k * 1.7; w = vec2(w.x * cos(b) + w.y * sin(b), w.y * cos(b) - w.x * sin(b)); float e = .3 - length(w * vec2(1., 1.75)) - .1 * w.x; if (e > edge) { edge = e; vLeaf = fract(k * .377 + vTag.w * 7.); } }"} float cut = clamp(edge / max(px * 1.2, 1e-3) + .5, 0., 1.); diffuseColor.a = mix(cut, 1., smoothstep(.35, .9, px)); if (diffuseColor.a < .02) discard; float vein = ${o.needles ? "0." : "(vLeaf - .5) * .5"};
      diffuseColor.rgb *= (.72 + .5 * vTag.w) * mix(vec3(1.), vec3(1.35, 1.08, .55), step(.86, fract(vTag.w * 17.3)) * .5) * (1. + vein) * (.8 + .4 * rr); }`,
    normal: "normal = normalize((viewMatrix * vec4(normalize(vBulge), 0.)).xyz);",
    light: "float deep_ = clamp(vTag.z, 0., 1.); lit *= mix(.45, 1., deep_); shut *= deep_;",
    after: "{ vec3 dir = normalize(vWorld - cameraPosition); float t = pow(max(dot(dir, uSunTo), 0.), 3.) * .8 + .14; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.1, .45) * uKey * t * lit * .3183 * deep_; reflectedLight.indirectSpecular *= .35; }" });
}
export function bark(all: Shared, color = "#6d5a46"): THREE.MeshStandardMaterial {
  return madeOf(new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), all, { key: "bark", vars: "varying vec3 vMine;", vertex: "vMine = position;", color: "{ float a = atan(vMine.y, vMine.x) * 3.; vec4 k = grain(vec2(a * 3.2, vMine.z * 26.)), j = grain(vec2(a * 9., vMine.z * 60.)); diffuseColor.rgb *= .5 + .72 * k.x * (.6 + .6 * j.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .12, .05), smoothstep(.62, .8, k.z) * .45); }" });
}
