// One result painted over a whole machine at once: numbers laid through all of it, looked up at every dot on the screen. It goes on over each part's own paint and comes off again without a trace.
import * as THREE from "three";
import type { Lens, Whole } from "../lab/all/shown";
import { holding } from "../machine/apart";
import { Breeze } from "../machine/breeze";
import type { Built } from "../machine/model";
import { euler, type Mat } from "../sim/engine";
import { madeOf, type Shared } from "./skin";

type Scale = Pick<Whole, "lens" | "lo" | "hi" | "log">;
type Part = { group: THREE.Group; mats: THREE.Material[] };
/** What a part is drawn in when there's nothing to say about it. */ export const GREY = "#3a3c40";
/** How far along, then red, green and blue as a screen counts them. */ type Stop = readonly [number, number, number, number];
const stops = (...l: [number, string][]): Stop[] => l.map(([t, c]) => [t, ...[1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255)] as unknown as Stop);
/** Pulling to pushing. Nothing at all is nearly white, so it can't be taken for either, or for a part that's left out. */
const SIDES = stops([-1, "#1745cc"], [-0.5, "#5ca6f2"], [0, "#e0e3e0"], [0.5, "#faa34d"], [1, "#d12b1a"]);
/** Little to much. Each step up is lighter, so it reads the right way round even in grey. Red isn't in it: here red means trouble. */
const MUCH = stops([0, "#35508c"], [0.25, "#2a7f9e"], [0.5, "#35a884"], [0.75, "#93cf50"], [1, "#f7ec6e"]), WARM = stops([0, "#4a3f8f"], [0.25, "#8a3f9e"], [0.5, "#d0507e"], [0.75, "#f58b4c"], [1, "#fbe38a"]);
const RAMP: Record<Lens, Stop[]> = { stress: MUCH, radio: MUCH, heat: WARM, air: SIDES };
/** More than a part can take. */ export const OVER = "#ff3b1f"; /** The share of what it can take that this starts at. */ const LIMIT = 1;
/** Whether its numbers go both ways from nothing. Powers of ten below nothing are only small numbers. */
export const bothWays = (w: Scale) => w.lens === "air" || (w.lo < 0 && !w.log);
/** Its colours, from the low end to the high end. The paint and the key both read this same list. */
export const stopsOf = (w: Scale): readonly Stop[] => (bothWays(w) ? SIDES : RAMP[w.lens]);
/** Where a number is on its scale: 0 to 1, or -1 to 1 when it goes both ways. Then both sides count alike, so a weak pull never looks as strong as a hard push. */
export const along = (w: Scale, v: number) => (bothWays(w) ? v / Math.max(-w.lo, w.hi, 1e-30) : (v - w.lo) / Math.max(1e-30, w.hi - w.lo));
/** Where on the scale too much starts, whatever its ends are. */
export const overAt = (w: Scale) => (w.lens === "stress" ? along(w, LIMIT) : 1e30);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), hex = (c: number[]) => `#${c.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0")).join("")}`;
/** The colour a number is painted in, for a key beside the picture. The paint uses the very same sums. */
export function fieldColour(w: Scale, v: number): string {
  if (Number.isNaN(v)) return GREY; const t = along(w, v), l = stopsOf(w); if (t > overAt(w)) return OVER;
  const x = clamp(t, l[0][0], l[l.length - 1][0]), i = Math.max(1, l.findIndex((s) => x <= s[0])), a = l[i - 1], b = l[i], k = (x - a[0]) / (b[0] - a[0]); return hex([1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * k));
}
/** The same sums on the graphics card. Every list of colours is as long as the others, so changing from one to another changes numbers and no words. */
const MANY = MUCH.length, PAINT = `uniform vec4 uStops[${MANY}]; vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); } vec3 ramp(float t) { vec3 c = uStops[0].yzw; for (int i = 1; i < ${MANY}; i++) c = mix(c, uStops[i].yzw, clamp((t - uStops[i - 1].x) / (uStops[i].x - uStops[i - 1].x), 0., 1.)); return lin(c); }`;
const fours = (w: Scale) => stopsOf(w).map((s) => new THREE.Vector4(...s));

