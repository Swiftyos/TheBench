// What's underfoot where things are tested: turf, tarmac, boards, concrete, paving. Each is worked out from where a point is, so it never repeats and it's as sharp from a hand's breadth away as from across the field. Grass really stands up out of it. Metres, z up.
import * as THREE from "three";
import type { Ground } from "../machine/place";
import { AIR, GRAIN } from "./air";
import { GLOWING, madeOf, type Shared } from "./skin";

type U<T> = { value: T };
/** What's special about the ground in one place. */
export type Plot = {
  /** A plan of it. Red is how grassy, green how shaded by trees, blue how worn. */ tChart: U<THREE.Texture>; /** Middle of the plan, and one over its size. */ uChart: U<THREE.Vector4>;
  /** Heights, when it isn't flat: a corner, and one over the size. */ tLand: U<THREE.Texture | null>; uLand: U<THREE.Vector4>; uLandOn: U<number>;
  /** Mown in stripes: which way (x, y), how wide, how plain. */ uMow: U<THREE.Vector4>; /** How far out the farmland begins, and how far from the machine shadows are real ones. */ uOut: U<THREE.Vector2>; /** Where the machine is. */ uEye: U<THREE.Vector3>; /** The same, and how much it flattens: x, y, reach, wind from its propellers. */ uFoot: U<THREE.Vector4>;
};
export const plot = (): Plot => ({ tChart: { value: blank }, uChart: { value: new THREE.Vector4(0, 0, 0.01, 0.01) }, tLand: { value: null }, uLand: { value: new THREE.Vector4() }, uLandOn: { value: 0 }, uMow: { value: new THREE.Vector4(1, 0, 1, 0) }, uOut: { value: new THREE.Vector2(1e6, 10) }, uEye: { value: new THREE.Vector3() }, uFoot: { value: new THREE.Vector4() } });
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;

