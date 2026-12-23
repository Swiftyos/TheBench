// What each material looks like up close. Every pattern is worked out in three dimensions from where a point is inside the part, so wood shows end grain where it was sawn across, plywood shows its layers on the edge, and nothing needs a picture file.
import { STUFF, type Mat } from "../machine/stuff";
import type { Shine } from "../machine/model";

export const KIND = { plain: 0, print: 1, wood: 2, ply: 3, speck: 4, metal: 5, rubber: 6, carbon: 7, weave: 8, fuzz: 9, hide: 10, stone: 11, paper: 12, food: 13, glow: 14, wax: 15, glass: 16, floor: 17, ridge: 18, foam: 19 } as const;
export type Surface = {
  kind: number; /** 0 is a mirror, 1 is chalk. */ rough: number; metal?: number; /** Clear layer on top: varnish, lacquer, a lens. */ coat?: number; /** Soft glow at the edges, from fibres standing up. */ sheen?: number; /** Lets this share of light straight through. */ pass?: number;
  /** Three numbers whose meaning depends on the kind. */ a?: number; b?: number; c?: number; /** The colour it is by itself, when that's better known than the drawing's: metals, mostly. */ own?: [number, number, number];
};
const metal = (rough: number, own?: [number, number, number], a = 1): Surface => ({ kind: KIND.metal, rough, metal: 1, own, a }), wood = (ring: number, late: number, pores: number, rough = 0.5, coat = 0): Surface => ({ kind: KIND.wood, rough, a: ring, b: late, c: pores, coat });
const PLAIN: Surface = { kind: KIND.plain, rough: 0.44 };
/** By material. */
export const LOOKS: Partial<Record<Mat, Surface>> & Record<string, Surface | undefined> = {
  pla: { kind: KIND.print, rough: 0.4 }, petg: { kind: KIND.print, rough: 0.3 }, asa: { kind: KIND.print, rough: 0.52 }, nylon: { kind: KIND.print, rough: 0.66 }, lwpla: { kind: KIND.print, rough: 0.72 }, tpu: { kind: KIND.print, rough: 0.58 },
  ply: { kind: KIND.ply, rough: 0.52, a: 1.4 }, mdf: { kind: KIND.speck, rough: 0.78, a: 1.6, b: 0.1 }, cork: { kind: KIND.speck, rough: 0.9, a: 0.28, b: 0.55 }, pine: wood(3.4, 0.5, 0), oak: wood(2.6, 0.34, 1, 0.48, 0.15), walnut: wood(3.2, 0.5, 0.7, 0.44, 0.2), bamboo: wood(1.4, 0.3, 0.8, 0.4, 0.2), balsa: wood(5, 0.14, 0.3, 0.7), softwood: wood(4.6, 0.55, 0, 0.68), cedar: wood(2.4, 0.5, 0, 0.62),
  al: metal(0.27, [0.89, 0.9, 0.91]), extrusion: metal(0.36, [0.8, 0.81, 0.83], 0.6), steel: metal(0.4), stainless: metal(0.24, [0.67, 0.66, 0.64]), copper: metal(0.26, [0.93, 0.6, 0.46]), brass: metal(0.25, [0.87, 0.71, 0.36]),
  carbon: { kind: KIND.carbon, rough: 0.34, coat: 1, a: 2 }, carbontube: { kind: KIND.carbon, rough: 0.34, coat: 1, a: 1.6 }, epp: { kind: KIND.foam, rough: 0.82, a: 0.35 }, sheeted: { kind: KIND.paper, rough: 0.7 }, eva: { kind: KIND.foam, rough: 0.86, a: 1.8 },
  acrylic: { kind: KIND.glass, rough: 0.02, a: 1.49 }, poly: { kind: KIND.glass, rough: 0.03, a: 1.58 }, glass: { kind: KIND.glass, rough: 0.0, a: 1.52 }, resin: { kind: KIND.glass, rough: 0.05, a: 1.55 }, hdpe: { kind: KIND.plain, rough: 0.56 }, pvc: { kind: KIND.plain, rough: 0.3 },
  nylonskirt: { kind: KIND.weave, rough: 0.6, sheen: 0.4, a: 3 }, canvas: { kind: KIND.weave, rough: 0.92, sheen: 0.35, a: 1.6 }, cotton: { kind: KIND.weave, rough: 0.94, sheen: 0.45, a: 2.6 }, felt: { kind: KIND.fuzz, rough: 0.98, sheen: 0.7, a: 1 }, fleece: { kind: KIND.fuzz, rough: 1, sheen: 1, a: 0.45 }, yarn: { kind: KIND.fuzz, rough: 0.98, sheen: 0.8, a: 1.4 }, rope: { kind: KIND.fuzz, rough: 0.9, sheen: 0.4, a: 1.2 }, leather: { kind: KIND.hide, rough: 0.5, a: 0.55 },
  clay: { kind: KIND.stone, rough: 0.7, a: 0.5, b: 0.12 }, concrete: { kind: KIND.stone, rough: 0.88, a: 0.18, b: 0.5 }, plaster: { kind: KIND.stone, rough: 0.9, a: 0.3, b: 0.12 }, firebrick: { kind: KIND.stone, rough: 0.95, a: 0.4, b: 0.5 }, stone: { kind: KIND.stone, rough: 0.8, a: 0.12, b: 0.8 },
  cardboard: { kind: KIND.ridge, rough: 0.86, a: 0.15 }, card: { kind: KIND.paper, rough: 0.72 }, paper: { kind: KIND.paper, rough: 0.82 }, mache: { kind: KIND.paper, rough: 0.88, b: 1 }, wax: { kind: KIND.wax, rough: 0.38 }, soap: { kind: KIND.wax, rough: 0.42 }, rubber: { kind: KIND.rubber, rough: 0.78 }, bread: { kind: KIND.food, rough: 0.62, a: 0.16, b: 1 }, food: { kind: KIND.food, rough: 0.46, a: 0.12, b: 0.3 },
};
/** By how a detail or a bought part shines, when nobody has said what it's made of. */
const SHINES: Record<Shine, Surface> = { plain: PLAIN, metal: metal(0.24, undefined, 0.35), wood: wood(3.2, 0.4, 0.3), rubber: { kind: KIND.rubber, rough: 0.8 }, carbon: { kind: KIND.carbon, rough: 0.34, coat: 1, a: 2 }, cloth: { kind: KIND.weave, rough: 0.94, sheen: 0.4, a: 1.8 }, glass: { kind: KIND.plain, rough: 0.16, coat: 1, pass: 0.24 }, clear: { kind: KIND.glass, rough: 0, a: 1.5 }, glow: { kind: KIND.glow, rough: 0.4 } };
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), apart = (a: string, b: string) => { if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return 0; const p = rgb(a), q = rgb(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
const PAINTED: Surface = { kind: KIND.plain, rough: 0.46, a: 1 }, LENS: Surface = { kind: KIND.plain, rough: 0.22, coat: 1 };
/** Wood in a colour no tree grows in has been painted, and metal in one no metal comes in has been anodised or sprayed. */
export function surfaceOf(mat: string | undefined, shine: Shine | undefined, main: boolean, color = "", lamp = false): Surface {
  if (lamp) return LENS; const s = main && mat ? LOOKS[mat] : undefined; if (!s) return SHINES[shine ?? "plain"]; const far = apart(color, STUFF[mat as Mat]?.color ?? "");
  if (far > 0.42 && (s.kind === KIND.wood || s.kind === KIND.ply || s.kind === KIND.speck)) return PAINTED; if (far > 0.3 && s.own) return { ...s, own: undefined, rough: Math.max(0.34, s.rough), a: 0.5 }; return s;
}

/** Everything the drawing code needs about one piece of surface, as six groups of four numbers. */
export type Paint = { color: [number, number, number]; s: Surface; /** Size of the piece, mm: its grain runs along the longest side and its layers across the thinnest. */ size: [number, number, number]; mid: [number, number, number]; seed: number };
/** Bright screens show colours no real plastic has, so the brightest and purest are brought down to what a pigment can do. */
export function pigment(c: [number, number, number], s: Surface): [number, number, number] {
  if (s.own) return s.own; const [r, g, b] = c, l = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (s.metal) { const top = Math.max(r, g, b, 1e-4), k = Math.min(1.7, 0.96 / top); return [r * k, g * k, b * k]; } if (s.kind === KIND.glow || s.kind === KIND.glass) return c;
  const k = 0.94; return [r, g, b].map((v) => Math.min(0.83, (l + (v - l) * k) * 0.9 + 0.004)) as [number, number, number];
}

/** Shared by the live view and the photograph, so the two agree. `p` is where the point is in the part, in millimetres; `px` is how many of them one dot on the screen covers. */
export const SURFACE = /* glsl */ `
struct Skin { vec3 c; float rough; float metal; float coat; float sheen; };
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float hash3(ivec3 p) { return float(pcg(uint(p.x) * 73856093u ^ uint(p.y) * 19349663u ^ uint(p.z) * 83492791u)) * (1. / 4294967296.); }
float hash1(float x) { return hash3(ivec3(int(floor(x)), 7, 3)); }
float lumpy(vec3 p) { vec3 f = floor(p); ivec3 i = ivec3(f); f = p - f; f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + ivec3(1, 0, 0)), f.x), mix(hash3(i + ivec3(0, 1, 0)), hash3(i + ivec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + ivec3(0, 0, 1)), hash3(i + ivec3(1, 0, 1)), f.x), mix(hash3(i + ivec3(0, 1, 1)), hash3(i + ivec3(1, 1, 1)), f.x), f.y), f.z); }
float wavy(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash1(i), hash1(i + 1.), f); }
/* How much of a pattern with f repeats a millimetre can be seen from here. */
float see(float f, float px) { return 1. - smoothstep(.22, .7, f * px); }
/* Lines as fine as f to the millimetre, or as fine as the screen can show, without swimming as you zoom. */
float fine(float x, float f, float px, float seed) { float g = log2(min(f, .42 / px)), k = floor(g), a = exp2(k); return mix(wavy(x * a + seed), wavy(x * a * 2. + seed * 1.7), g - k); }
float fbm(vec3 p, float f, float px) { float s = 0., w = .5, t = 0.; for (int i = 0; i < 4; i++) { float k = see(f, px); s += w * (lumpy(p * f) - .5) * k; t += w; f *= 2.1; w *= .5; p = p.yzx + 3.7; } return s / t; }
/* Distance to the middle of the nearest pebble, and to the crack between it and the next. */
vec2 pebble(vec3 p) { ivec3 c = ivec3(floor(p)); float a = 9., b = 9.; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec3 q = c + ivec3(i, j, k); vec3 o = vec3(q) + vec3(hash3(q), hash3(q + 91), hash3(q - 57)) - p; float d = dot(o, o); if (d < a) { b = a; a = d; } else b = min(b, d); } return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
vec3 pick(vec3 v, int i) { return i == 0 ? v : i == 1 ? v.yzx : v.zxy; }
int widest(vec3 s) { return s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; }
int slimmest(vec3 s) { return s.x <= s.y && s.x <= s.z ? 0 : s.y <= s.z ? 1 : 2; }
/* q.x runs along the tree. Gives how late in its year the wood grew, 0 to 1. */
float rings(vec3 q, float ring, float seed, float px) {
  vec2 c = vec2(cos(seed * 6.28), sin(seed * 6.28)) * (24. + 70. * fract(seed * 7.3)), r = q.yz - c; r += (vec2(lumpy(vec3(q.x * .004, seed * 9., 1.)), lumpy(vec3(q.x * .004, seed * 9., 5.))) - .5) * 26. + (vec2(lumpy(q * vec3(.012, .05, .05) + seed), lumpy(q * vec3(.012, .05, .05) + seed + 8.)) - .5) * 5.;
  float d = length(r) / ring, y = floor(d), wide = .75 + .5 * hash1(y + seed * 40.), f = fract(d); f = pow(f, wide); float w = px / ring; return mix(smoothstep(.35, .9, f) * (1. - smoothstep(.93, 1., f)), .32, smoothstep(.35, 1., w));
}
Skin skin(int kind, vec3 base, vec4 k /* rough, a, b, c */, vec3 size, float seed, vec3 p, vec3 n, float px, vec3 lift /* metal, coat, sheen */) {
  Skin s = Skin(base, k.x, lift.x, lift.y, lift.z); float a = k.y, b = k.z, c = k.w;
  if (kind == ${KIND.print}) { float up = abs(n.z), wall = 1. - smoothstep(.75, .97, up), l = fine(p.z, 5., px, seed * 90.) - .5, r = fine(dot(p.xy, vec2(.7071)) , 2.4, px, seed * 30.) - .5; s.c *= 1. + (l * .085 * wall + r * .045 * (1. - wall)) + .05 * fbm(p + seed * 50., .12, px); s.rough = clamp(k.x + l * .1 * wall + r * .06, .12, 1.); }
  else if (kind == ${KIND.wood}) {
    vec3 q = pick(p, widest(size)) + vec3(seed * 311., 0., 0.); float late = rings(q, a, seed, px), across = abs(pick(n, widest(size)).x), streak = fbm(q * vec3(.03, 1., 1.), 1.1, px), hair = fbm(q * vec3(.02, 1., 1.), 4., px), pore = smoothstep(.66, .8, lumpy(q * vec3(.22, 5., 5.))) * see(4., px) * c;
    s.c *= mix(vec3(1.09, 1.07, 1.03), vec3(.62, .5, .38), late * b) * (1. + streak * .34 + hair * .2) * (1. - .42 * pore) * mix(1., .72, across * .8) * (.93 + .14 * fract(seed * 13.7)); s.c = mix(s.c, s.c * vec3(1.03, .97, .9), lumpy(q * vec3(.004, .03, .03))); s.rough = clamp(k.x + .12 * (hair + streak) - .06 * late + .25 * across + .2 * pore, .2, 1.); }
  else if (kind == ${KIND.ply}) {
    int thin = slimmest(size); vec3 q = pick(p, thin), m = pick(n, thin), z = pick(size, thin); float t = q.x + z.x * .5, lay = floor(t / a), odd = mod(lay, 2.), edge = 1. - smoothstep(.5, .8, abs(m.x)); vec3 g = z.y >= z.z ? q.yzx : q.zyx; g.x += seed * 200.;
    float face = fbm(g * vec3(.02, .22, .22), 1., px) * .8 + fbm(g * vec3(.012, 1., 1.), 1.6, px) * .7 + (lumpy(g * vec3(.006, .05, .05)) - .5) * .5; float line = 1. - .55 * (1. - smoothstep(0., .16, min(fract(t / a), 1. - fract(t / a)))) * see(1. / a, px * .5); float dots = fbm(q * vec3(1., 3., 3.), 1.4, px);
    s.c *= mix(1. + face * .3, mix(1.02 + dots * .35, .66 + dots * .5, odd * see(.5 / a, px)) * line, edge); s.rough = mix(k.x + face * .1, .86, edge); }
  else if (kind == ${KIND.speck}) { vec2 v = pebble(p * a * mix(1., .4, smoothstep(.3, 1.4, a * px))); float g = hash3(ivec3(floor(p * a * 1.7))) - .5; s.c *= 1. + b * ((.45 - v.x) * .9 - (1. - smoothstep(0., .16, v.y)) * .5 * see(a, px)) + g * .1 * see(a * 1.7, px) + .08 * fbm(p, .08, px); }
  else if (kind == ${KIND.metal}) { vec3 q = pick(p, widest(size)); float brush = fine(q.y * 1.3 + q.z * .9 + lumpy(q * .02) * .5, 9., px, seed * 70.) - .5, smear = fbm(p + seed * 9., .035, px); s.rough = clamp(k.x + (brush * .08 + smear * .13) * a, .05, 1.); s.c *= 1. + brush * .035 * a + smear * .04; }
  else if (kind == ${KIND.rubber}) { s.c *= 1. + .35 * fbm(p, .5, px); s.rough = clamp(k.x + .22 * fbm(p, .22, px), .3, 1.); }
  else if (kind == ${KIND.carbon}) { vec3 m = abs(n); vec2 u = (m.z >= m.x && m.z >= m.y ? p.xy : m.y >= m.x ? p.xz : p.yz) / a; float i = floor(u.x), j = floor(u.y), over = mod(i + j, 4.) < 2. ? 1. : 0., seen = see(1. / a, px * .6); vec2 f = fract(u) - .5; float bow = over > .5 ? f.x : f.y, thread = fine(over > .5 ? u.x * a : u.y * a, 7., px, 3.) - .5; s.c = mix(vec3(.018), mix(vec3(.012), vec3(.05), over) * (1. - 2.2 * bow * bow) * (1. + thread * .8), seen); s.rough = mix(.36, over > .5 ? .3 : .42, seen); }
  else if (kind == ${KIND.weave}) { vec3 m = abs(n); vec2 u = (m.z >= m.x && m.z >= m.y ? p.xy : m.y >= m.x ? p.xz : p.yz) * a, f = fract(u) - .5; float over = mod(floor(u.x) + floor(u.y), 2.), seen = see(a, px * .7), rib = 1. - 2.4 * (over > .5 ? f.x * f.x : f.y * f.y); s.c *= mix(1., .72 + .38 * rib, seen) * (1. + .13 * (fine(u.x, 1., px * a, 2.) + fine(u.y, 1., px * a, 9.) - 1.) + .1 * fbm(p, .06, px)); }
  else if (kind == ${KIND.fuzz}) { float t = fbm(p + 2. * fbm(p, a * .4, px), a, px); s.c *= 1. + .62 * t + .14 * fbm(p, .07, px); }
  else if (kind == ${KIND.hide}) { vec2 v = pebble(p * a * mix(1.6, .7, smoothstep(.1, .6, px))); s.c *= 1. - .34 * (1. - smoothstep(0., .22, v.y)) * see(a, px * .7) + .26 * fbm(p, .03, px); s.rough = clamp(k.x + .3 * (1. - smoothstep(0., .25, v.y)) * see(a, px) + .2 * fbm(p, .06, px), .25, 1.); }
  else if (kind == ${KIND.stone}) { float t = fbm(p + seed * 60., a, px), u = fbm(p + 9., a * .13, px), hole = smoothstep(.76, .84, lumpy(p * a * 1.9)) * b * see(a * 1.9, px); s.c *= (1. + t * (.18 + .4 * b) + u * .28) * (1. - .45 * hole); s.rough = clamp(k.x + .1 * t, .4, 1.); }
  else if (kind == ${KIND.paper}) s.c *= 1. + .09 * fbm(p, 1.8, px) + .05 * fbm(p, .05, px) + b * .22 * fbm(p, .07, px);
  else if (kind == ${KIND.ridge}) { int thin = slimmest(size); vec3 q = pick(p, thin), m = pick(n, thin); float edge = 1. - smoothstep(.5, .8, abs(m.x)), wave = sin(q.y * 6.2832 * a) * .5 + .5; s.c *= mix(1. + .055 * (wave - .5) * see(a, px) + .1 * fbm(p, .5, px), mix(.7, .42 + .6 * smoothstep(.0, .5, abs(q.x - (wave - .5) * pick(size, thin).x * .8)), see(a, px)), edge); }
  else if (kind == ${KIND.food}) { float t = fbm(p + seed * 30., a, px), u = fbm(p, a * 5., px); s.c *= mix(vec3(1. + t * .2 + u * .16), mix(vec3(1.25, 1.2, 1.1), vec3(.5, .36, .24), clamp(.42 - t * 1.3 - u * .7 - .25 * n.z, 0., 1.)), b * .75); s.rough = clamp(k.x + t * .3, .2, 1.); }
  else if (kind == ${KIND.wax}) s.c *= 1. + .05 * fbm(p, .08, px);
  else if (kind == ${KIND.foam}) { vec2 v = pebble(p * a); s.c *= 1. - .2 * (1. - smoothstep(0., .14, v.y)) * see(a, px * .7) + .06 * (hash3(ivec3(floor(p * a))) - .5) * see(a, px); }
  else if (kind == ${KIND.plain}) { s.rough = clamp(k.x + .1 * fbm(p, .05, px), .03, 1.); s.c *= 1. + .03 * fbm(p, .04, px); }
  s.c = clamp(s.c, 0., 1.); return s;
}
/* How far a point stands proud of the surface, mm: enough to catch the light. */
float relief(int kind, vec4 k, vec3 size, float seed, vec3 p, vec3 n, float px) {
  float a = k.y, b = k.z;
  if (kind == ${KIND.print}) { float wall = 1. - smoothstep(.75, .97, abs(n.z)), l = see(5., px); return wall * (.016 * l * abs(sin(p.z * 15.708)) + .02 * min(px, 1.) * (1. - l) * fine(p.z, 5., px, seed * 90.)) + (1. - wall) * .008 * see(2.4, px) * abs(sin(dot(p.xy, vec2(.7071)) * 7.48)); }
  if (kind == ${KIND.wood}) { vec3 q = pick(p, widest(size)) + vec3(seed * 311., 0., 0.); return .03 * fbm(q * vec3(.03, 1., 1.), 1.6, px) - .05 * k.w * smoothstep(.66, .8, lumpy(q * vec3(.22, 5., 5.))) * see(4., px); }
  if (kind == ${KIND.ply}) return .02 * fbm(pick(p, widest(size)) * vec3(.03, 1., 1.), 1.6, px);
  if (kind == ${KIND.metal}) { vec3 q = pick(p, widest(size)); return .0045 * a * min(px * 3., 1.) * fine(q.y * 1.3 + q.z * .9 + lumpy(q * .02) * .5, 9., px, seed * 70.); }
  if (kind == ${KIND.rubber}) return .06 * fbm(p, .9, px);
  if (kind == ${KIND.carbon}) { vec3 m = abs(n); vec2 u = (m.z >= m.x && m.z >= m.y ? p.xy : m.y >= m.x ? p.xz : p.yz) / a, f = fract(u) - .5; float t = mod(floor(u.x) + floor(u.y), 4.) < 2. ? f.x : f.y; return -.45 * a * .28 * t * t * see(1. / a, px * .6); }
  if (kind == ${KIND.weave}) { vec3 m = abs(n); vec2 u = (m.z >= m.x && m.z >= m.y ? p.xy : m.y >= m.x ? p.xz : p.yz) * a, f = fract(u) - .5; float o = mod(floor(u.x) + floor(u.y), 2.); return -.5 / a * (o > .5 ? f.x * f.x : f.y * f.y) * see(a, px * .7) + .12 * fbm(p, .09, px); }
  if (kind == ${KIND.fuzz}) return .45 / a * fbm(p, a, px);
  if (kind == ${KIND.hide}) { vec2 v = pebble(p * a * mix(1.6, .7, smoothstep(.1, .6, px))); return .14 * smoothstep(0., .3, v.y) * see(a, px * .7) + .3 * fbm(p, .05, px); }
  if (kind == ${KIND.stone}) return .28 / max(a, .1) * .1 * b * fbm(p + seed * 60., a * 1.6, px) * 6. + .05 * fbm(p, .6, px);
  if (kind == ${KIND.paper}) return .02 * fbm(p, 1.4, px) + b * 1.6 * fbm(p, .06, px);
  if (kind == ${KIND.food}) return .9 * fbm(p + seed * 30., a, px) + .22 * fbm(p, a * 5., px);
  if (kind == ${KIND.foam}) return .12 / a * smoothstep(0., .25, pebble(p * a).y) * see(a, px * .7);
  if (kind == ${KIND.speck}) return .1 / a * b * fbm(p, a, px);
  if (kind == ${KIND.wax}) return .25 * fbm(p, .06, px);
  if (kind == ${KIND.plain}) return .006 * fbm(p, .7, px);
  return 0.;
}
/* The way the surface faces once its own roughness is counted. */
vec3 bumped(int kind, vec4 k, vec3 size, float seed, vec3 p, vec3 n, float px) { if (kind == ${KIND.glow} || kind == ${KIND.glass} || kind == ${KIND.floor}) return n; float e = max(px * .6, .015), h = relief(kind, k, size, seed, p, n, px); vec3 g = vec3(relief(kind, k, size, seed, p + vec3(e, 0., 0.), n, px), relief(kind, k, size, seed, p + vec3(0., e, 0.), n, px), relief(kind, k, size, seed, p + vec3(0., 0., e), n, px)) - h; g /= e; g -= n * dot(g, n); float s = length(g); if (s > .8) g *= .8 / s; return normalize(n - g); }
/* The light on the ground falls away from the middle, so the eye stays on what's standing there. */
float pool(float r, float reach) { return mix(1., .24, smoothstep(.03, .4, r / reach)); }
/* A dark cutting mat, ruled off in squares. */
vec3 ruled(vec2 p, float px, float line, vec3 ground, out float rough) { vec2 q = abs(fract(p / line + .5) - .5) * line, r = abs(fract(p / (line * 5.) + .5) - .5) * line * 5.; float w = max(line * .008, px * .7), a = 1. - smoothstep(w * .4, w * 1.3, min(q.x, q.y)), b = 1. - smoothstep(w * .6, w * 1.7, min(r.x, r.y)), thin = clamp(line * .03 / px, 0., 1.), t = fbm(vec3(p, 0.), .9, px), u = fbm(vec3(p, 5.), .004, px); rough = .46 + .1 * t + .05 * u; return ground * (1. + .3 * t + .1 * u + (a * .55 + b * .85) * thin); }
/* A real edge is never quite sharp. Within r of one, the surface turns to meet the face on the other side. */
vec3 eased(vec3 n, vec3 d, vec3 a, vec3 b, vec3 c, float r) { vec3 k = clamp(1. - d / r, 0., 1.); k *= k * .5; return normalize(n * (1. - k.x - k.y - k.z) + a * k.x + b * k.y + c * k.z); }
`;