/** How far off the known corners a guess is carried, in cubes, and how little it counts beside one that's known. */ const FAR = 3, FAINT = 1 / 64; /** About the biggest number the graphics card's short ones hold. */ const MOST = 6e4;
/** Two numbers for every corner: how sure it is, and where it is on the scale times that. Read between corners and divided again, an empty corner has no say, just as in `valueAt`. The outside of a part often pokes out past its last cube, so the nearest numbers are carried on a little way, too faintly to change any that are known. */
export function laid(w: Whole): Float32Array {
  const [X, Y, Z] = w.room.n.map((n) => n + 1), N = X * Y * Z, step = [1, X, X * Y], size = [X, Y, Z], v = w.values, t = new Float32Array(N), sure = new Float32Array(N), out = new Float32Array(N * 2), two = bothWays(w), lo = two ? 0 : w.lo, k = 1 / (two ? Math.max(-w.lo, w.hi, 1e-30) : Math.max(1e-30, w.hi - w.lo)); let edge: number[] = [];
  for (let i = 0; i < N; i++) if (v[i] === v[i]) { t[i] = clamp((v[i] - lo) * k, -MOST, MOST); sure[i] = 1; }
  const each = (i: number, f: (j: number) => void) => { for (let q = 0; q < 3; q++) { const c = Math.floor(i / step[q]) % size[q]; if (c > 0) f(i - step[q]); if (c < size[q] - 1) f(i + step[q]); } }, put = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (sure[i]) each(i, (j) => { if (!sure[j] && !put[j]) { put[j] = 1; edge.push(j); } });
  for (let g = 0, how = FAINT; g < FAR && edge.length; g++, how /= 4) { const now = edge.map((i) => { let s = 0, n = 0; each(i, (j) => { if (sure[j]) { s += t[j]; n++; } }); return s / n; }); edge.forEach((i, q) => { t[i] = now[q]; }); for (const i of edge) sure[i] = how; const next: number[] = []; for (const i of edge) each(i, (j) => { if (!sure[j] && !put[j]) { put[j] = 1; next.push(j); } }); edge = next; }
  for (let i = 0; i < N; i++) { out[i * 2] = t[i] * sure[i]; out[i * 2 + 1] = sure[i]; } return out;
}

/** Lighter means more here, so a part's dark side mustn't pass for a smaller number. Half of every colour shines by itself, and the rest goes by how squarely a spot faces the eye, with only a little left to the lamps. What faces you is the same colour as the key. The 0.42 undoes how far the view's shutter opens while colours stand for numbers, and there's no haze, which would make far things darker. */
const evened = (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "{ const vec3 L = vec3(.2126, .7152, .0722); float lamp = dot(outgoingLight, L) * .7 / max(dot(diffuseColor.rgb, L), 1e-3), open_ = shut; /* Next to an empty backdrop some cards give no number at all for the light. */ if (!(lamp >= 0. && lamp < 1.)) lamp = 1.; if (!(open_ >= 0. && open_ < 1.)) open_ = 1.; float face = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); outgoingLight = diffuseColor.rgb / .42 * (.5 + .5 * smoothstep(-.15, .85, face) * mix(.8, 1., lamp) * mix(.75, 1., open_)); }\n#include <opaque_fragment>").replace("gl_FragColor.rgb = hazed(gl_FragColor.rgb, wAt);", ""); };
function level<T extends THREE.Material>(m: T): T { const make = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { make.call(m, s, r); evened(s); }; return m; }

/** The same, in the graphics card's short numbers. Kept with the result, so going back to one is instant. */
const PACKED = new WeakMap<Whole, Uint16Array>(), packed = (w: Whole) => { let p = PACKED.get(w); if (!p) { const v = laid(w); p = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) if (v[i]) p[i] = THREE.DataUtils.toHalfFloat(v[i]); PACKED.set(w, p); } return p; };

const place = (at: readonly number[], m: Mat) => new THREE.Matrix4().set(m[0], m[1], m[2], at[0], m[3], m[4], m[5], at[1], m[6], m[7], m[8], at[2], 0, 0, 0, 1);
/** From a part's own measurements to where it is in the machine at rest, millimetres. However the machine has been posed or pulled apart since, this stays the same, so paint that goes by it sticks to the part. */
export const homeOf = (b: Built, i: number): THREE.Matrix4 => { const it = b.m.items[i], l = b.rest[it.link]; return place(l.at, l.turn).multiply(place(it.at, euler(it.turn))); };