const PLOT = "uniform sampler2D tChart, tLand; uniform vec4 uChart, uLand, uMow, uFoot; uniform float uLandOn; uniform vec2 uOut; uniform vec3 uEye;";
/** Needs GRAIN and PLOT. The colour of turf from far off, which the blades standing in it share. */
const TURF = /* glsl */ `
vec3 turf(vec2 p, vec4 big, vec4 mid, vec4 small) {
  vec3 c = mix(vec3(.048, .104, .016), vec3(.128, .2, .034), smoothstep(.2, .85, big.x * .42 + mid.x * .36 + small.x * .24)); c = mix(c, vec3(.225, .205, .075), smoothstep(.6, .92, big.y * .55 + mid.y * .3 + small.y * .2) * .5); c = mix(c, vec3(.05, .125, .035), smoothstep(.62, .8, mid.z) * .6);
  if (uMow.w > 0.) { float s = sin(dot(p, uMow.xy) * 3.14159265 / uMow.z); c *= 1. + uMow.w * smoothstep(-.18, .18, s) - uMow.w * .5; } return c;
}`;
const SOIL = /* glsl */ `
struct Soil { vec3 c; float rough; vec2 slope; };
vec2 slopeOf(vec2 q, float e) { float a = grain(q).z; return vec2(grain(q + vec2(e, 0.)).z - a, grain(q + vec2(0., e)).z - a); }
float seen(float size, float px) { return 1. - smoothstep(.25, .9, px / size); }
/* A line this wide, never thinner than the screen can draw but fainter instead. */
float lineAt(float d, float wide, float px) { float w = max(wide, px * .9); return (1. - smoothstep(w * .5 - px * .5, w * .5 + px * .5, d)) * min(1., wide / w); }
Soil lawn(vec2 p, float px) { vec4 big = rough3(p * .034), mid = rough3(p * .37 + 5.), small = grain(p * 3.1), hair = grain(p * vec2(41., 47.)), h2 = grain(p.yx * 113.); vec3 c = turf(p, big, mid, small); c *= .74 + .34 * hair.x + .22 * (h2.x - .3); return Soil(c, .95, slopeOf(p * 34., .5) * .7 * seen(.05, px)); }
/* Loose stones: one to a square, some squares without. Its height is in x, which stone in y. */
vec2 pebble(vec2 p, float size) { vec2 q = p / size, i = floor(q); vec4 k = texelFetch(tNoise, ivec2(i) & 255, 0); vec2 w = fract(q) - .5 - (k.xy - .5) * .34; float a = k.z * 6.28; w = vec2(w.x * cos(a) + w.y * sin(a), w.y * cos(a) - w.x * sin(a)); float r = .13 + .17 * k.w; return vec2(k.w > .42 ? clamp(1. - length(w * vec2(1., 1.45)) / r, 0., 1.) : 0., k.y); }
Soil dirt(vec2 p, float px) {
  vec4 a = rough3(p * 2.3), b = rough3(p * 19.), c = grain(p * 150.); vec3 k = mix(vec3(.2, .15, .096), vec3(.092, .068, .044), smoothstep(.3, .72, a.x)) * (.6 + .55 * b.x) * (.68 + .64 * c.x); vec2 q = p + (b.xy - .5) * .012, e = vec2(.002, 0.), u = pebble(q, .055), v = pebble(q * mat2(.8, .6, -.6, .8) + 3., .024), s = u.x > 0. ? u : v; float size = u.x > 0. ? .055 : .024, on = smoothstep(.02, .22, s.x) * seen(size * .5, px);
  k *= 1. - .35 * smoothstep(0., .02, s.x) * (1. - on); k = mix(k, mix(vec3(.2, .185, .16), vec3(.31, .27, .215), s.y) * (.7 + .5 * c.y), on); vec2 bulge = u.x > 0. ? vec2(pebble(q + e, .055).x - u.x, pebble(q + e.yx, .055).x - u.x) : vec2(0.); return Soil(k, .95 - .2 * on, mix(slopeOf(p * 21., .5) * .5 * seen(.05, px) + slopeOf(p * 130., .5) * .7 * seen(.01, px), clamp(bulge * 3., -.8, .8), on));
}
/* Sand under the sea, combed into ripples by the waves, with bits of shell in it. */
Soil ripples(vec2 p, float px) {
  vec4 a = rough3(p * .31), b = rough3(p * 2.7), c = grain(p * 140.); vec2 q = p + (a.xy - .5) * 2.6 + (b.xy - .5) * .16; float w = sin(q.x * 27. + q.y * 5.), big = smoothstep(.3, .6, a.z) * seen(.1, px); vec3 k = mix(vec3(.5, .42, .29), vec3(.64, .57, .43), a.x) * (.78 + .3 * b.x) * (.82 + .34 * c.x); k *= 1. + .13 * w * big; vec2 s = pebble(p, .07); float on = smoothstep(.02, .3, s.x) * seen(.03, px) * step(.8, s.y); k = mix(k, vec3(.74, .7, .62), on);
  return Soil(k, .95, vec2(cos(q.x * 27. + q.y * 5.) * .34, .05) * big + slopeOf(p * 60., .5) * .3 * seen(.03, px));
}
Soil tarmac(vec2 p, float px, float worn) {
  vec4 big = rough3(p * .11 + 2.), mid = rough3(p * 1.3), chip = grain(p * 210.), c2 = grain(p * 118. + 9.); float base = .078 + .034 * (big.x - .5) + .022 * (mid.x - .5); vec3 c = vec3(base, base * 1.005, base * 1.03); c *= .7 + .6 * chip.x; c += vec3(.2, .19, .175) * smoothstep(.72, .95, c2.y) * (.2 + .4 * chip.y);
  /* Where it has been dug up and filled in, darker and smoother, with a sealed edge. */ vec2 q = p / vec2(11., 7.3), i = floor(q); vec4 k = texelFetch(tNoise, ivec2(i) & 255, 0); vec2 f = (fract(q) - .5) * vec2(11., 7.3), half_ = vec2(.8 + k.x * 2.4, .5 + k.y * 1.3), e = abs(f - (k.zw - .5) * 3.) - half_ + (mid.xy - .5) * .05; float in_ = max(e.x, e.y), mend = k.x > .72 ? 1. - smoothstep(-px, px, in_) : 0., seam = k.x > .72 ? lineAt(abs(in_), .035, px) : 0.; c = mix(c, c * .8, mend); c = mix(c, vec3(.021), seam * .7);
  /* Cracks, some of them filled with tar. */ vec2 w = p * .33 + (mid.xy - .5) * .24; float a = abs(rough3(w).y - .5), slim = a / .33 * .62, where = smoothstep(.62, .78, grain(p * .16 + 31.).w); float crack = lineAt(slim, .012, px) * where, tar = lineAt(abs(fract(p.x / 9.4 + (grain(vec2(p.y * .55, 3.)).x - .5) * .034 + (mid.z - .5) * .006) - .5) * 9.4, .035, px) * smoothstep(.45, .62, grain(vec2(floor(p.x / 9.4) * 7.7, p.y * .22)).x); c = mix(c, vec3(.016), crack * .6); c = mix(c, vec3(.02), tar * .75);
  float oil = smoothstep(.74, .92, grain(p * 2.1 + 51.).y) * smoothstep(.45, .7, mid.z); c *= 1. - .26 * oil; c = mix(c, vec3(.022, .022, .024), worn * .78);
  return Soil(c, clamp(.9 - .24 * tar - .16 * mend - .3 * worn - .2 * oil + .1 * (mid.y - .5), .4, 1.), slopeOf(p * 150., .5) * .85 * seen(.012, px) + slopeOf(p * 3.2, .3) * .03);
}
Soil slabs(vec2 p, float px) {
  vec2 q = p / 2.7, f = abs(fract(q) - .5) * 2.7, id = floor(q); vec4 k = texelFetch(tNoise, ivec2(id) & 255, 0), big = rough3(p * .5 + k.xy * 9.), mid = rough3(p * 4.7), fine_ = grain(p * 160.); float d = 1.35 - max(f.x, f.y), cut = lineAt(d, .006, px);
  float t = .37 + .045 * (k.x - .5) + .12 * (big.x - .5) + .06 * (mid.x - .5) + .05 * (fine_.x - .5); vec3 c = t * vec3(1.02, 1., .955); c *= 1. - .3 * smoothstep(.62, .82, big.y) * smoothstep(.4, .7, mid.y); float slim = abs(rough3(p * .42 + (mid.xy - .5) * .16 + 12.).w - .5) * 2.; c *= 1. - .45 * lineAt(slim, .0035, px) * smoothstep(.55, .66, grain(p * .19 + 5.).x); c = mix(c, vec3(.05), cut * .85); c *= 1. - .16 * (1. - smoothstep(0., .05, d)) * mid.z;
  /* Trowelled smooth, so it takes a soft shine that comes and goes. */ return Soil(c, clamp(.46 + .3 * (big.z - .4) + .18 * (mid.z - .5), .26, .9), slopeOf(p * 1.1, .4) * .012 + slopeOf(p * 70., .5) * .05 * seen(.03, px));
}
/* Long planks side by side. x runs along them. */
Soil planks(vec2 p, float px, float wide, float long_, vec3 pale, vec3 deep, float shine, float gap) {
  float row = floor(p.y / wide), sh = texelFetch(tNoise, ivec2(int(row) & 255, 11), 0).x, u = p.x / long_ + sh * 7., n = floor(u); vec4 k = texelFetch(tNoise, ivec2(int(n) & 255, int(row) & 255), 0); float v = (fract(p.y / wide) - .5) * wide, w = (fract(u) - .5) * long_, d = min(wide * .5 - abs(v), long_ * .5 - abs(w));
  /* The grain runs in long arches down the middle of some and straight along others. */ vec2 g = vec2(p.x + k.x * 60., v + (k.y - .5) * wide * 2.4); float sway = (grain(g * vec2(.9, 3.) + k.zw * 40.).x - .5) * .055 + (grain(g * vec2(2.7, 9.)).y - .5) * .012, r = (k.z > .45 ? length(vec2(g.x * .034, g.y * 1.)) : abs(g.y)) + sway, ring = r * mix(130., 210., k.w), late = .5 + .5 * sin(ring * 6.2832); late = mix(pow(late, 2.2), .33, smoothstep(.2, .7, px * 190.));
  float hair = grain(vec2(g.x * 6., g.y * 420.)).x, pore = smoothstep(.7, .86, grain(vec2(g.x * 17., g.y * 900.)).y) * seen(.002, px); vec3 c = mix(pale, deep, clamp(late * .5 + (k.x - .5) * .5 + (hair - .5) * .3, 0., 1.)); c *= .9 + .2 * k.y; c = mix(c, c * vec3(1.06, .95, .84), k.w * .6); c *= 1. - .34 * pore;
  /* A knot here and there. */ vec2 at_ = vec2((k.w - .5) * long_ * .8, (k.x - .5) * wide * .5); float kn = length((vec2(w, v) - at_) * vec2(.62, 1.)); if (k.z > (wide < .1 ? .955 : .74)) { float o = 1. - smoothstep(.004, .017, kn + (hair - .5) * .003); c = mix(c, deep * .42, o * .85); }
  float slot = lineAt(d, gap, px), soft_ = 1. - smoothstep(0., gap * 1.6 + px, d); c = mix(c, c * .2, slot); vec2 bev = abs(v) > wide * .5 - gap * 2. ? vec2(0., sign(v)) : vec2(0.); return Soil(c, clamp(shine + .16 * (hair - .5) + .1 * late + .3 * slot, .16, 1.), bev * .35 * soft_ * seen(gap * 2., px) + vec2(0., slopeOf(vec2(g.x * 6., g.y * 420.), .5).y) * .06 * seen(.004, px) + slopeOf(p * 1.7, .4) * .01);
}
Soil paving(vec2 p, float px) {
  vec2 size = vec2(.6, .4); float row = floor(p.y / size.y); p.x += mod(row, 2.) * .3; vec2 q = p / size, id = floor(q), f = (fract(q) - .5) * size; vec4 k = texelFetch(tNoise, ivec2(id) & 255, 0), mid = rough3(p * 3.1 + k.xy * 20.), fine_ = grain(p * 130.); vec2 e = size * .5 - abs(f) + (mid.xy - .5) * .006; float d = min(e.x, e.y), joint = 1. - smoothstep(.004 - px * .3, .007 + px * .7, d);
  vec3 c = mix(vec3(.34, .315, .27), vec3(.47, .42, .345), k.x) * (.82 + .25 * mid.x + .16 * (fine_.x - .5)); c = mix(c, vec3(.3, .285, .27), k.y * .4); c *= 1. - .25 * smoothstep(.6, .8, mid.z); vec3 sand = mix(vec3(.17, .145, .105), vec3(.06, .085, .03), smoothstep(.42, .7, rough3(p * 1.3 + 7.).x)); c = mix(c, sand, joint * .9);
  vec2 bev = (e.x < e.y ? vec2(sign(f.x), 0.) : vec2(0., sign(f.y))) * (1. - smoothstep(.004, .016, d)); return Soil(c, .82 - .1 * mid.y, bev * .5 * seen(.02, px) + (slopeOf(p * 26., .5) * .22 + slopeOf(p * 5., .4) * .06) * (1. - joint) * seen(.03, px));
}
Soil loops(vec2 p, float px) { vec2 q = p * 240.; vec4 k = grain(q), big = rough3(p * 2.); return Soil(vec3(.42, .385, .32) * (.62 + .6 * k.x) * (.9 + .2 * big.x), 1., slopeOf(q, .5) * .8 * seen(.005, px)); }
/* Farmland: fields of different crops, hedges between them, woods on the high ground. */
vec3 farm(vec2 p, float px, float high) {
  vec2 q = mat2(.94, .34, -.34, .94) * p; q += (grain(q * .0021).xy - .5) * 90.; float row = floor(q.y / 170.); q.x += texelFetch(tNoise, ivec2(int(row) & 255, 90), 0).x * 230.; vec2 id = vec2(floor(q.x / 240.), row), f = vec2(fract(q.x / 240.) * 240., fract(q.y / 170.) * 170.); vec4 k = texelFetch(tNoise, ivec2(id) & 255, 0);
  vec3 c = k.x < .34 ? vec3(.085, .155, .03) : k.x < .55 ? vec3(.12, .19, .045) : k.x < .74 ? vec3(.37, .295, .105) : k.x < .88 ? vec3(.21, .215, .075) : vec3(.17, .115, .07); c *= .86 + .28 * rough3(p * .02).x + .1 * (grain(p * .4).x - .5); float a = k.y * 3.14; c *= 1. + .07 * sin(dot(p, vec2(cos(a), sin(a))) * 1.05) * seen(3., px);
  float d = min(min(f.x, 240. - f.x), min(f.y, 170. - f.y)); c = mix(vec3(.022, .042, .013), c, smoothstep(1.2 + 2.4 * grain(p * .11).x, 4. + px, d)); return mix(c, vec3(.026, .05, .017) * (.6 + .8 * grain(p * .09).x), smoothstep(.45, .62, grain(p * .0042 + 8.).x * .72 + high * .5));
}`;
const LAY: Record<Ground, string> = {
  earth: "dirt(p, px)", sand: "ripples(p, px)",
  grass: "lawn(p, px)", tarmac: "tarmac(p, px, ch.b)", concrete: "slabs(p, px)", carpet: "loops(p, px)", tiles: "paving(p, px)",
  boards: "planks(p, px, .135, 1.7, vec3(.5, .33, .185), vec3(.29, .165, .078), .36, .0028)", bench: "planks(p, px, .043, .52, vec3(.56, .39, .225), vec3(.37, .22, .11), .5, .0008)",
};
/** Paint for the ground. `chart` is whether the plan of the place says where the grass is. */
export function soil(all: Shared, plot: Plot, kind: Ground, o: { /** Shore, mud and sand by how high it is above the water. */ shore?: boolean; /** Runs out into fields. */ land?: boolean; /** A road along x this far either side of the middle. */ road?: number; chart?: boolean } = {}): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, specularIntensity: kind === "grass" ? 0.35 : 1, side: THREE.FrontSide });
  return madeOf(m, all, { key: `soil-${kind}${o.shore ? "-shore" : ""}${o.land ? "-land" : ""}${o.road ? "-road" : ""}${o.chart ? "-chart" : ""}`, own: { ...plot, uRoad: { value: o.road ?? 0 } }, vars2: `${PLOT} uniform float uRoad;\n${TURF}\n${SOIL}\nSoil under; float shade = 1.;`,
    color: /* glsl */ `{ vec2 p = vWorld.xy; float px = max(length(dFdx(p)), length(dFdy(p))); vec2 cu = (p - uChart.xy) * uChart.zw + .5; vec3 ch = ${o.chart ? "texture(tChart, cu).rgb" : "vec3(0.)"}; under = ${LAY[kind]};
      ${o.road ? `{ float d = abs(p.y) + (rough3(p * 1.7).x - .5) * .5; float on = 1. - smoothstep(uRoad - .06, uRoad + .06 + px * .4, d); Soil r = tarmac(p, px, .55 * exp(-pow((abs(abs(p.y) - uRoad * .5) - .75) * 2.4, 2.))); float edge = smoothstep(uRoad - .3, uRoad, d) * on; r.c = mix(r.c, r.c * .8 + vec3(.05, .042, .03), edge); under.c = mix(mix(under.c, vec3(.13, .105, .07), exp(-max(0., d - uRoad) * 3.5) * .75), r.c, on); under.rough = mix(under.rough, r.rough, on); under.slope = mix(under.slope, r.slope, on); }` : ""}
      ${kind !== "grass" && o.chart ? `if (ch.r > .004) { float g = smoothstep(.34, .6, ch.r + (rough3(p * 2.3).x - .5) * .42); if (g > 0.) { Soil l = lawn(p, px); under.c = mix(under.c, mix(dirt(p, px).c, l.c, smoothstep(.4, .9, g)), g); under.rough = mix(under.rough, .95, g); under.slope = mix(under.slope, l.slope, g); } }` : ""}
      ${o.shore ? `{ float h = vWorld.z + (rough3(p * .9).x - .5) * .16; vec4 s = grain(p * 46.), t = rough3(p * 3.1); vec3 sand = vec3(.36, .295, .195) * (.72 + .4 * s.x) * (.82 + .3 * t.x), mud = vec3(.2, .172, .105) * (.6 + .7 * t.y); vec3 stone = vec3(.24, .225, .2) * (.6 + .8 * s.y); sand = mix(sand, stone, smoothstep(.56, .68, t.z)); float wet = 1. - smoothstep(.02, .14, h); vec3 low = mix(mud, sand, smoothstep(-1.5, -.2, h)) * mix(1., .56, wet); float g = smoothstep(.2, .42, h); under.c = mix(low, under.c, g); under.rough = mix(mix(.95, .38, wet * step(-.05, h)), under.rough, g); under.slope = mix(slopeOf(p * 38., .5) * .5 * seen(.04, px), under.slope, g); }` : ""}
      ${o.land ? "{ float r = length(p), go = smoothstep(uOut.x * .82, uOut.x * 1.25, r + (grain(p * .02).x - .5) * uOut.x * .3); if (go > 0.) under.c = mix(under.c, farm(p, px, smoothstep(12., 90., vWorld.z)), go); }" : ""}
      ${kind === "grass" && o.chart ? "{ float k = (1. - smoothstep(.1, .55, ch.r + (rough3(p * 5.).x - .5) * .4)) * smoothstep(.02, .3, ch.b); if (k > 0.) { Soil d = dirt(p, px); under.c = mix(under.c, d.c, k); under.slope = mix(under.slope, d.slope, k); } }" : ""}
      if (uDamp > 0.) { float pool = smoothstep(.5, .68, rough3(p * .7 + 11.).x) * uDamp; under.c *= mix(1., .6, uDamp); under.rough *= mix(1., .55, uDamp); under.rough = mix(under.rough, min(under.rough, .12), pool); under.slope *= 1. - .85 * pool; } shade = 1. - ch.g; diffuseColor.rgb = under.c; }`,
    rough: "under.rough", normal: "{ vec3 up = normalize(inverseTransformDirection(normal, viewMatrix) - vec3(under.slope, 0.)); normal = normalize((viewMatrix * vec4(up, 0.)).xyz); }",
    /* Shadows are only cast near the machine. Further off, the plan says where the trees shade it, and passing clouds do the rest. */
    light: `{ float off = smoothstep(uOut.y * .55, uOut.y * .85, distance(vWorld.xy, uEye.xy)); lit = min(lit, mix(1., shade, off)); shut *= mix(1., .72 + .28 * shade, off); ${o.land ? "lit *= 1. - .62 * uAir.z * smoothstep(.5, .72, rough3(vWorld.xy * .0031 + uWind * uTime * .006).x) * smoothstep(40., 160., distance(vWorld.xy, uEye.xy));" : ""} }` });
}

/** Grass that stands up, thickest near the machine. Every blade is one of a fixed bunch that's carried along with the view, but each always lands on the same spots, so none of them seem to move. */
export class Lawn {
  readonly group = new THREE.Group(); private rings: { mesh: THREE.Mesh; m: THREE.ShaderMaterial; tile: number; most: number }[] = []; private uTall: U<number>;
  constructor(private all: Shared, plot: Plot, o: { tall: number; /** Share of the full amount. */ much: number; shore?: boolean; road?: number }) {
    this.uTall = { value: o.tall }; const blade = new Float32Array([-0.5, 0, 0.5, 0, -0.42, 0.36, 0.42, 0.36, -0.27, 0.72, 0.27, 0.72, 0, 1]);
    /* How wide a patch, how many, how wide each is, how tall against the rest, and how alike they are. Far ones stand for a whole tuft, so they're wider and plainer. */ for (const [tile, n, wide, up, calm] of [[4.2, 62000, 0.0042, 1, 0], [12, 84000, 0.0115, 1.1, 0.45], [38, 72000, 0.036, 1.25, 0.8]]) {
      const count = Math.round(n * o.much); if (count < 500) continue; const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(21).map((_, i) => (i % 3 === 2 ? 0 : blade[Math.floor(i / 3) * 2 + (i % 3)])), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
      const spot = new Float32Array(count * 4); let s = 99 + tile * 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < count; i++) { /* Two numbers in a row from this sort of sum are alike, so one's thrown away. */ spot[i * 4] = rnd(); rnd(); spot[i * 4 + 1] = rnd(); spot[i * 4 + 2] = rnd(); spot[i * 4 + 3] = rnd(); } g.setAttribute("aSpot", new THREE.InstancedBufferAttribute(spot, 4)); g.instanceCount = count;
      const m = new THREE.ShaderMaterial({ uniforms: { ...(all as unknown as Record<string, THREE.IUniform>), ...plot, uTall: this.uTall, uMid: { value: new THREE.Vector2() }, uTile: { value: tile }, uWide: { value: wide }, uMore: { value: up }, uDot: { value: 0.001 }, uCalm: { value: calm }, uRoad: { value: o.road ?? 0 } }, side: THREE.DoubleSide, toneMapped: false, defines: o.shore ? { SHORE: 1 } : {},
        vertexShader: /* glsl */ `${GRAIN}\n${PLOT}\n${TURF}\nuniform sampler2D tNear; uniform float uNear, uTime, uTall, uTile, uWide, uMore, uDot, uRoad, uCalm; uniform vec2 uMid, uWind; attribute vec4 aSpot; varying vec3 vAt, vHue, vN; varying float vUp, vLit, vShut;
void main() {
  vec2 cell = floor(uMid / uTile - aSpot.xy + .5), p = (aSpot.xy + cell) * uTile; vec4 r = vec4(aSpot.zw, fract(aSpot.z * 37.7 + aSpot.w * 11.3), fract(aSpot.w * 91.7 + aSpot.z * 5.1)); vec2 cu = (p - uChart.xy) * uChart.zw + .5; vec3 ch = textureLod(tChart, cu, 0.).rgb; float base = 0.;
  if (uLandOn > .5) base = textureLod(tLand, (p - uLand.xy) * uLand.zw, 0.).r;
  vec4 clump = grainAt(p * 1.9), broad = grainAt(p * .37 + 5.); float grows = smoothstep(.42, .62, ch.r + (r.z - .5) * .16);
  #ifdef SHORE
    grows *= smoothstep(.22, .5, base + (clump.x - .5) * .3);
  #endif
  if (uRoad > 0.) grows *= smoothstep(uRoad + .02, uRoad + .55, abs(p.y) + (clump.y - .5) * .3);
  float edge = 1. - smoothstep(.72, 1., length(p - uMid) / (uTile * .5) + (r.w - .5) * .24), tall = uTall * uMore * (.5 + .75 * r.x) * (.62 + .75 * clump.x) * grows * edge;
  vec2 out_ = p - uFoot.xy; float off = length(out_), under = 1. - smoothstep(uFoot.z * .82, uFoot.z * 1.3 + .01, off); tall *= 1. - .86 * under;
  float dist = distance(cameraPosition, vec3(p, base)), a = (r.y + r.z) * 6.2832, z = position.y; vec2 way = vec2(cos(a), sin(a));
  float gust = grainAt(p * .16 - uWind * uTime * .16).x, puff_ = grainAt(p * .9 - uWind * uTime * .5).y; vec2 lean = way * (.18 + .5 * r.w) + uWind * (.06 + .2 * gust * gust + .05 * sin(uTime * (3. + 2. * r.x) + a) * puff_); lean += off > .001 ? out_ / off * uFoot.w * exp(-off / (uFoot.z * 2.4)) * (1. + .35 * sin(uTime * 31. + a * 3.)) : vec2(0.); float ll = length(lean); lean *= min(1., 1.25 / max(ll, 1e-3)); ll = min(ll, 1.25);
  vec3 at = vec3(p + lean * z * z * tall * .75, base + tall * z * (1. - .3 * ll * z)); vec3 to = cameraPosition - at; vec2 side = normalize(vec2(-to.y, to.x) * .55 + vec2(-way.y, way.x) * length(to.xy) * .8 + 1e-6); /* Up close even the wide ones are drawn as thin as real grass. */ float w = max(min(uWide, .0036 + dist * .0024) * (.7 + .6 * r.z), dist * uDot * .95); at.xy += side * position.x * w * step(1e-4, tall);
  vAt = at; vUp = z; vN = normalize(vec3(way * .5 + lean * .3 + side * position.x * .8, 1.)); vHue = turf(p, vec4(0.), vec4(0.), vec4(0.));
  { vec4 big = grainAt(p * .034) * .54 + grainAt(SPIN * p * .034 + 3.7) * .29 + .085, mid = broad * .54 + grainAt(SPIN * (p * .37 + 5.) + 3.7) * .29 + .085; vHue = turf(p, big, mid, grainAt(p * 3.1)); } vHue *= mix(.78 + .5 * r.w, 1.03, uCalm); vHue = mix(vHue, vec3(.3, .25, .1), step(.93, r.z) * .6 * (1. - uCalm));
  vec4 clip = projectionMatrix * viewMatrix * vec4(at, 1.); gl_Position = tall > .001 ? clip : vec4(2., 2., 2., 1.);
  /* Whether its root is in the shade, from the picture of shadows everything else uses. */ vec4 root = projectionMatrix * viewMatrix * vec4(p, base, 1.); vLit = 1.; vShut = 1.; if (uNear > .5 && root.w > 0.) { vec2 u = root.xy / root.w * .5 + .5; if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { vec4 v = texelFetch(tNear, ivec2(u * vec2(textureSize(tNear, 0))), 0); if (abs(v.b - root.w) < root.w * .03 + .03) { vLit = v.g; vShut = v.r; } } }
  float away = smoothstep(uOut.y * .55, uOut.y * .85, distance(p, uEye.xy)); vLit = min(vLit, mix(1., 1. - ch.g, away));
}`,
        fragmentShader: /* glsl */ `${GRAIN}\n${AIR}\n${GLOWING}\nuniform vec3 uKey; uniform float uCalm; varying vec3 vAt, vHue, vN; varying float vUp, vLit, vShut;
void main() {
  /* A blade thinner than a dot is worked out from just past its edge. */ float up_ = clamp(vUp, 0., 1.); vec3 d = normalize(cameraPosition - vAt), n = normalize(mix(vec3(0., 0., 1.), normalize(vN), .6 * (1. - .7 * uCalm))); float face = max(dot(n, uSunTo), 0.), through = pow(max(dot(-d, uSunTo), 0.), 3.) * .9 + .16;
  vec3 c = vHue * mix(mix(.75, 1., uCalm), mix(1.75, 1.35, uCalm), up_), e = uKey * (face * .9 + through * up_ * vec3(1.05, 1.1, .5)) * vLit * mix(.7, 1.1, up_) + softly(n) * vShut * mix(.65, 1.1, up_) + lamplit(vAt, vec3(0., 0., 1.)) * 3.1416 * mix(.6, 1.2, up_); vec3 h = normalize(d + uSunTo); float glint = pow(max(dot(n, h), 0.), 22.) * up_ * vLit;
  gl_FragColor = vec4(hazed(c * e * .3183 + uKey * glint * .009, vAt), 1.);
}` });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.unseen = true; mesh.renderOrder = 1; this.rings.push({ mesh, m, tile, most: count }); this.group.add(mesh);
    }
  }
  /** Follows the view. `dot` is how many metres one dot on the screen covers, a metre away. */
  update(cam: THREE.PerspectiveCamera, look: THREE.Vector3, dot: number, share: number) {
    const d = new THREE.Vector3().subVectors(look, cam.position); d.z = 0; const far = d.length(); if (far > 1e-3) d.divideScalar(far); const high = Math.max(0, cam.position.z - (look.z < 0 ? look.z : 0));
    for (const { mesh, m, tile, most } of this.rings) { mesh.visible = high < tile * 1.1; if (!mesh.visible) continue; const on = Math.min(far, tile * 0.1); (m.uniforms.uMid.value as THREE.Vector2).set(far < tile * 0.5 ? look.x - d.x * (far - Math.min(far, on)) * 0.35 : cam.position.x + d.x * tile * 0.42, far < tile * 0.5 ? look.y - d.y * (far - Math.min(far, on)) * 0.35 : cam.position.y + d.y * tile * 0.42); m.uniforms.uDot.value = dot; (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.round(most * share); }
  }
  dispose() { for (const { mesh, m } of this.rings) { mesh.geometry.dispose(); m.dispose(); } this.group.removeFromParent(); }
}