/** 0 is as it is, 1 is picked while the rest are faded, 2 is one of the rest. */ type How = 0 | 1 | 2;
type Skin = { id: string; key: string; type: string; home: THREE.Matrix4; mats: THREE.Material[]; meshes: () => THREE.Object3D[] };
export class Field {
  private skins: Skin[]; private was = new Map<THREE.Mesh, { mats: THREE.Material[]; at: number; own: THREE.Material }>(); private coats = new Map<string, THREE.MeshStandardMaterial>(); private w: Whole | null = null; private tints: Map<string, string> | null = null; private mute = new Set<string>(); private planes: THREE.Plane[] | null = null;
  /** Every part's paint looks these up, so another result is only another block of numbers. */
  private own = { uField: { value: null as THREE.Data3DTexture | null }, uLow: { value: new THREE.Vector3() }, uSpan: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector3() }, uTwo: { value: 0 }, uStops: { value: fours({ lens: "stress", lo: 0, hi: 1 }) }, uOver: { value: 1e30 }, uRed: { value: new THREE.Color(OVER) }, uGrey: { value: new THREE.Color(GREY) } }; private text?: { v: string; f: string };
  private extra = new THREE.Group(); private breeze?: Breeze; private ball?: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(private b: Built, private parts: Map<string, Part>, screens: { name: string; mesh: THREE.Mesh }[], private root: THREE.Object3D, private all: Shared, private still = false) {
    const on = screens.length ? holding(b) : []; this.skins = b.m.items.flatMap((it, i) => { const p = parts.get(it.key); return p ? [{ id: it.key, key: it.key, type: it.type, home: homeOf(b, i), mats: p.mats, meshes: () => p.group.children }] : []; });
    // The picture on a screen glows. It takes the colour of the display it's on.
    b.m.screens.forEach((s, n) => { const mesh = screens.find((x) => x.name === s.name)?.mesh, it = b.m.items[on[n] ?? -1]; if (mesh && it) this.skins.push({ id: `screen ${n}`, key: it.key, type: it.type, home: place(b.rest[s.link].at, b.rest[s.link].turn).multiply(place(s.at, euler(s.turn))).scale(new THREE.Vector3(1000, 1000, 1000)), mats: [], meshes: () => [mesh] }); }); root.add(this.extra);
  }
  /** Shows this result in place of whatever was on show. */
  show(w: Whole) {
    if (w === this.w) return; this.w = w; this.tints = null; this.mute = new Set(w.bare.map((i) => this.b.m.items[i]?.key)); const o = this.own, { n, h, lo } = w.room, [X, Y, Z] = n.map((v) => v + 1), half = packed(w), had = o.uField.value, same = had && had.image.width === X && had.image.height === Y && had.image.depth === Z;
    if (same) { had.image.data = half as unknown as typeof had.image.data; had.needsUpdate = true; } else { had?.dispose(); const t = (o.uField.value = new THREE.Data3DTexture(half, X, Y, Z)); t.format = THREE.RGFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
    o.uLow.value.set(...lo); o.uSpan.value.set(1 / (X * h), 1 / (Y * h), 1 / (Z * h)); o.uHalf.value.set(0.5 / X, 0.5 / Y, 0.5 / Z); o.uTwo.value = bothWays(w) ? 1 : 0; o.uStops.value = fours(w); o.uOver.value = overAt(w); this.bare(); if (w.streams?.n.length) this.breeze = this.blown(w.streams); if (w.ball) this.extra.add((this.ball = balloon(w.ball, Math.hypot(...this.b.hi.map((q, k) => q - this.b.lo[k])) * 0.41)));
  }
  /** Gives each part one colour of its own, by its key, and the rest grey. */
  tint(c: Map<string, string>) { this.w = null; this.tints = c; this.bare(); }
  /** Paints everything that isn't painted yet, cut faces and all. While some are picked, the rest are faint. Nothing changes hands if nothing has changed. */
  lay(picked: string[] | null, planes: THREE.Plane[] | null) {
    this.planes = planes; this.extra.visible = true; for (const [m, h] of this.was) if (!m.parent) { h.own.dispose(); this.was.delete(m); }
    for (const s of this.skins) { const how: How = !picked ? 0 : picked.includes(s.type) ? 1 : 2; for (const c of s.meshes()) { const m = c as THREE.Mesh; if (!m.isMesh) continue; if (!this.was.has(m)) { const own = m.material as THREE.Material; this.was.set(m, { mats: s.mats, at: s.mats.indexOf(own), own }); } m.material = this.coat(s, how, !!m.userData.sawn); } }
  }
  private coat(s: Skin, how: How, sawn: boolean): THREE.Material {
    const plain = this.w ? (this.mute.has(s.key) ? GREY : null) : this.tints?.get(s.key) ?? GREY, id = `${plain ?? `@${s.id}`} ${how}${sawn ? " cut" : ""}`; let m = this.coats.get(id);
    if (!m) { m = new THREE.MeshStandardMaterial({ roughness: 0.7, ...(plain ? { color: plain } : {}), ...(how ? { transparent: true } : {}), ...(how === 2 ? { opacity: 0.09, depthWrite: false } : {}), ...(sawn ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } : {}) }); m.clipShadows = true; if (plain) level(madeOf(m, this.all, { key: "field-plain" })); else this.read(m, s.home); this.coats.set(id, m); }
    m.clippingPlanes = sawn ? null : this.planes; return m;
  }
  /** Makes a paint that looks its colour up by where on the machine it is. */
  private read(m: THREE.MeshStandardMaterial, home: THREE.Matrix4) {
    const own = { ...this.own, uHome: { value: home } }; madeOf(m, this.all, { key: "field", own, vars: "varying vec3 vPart;", vertexVars: "uniform mat4 uHome;", vertex: "vPart = (uHome * vec4(position, 1.)).xyz;", vars2: `uniform highp sampler3D uField; uniform vec3 uLow, uSpan, uHalf, uGrey, uRed; uniform float uTwo, uOver; ${PAINT}`,
      // Thin lines go round at every tenth, like the heights on a map, and one at none at all.
      color: "{ vec2 s = texture(uField, (vPart - uLow) * uSpan + uHalf).rg; float v = s.r / max(s.g, 1e-6), t = v * (uTwo > .5 ? 5. : 10.), w = max(fwidth(t), 1e-4), ring = (1. - smoothstep(.6, 1.6, abs(fract(t - .5) - .5) / w)) * step(.5, abs(t)) * step(abs(t), 10.5) * (1. - smoothstep(.12, .4, w)); diffuseColor.rgb = mix(uGrey, (v > uOver ? uRed : ramp(v) * (1. - .22 * ring)), smoothstep(1e-5, 1e-4, s.g)); }" });
    // The words of the shader are the same for every part, so they're only put together once.
    const make = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (this.text) { Object.assign(s.uniforms, this.all, own); s.vertexShader = this.text.v; s.fragmentShader = this.text.f; return; } make.call(m, s, r); evened(s); this.text = { v: s.vertexShader, f: s.fragmentShader }; };
  }
  /** Streaks along the way the air goes. They're pale, because the colours are the skin's. */
  private blown({ at, n, step, lo, hi, v }: NonNullable<Whole["streams"]>): Breeze {
    // The streaks' tubes need to know which way is across, and work that out from which way is up. Air that comes straight down is turned on its side first and turned back after.
    let side = 0, down = 0; for (let k = 0, p = 0; k < n.length; p += n[k++]) { const a = p * 4, z = (p + n[k] - 1) * 4; side += Math.hypot(at[z] - at[a], at[z + 1] - at[a + 1]); down += Math.abs(at[z + 2] - at[a + 2]); }
    const tip = down > side, pts = tip ? Float32Array.from(at, (_, i) => (i % 4 === 3 ? at[i] : at[i - (i % 4) + [2, 0, 1][i % 4]])) : at, g = new THREE.Group(); if (tip) { g.matrix.set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1); g.matrixAutoUpdate = false; }
    const { at: l, n: some } = smoothed(pts, n), size = Math.hypot(...this.b.hi.map((q, k) => q - this.b.lo[k])), out = new Breeze({ lines: { at: l, n: some, step: step / 1000 / v }, speed: { lo, hi }, press: { lo: 0, hi: 1 }, v, size: size * THIN } as unknown as ConstructorParameters<typeof Breeze>[0], "speed", new Map(), g, this.all, [0, 0, 0], this.still); g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined, u = m?.uniforms; if (!m || !u?.uPlain) return; u.uPlain.value = 1; u.uLong.value /= THIN; const [lo, hi] = [this.b.lo, this.b.hi].map((c, s) => new THREE.Vector3(...c).addScalar((s ? 0.04 : -0.04) * size).divideScalar(1000)); lo.z = (this.b.lo[2] + size * 0.012) / 1000; Object.assign(u, { tNear: this.all.tNear, uLo: { value: lo }, uHi: { value: hi }, uRoot: { value: this.root.position } });
      // They're faint, and fainter still where they cross in front of the machine, so its colours can be read through them.
      m.vertexShader = after(m.vertexShader, "varying vec3 vAt; varying float vDeep;", "vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vDeep = -(viewMatrix * w).z;"); m.fragmentShader = after(m.fragmentShader, "uniform highp sampler2D tNear; uniform vec3 uLo, uHi, uRoot; varying vec3 vAt; varying float vDeep;", "float b = texelFetch(tNear, ivec2(gl_FragCoord.xy) / 2, 0).b; vec3 q = cameraPosition + (vAt - cameraPosition) * (b / max(vDeep, 1e-4)) - uRoot; bool on = b > vDeep && all(greaterThan(q, uLo)) && all(lessThan(q, uHi)); gl_FragColor.a *= on ? .16 : .36;"); });
    this.extra.add(g); return out;
  }
  /** Moves the air on. Says whether anything has changed. */
  tick(dt: number): boolean { return !!this.breeze?.tick(dt); }
  /** Takes the streaks and the balloon away. */
  private bare() { this.breeze?.leave(); this.breeze = undefined; this.ball?.geometry.dispose(); this.ball?.material.dispose(); this.ball = undefined; this.extra.clear(); }
  /** Puts every part's own paint back for a moment. `lay` puts this on again. */
  lift() { this.extra.visible = false; for (const [m, h] of this.was) { if (m.parent) m.material = h.at < 0 ? h.own : h.mats[h.at]; else h.own.dispose(); } this.was.clear(); }
  /** Takes it all off again. */
  leave() { this.bare(); this.lift(); for (const m of this.coats.values()) m.dispose(); this.coats.clear(); this.own.uField.value?.dispose(); this.own.uField.value = null; this.root.remove(this.extra); }
}

/** How thick the streaks are, against the ones a plane has in the wind tunnel. */ const THIN = 0.6;
/** Puts more on the end of a shader's own work. */
const after = (s: string, vars: string, more: string) => (s.includes("void main()") ? `${vars}\n${s.replace("void main()", "void first()")}\nvoid main() { first(); ${more} }` : s);
/** The streams with the corners taken off that the little cubes leave in them, and never so many that they hide the machine. */
function smoothed(at: Float32Array, n: number[]): { at: Float32Array; n: number[] } {
  const out: number[] = [], some: number[] = [], each = Math.ceil(n.length / 160); for (let k = 0, p = 0; k < n.length; p += n[k++]) { if (k % each) continue; let l = at.slice(p * 4, (p + n[k]) * 4); for (let pass = 0; pass < 4; pass++) { const was = l; l = was.slice(); for (let i = 4; i < l.length - 4; i++) l[i] = (was[i - 4] + 2 * was[i] + was[i + 4]) / 4; } for (const v of l) out.push(v); some.push(n[k]); } return { at: Float32Array.from(out), n: some };
}

/** A see-through balloon, further out where more of it goes that way. It's clear glass: the colours are for the parts, and stand for something else. */
function balloon({ at, down, round, far, most }: NonNullable<Whole["ball"]>, R: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const rows = down + 1, pos = new Float32Array(rows * round * 3), tri: number[] = []; for (let i = 0; i < rows; i++) for (let j = 0; j < round; j++) { const q = i * round + j, a = (i / down) * Math.PI, c = (j / round) * 2 * Math.PI, k = clamp(far[q] / Math.max(1e-30, most), 0, 1), r = (k * R) / 1000; pos[q * 3] = r * Math.sin(a) * Math.cos(c); pos[q * 3 + 1] = r * Math.sin(a) * Math.sin(c); pos[q * 3 + 2] = r * Math.cos(a); if (i < down) { const e = i * round + ((j + 1) % round); tri.push(q, q + round, e, e, q + round, e + round); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(tri); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: false, vertexShader: "varying vec3 vN, vTo, vAt; void main() { vAt = position; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vTo = -p.xyz; gl_Position = projectionMatrix * p; }",
    // Lines run round it and over it every 30 degrees, so its shape can be read.
    fragmentShader: "varying vec3 vN, vTo, vAt; float line(float a) { float d = fwidth(a); return d > .3 ? 0. : 1. - smoothstep(.6, 1.6, abs(fract(a + .5) - .5) / max(d, 1e-5)); } void main() { float f = 1. - abs(dot(normalize(vN), normalize(vTo))); vec3 u = normalize(vAt); float l = max(line(acos(clamp(u.z, -1., 1.)) / .5235988), abs(u.z) < .985 ? line(atan(u.y, u.x) / .5235988) : 0.); gl_FragColor = vec4(vec3(.8, .9, 1.) / .42, clamp(.035 + .34 * f * f * f + .13 * l, 0., .5)); }" });
  const mesh = new THREE.Mesh(g, m); mesh.position.set(at[0] / 1000, at[1] / 1000, at[2] / 1000); mesh.renderOrder = 6; mesh.userData.unseen = true; return mesh;
}
