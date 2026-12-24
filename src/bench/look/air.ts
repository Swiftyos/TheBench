// Weather for the places things are tested in: the sky, its clouds, haze over distance, sun through a window, and water. It's described once and used by everything, so a far hill fades into exactly the sky behind it and a lake reflects the clouds that are really there. All of it is worked out as it's drawn. Nothing is downloaded. Metres, z up.
import * as THREE from "three";
import type { Sky } from "./light";

type U<T> = { value: T };
export type Air = {
  tNoise: U<THREE.Texture>; /** Seconds, by the test's own clock, so slow motion slows the wind too. */ uTime: U<number>; uSunTo: U<THREE.Vector3>; uSunHue: U<THREE.Vector3>; /** Light falling square on from the sun. */ uKey: U<THREE.Vector3>;
  /** The sky straight up, level and straight down. */ uTop: U<THREE.Vector3>; uSide: U<THREE.Vector3>; uUnder: U<THREE.Vector3>;
  /** Haze a metre, the height it thins out over, how cloudy it is, and whether it's out of doors. */ uAir: U<THREE.Vector4>;
  /** Water: its level, how far you can see in it, how high its waves are, and whether there is any. */ uPool: U<THREE.Vector4>;
  /** Sun through a window: where its wall is along y, where its middle is along x, how dark it is out of the sun, and whether there is one. */ uPane: U<THREE.Vector4>;
  uWind: U<THREE.Vector2>;
  /** Fog or rain: its colour, and the share of the light it takes each metre. */ uMist: U<THREE.Vector4>;
  /** Lamps on the machine that light what's round it: where each is and whether it's on, which way it points and how wide its beam is, and its colour. */ uLampAt: U<THREE.Vector4[]>; uLampTo: U<THREE.Vector4[]>; uLampHue: U<THREE.Vector3[]>; /** How well the stars show, 0 to 1. */ uStars: U<number>; /** How wet the rain has made the ground, 0 to 1. */ uDamp: U<number>;
};

/** One small square of random numbers that every pattern is made from. It's smoothed as it shrinks, so patterns fade out with distance instead of crawling. */
let noise: THREE.DataTexture | undefined;
function noises(): THREE.DataTexture {
  if (noise) return noise; const n = 256, px = new Uint8Array(n * n * 4); let s = 1234567; for (let i = 0; i < px.length; i++) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9; s ^= s >>> 13; px[i] = (s >>> 8) & 255; }
  noise = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 8; noise.needsUpdate = true; return noise;
}
/** The most lamps that light things at once. */
export const LAMPS = 6;
export const air = (): Air => ({
  tNoise: { value: noises() }, uTime: { value: 0 }, uSunTo: { value: new THREE.Vector3(0, 0, 1) }, uSunHue: { value: new THREE.Vector3(1, 1, 1) }, uKey: { value: new THREE.Vector3(1, 1, 1) }, uTop: { value: new THREE.Vector3() }, uSide: { value: new THREE.Vector3() }, uUnder: { value: new THREE.Vector3() },
  uAir: { value: new THREE.Vector4(0, 1000, 0, 0) }, uPool: { value: new THREE.Vector4(0, 8, 0, 0) }, uPane: { value: new THREE.Vector4(0, 0, 0.4, 0) }, uWind: { value: new THREE.Vector2(1, 0.3) }, /* The last number has to be said: left out, it is 1, which is a thick black fog. */ uMist: { value: new THREE.Vector4(0, 0, 0, 0) },
  uLampAt: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uLampTo: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, 0, -1, -1)) }, uLampHue: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) }, uStars: { value: 0 }, uDamp: { value: 0 },
});
/** Puts everything that shares this air under one of the skies. */
export function breathe(a: Air, s: Sky, sun: { d: number[]; c: number[] }) {
  const top = Math.max(...sun.c); a.uSunTo.value.set(...(sun.d as [number, number, number])); const glare = (s.glare ?? 1) / top; a.uSunHue.value.set(sun.c[0] * glare, sun.c[1] * glare, sun.c[2] * glare); a.uStars.value = s.stars ?? 0; a.uKey.value.set(...(sun.c as [number, number, number])); a.uTop.value.set(...s.up); a.uSide.value.set(...s.mid); a.uUnder.value.set(...s.down); a.uAir.value.set(s.air?.haze ?? 0, s.air?.thins ?? 1000, s.air?.cloud ?? 0, s.air ? 1 : 0);
}

/** Smooth random numbers, four at a time, one blob to the unit. */
export const GRAIN = /* glsl */ `
uniform sampler2D tNoise;
vec4 grain(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture(tNoise, (i + f + .5) / 256.); }
vec4 grainAt(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(tNoise, (i + f + .5) / 256., 0.); }
const mat2 SPIN = mat2(1.62, 1.18, -1.18, 1.62);
vec4 rough3(vec2 p) { vec4 s = grain(p) * .54; p = SPIN * p + 3.7; s += grain(p) * .29; p = SPIN * p + 1.9; return s + grain(p) * .17; }`;

/** Needs GRAIN first. `cameraPosition` is three.js's own. */
export const AIR = /* glsl */ `
uniform float uTime; uniform vec3 uSunTo, uSunHue, uTop, uSide, uUnder; uniform vec4 uAir, uPool, uPane, uMist; uniform vec2 uWind;
uniform vec4 uLampAt[${LAMPS}], uLampTo[${LAMPS}]; uniform vec3 uLampHue[${LAMPS}]; uniform float uStars, uDamp;
/* What the machine's own lamps throw on something that faces n. It falls off with the square of how far away it is. */
vec3 lamplit(vec3 at, vec3 n) { vec3 s = vec3(0.); for (int i = 0; i < ${LAMPS}; i++) { if (uLampAt[i].w <= 0.) continue; vec3 v = uLampAt[i].xyz - at; float d2 = dot(v, v) + .015; v *= inversesqrt(d2); s += uLampHue[i] * max(dot(n, v) * .85 + .15, 0.) / d2 * smoothstep(uLampTo[i].w, mix(uLampTo[i].w, 1., .3), dot(-v, uLampTo[i].xyz)); } return s; }
/* The clear sky, brighter and warmer towards the sun. */
vec3 airlight(vec3 d) {
  float m = max(dot(d, uSunTo), 0.), low = 1. - smoothstep(0., .35, d.z); vec3 c = mix(uSide * 1.5, uTop * 1.12, pow(max(d.z, 0.), .5));
  return c + uSunHue * (.07 * pow(m, 5.) + .22 * pow(m, 40.) + .5 * pow(m, 420.)) * (1. + low);
}
/* Down in the water it gets darker and greener the deeper you look. */
vec3 murk(vec3 d) { float deep = max(0., uPool.x - cameraPosition.z), sea = step(1.5, uPool.w); return mix(mix(vec3(.02, .11, .115), vec3(.012, .085, .16), sea), mix(vec3(.11, .44, .44), vec3(.09, .42, .62), sea), smoothstep(-.7, .9, d.z)) * exp(-deep * mix(.1, .045, sea)); }
/* Light bent by the waves, in a net of bright lines on whatever's below. */
float net(vec2 p) { vec2 a = grain(p * 2.1 + uTime * .32).xy, b = grain(p.yx * 2.7 - uTime * .27).zw; return pow(1. - min(1., abs(a.x - b.x) * 2.4), 5.) + .5 * pow(1. - min(1., abs(a.y - b.y) * 2.4), 7.); }
/* What's between the eye and something: haze, or water. */
vec3 hazed(vec3 c, vec3 at) {
  vec3 v = at - cameraPosition; float far = max(length(v), 1e-5); vec3 d = v / far;
  if (uPool.w > .5) {
    bool in_ = cameraPosition.z < uPool.x - .002; float down = uPool.x - at.z;
    if (down > 0.) c *= exp(-down * (uPool.w > 1.5 ? vec3(.15, .036, .026) : vec3(.22, .055, .06))) * (.95 + 1.9 * net(at.xy + at.z * .3) * exp(-down * .18));
    if (in_) return mix(murk(d), c, exp(-(down > 0. ? far : min(far, (uPool.x - cameraPosition.z) / max(d.z, 1e-3))) / uPool.y));
  }
  if (uAir.x > 0.) { float t = clamp(d.z * far / uAir.y, -40., 40.), thick = uAir.x * far * exp(-max(cameraPosition.z, 0.) / uAir.y) * (abs(t) > 1e-3 ? (1. - exp(-t)) / t : 1.); c = mix(airlight(vec3(d.xy, max(d.z, 0.))), c, exp(-thick)); }
  return uMist.w > 0. ? mix(uMist.rgb, c, exp(-far * uMist.w)) : c;
}
/* Tall windows with bars across, thrown along the floor and up whatever stands in the way. */
float pane(vec3 at) {
  if (uPane.w < .5) return 1.; float run = (at.y - uPane.x) / -uSunTo.y; vec2 q = vec2(at.x + uSunTo.x * run - uPane.y, at.z + uSunTo.z * run); float soft = .018 + abs(run) * .011, one = 1.9, i = clamp(floor(q.x / one + .5), -1., 1.); q.x -= i * one; vec2 h = vec2(.68, .72), e = abs(q - vec2(0., 1.55)) - h; float open = (1. - smoothstep(-soft, soft, e.x)) * (1. - smoothstep(-soft, soft, e.y));
  vec2 b = vec2(abs(q.x), abs(fract((q.y - 1.55) / .48 + .5) - .5) * .48); open *= smoothstep(.022 - soft, .022 + soft, b.x) * smoothstep(.016 - soft, .016 + soft, b.y); return mix(uPane.z, 1., open);
}`;
/** Needs AIR first. Light in `rgb`, how much of the sky it hides in `a`. */
export const CLOUDS = /* glsl */ `
float heap(vec2 p, int n) { float s = 0., w = .5; for (int i = 0; i < n; i++) { s += w * grainAt(p).x; p = SPIN * p + 5.3; w *= .5; } return s / (1. - w * 2. + .0001) * .97; }
vec4 clouds(vec3 d, int n) {
  if (d.z < .004 || uAir.z <= 0.) return vec4(0.); vec2 p = d.xy / (d.z + .16) * 1.55 + 11.3 + uWind * uTime * .0035, to = normalize(uSunTo.xy + 1e-4) * .16 * (1.15 - uSunTo.z);
  float big = grainAt(p * .42 + 4.).y, h = heap(p + .25 * (grainAt(p * 1.7).zw - .5), n), edge = mix(.74, .4, uAir.z) + (.5 - big) * .24, thick = h - edge, a = smoothstep(0., .13, thick);
  float ahead = heap(p + to, max(3, n - 2)) - edge, light = exp(-max(0., ahead) * 5.2) * (1. - .42 * smoothstep(.05, .36, thick)), m = max(dot(d, uSunTo), 0.);
  vec3 dim = mix(uSide, uTop, .45) * .95 + .1 * (1. - uStars), bright = uSunHue * 1.85 + uSide * .2; vec3 c = mix(dim, bright, light) + uSunHue * pow(m, 14.) * (1. - a) * 1.1;
  /* High, thin streaks behind the heaps. */ vec2 s = d.xy / (d.z + .3) * vec2(1.1, 2.7) + uWind * uTime * .0012; float thin = smoothstep(.46, .95, heap(s + grainAt(s * .8).xy * .7, max(3, n - 1))) * .42;
  float back = a + thin * (1. - a); c = mix(uSunHue * 1.35 + uSide * .25, c, a / max(back, 1e-4)); return vec4(mix(c, airlight(d), .42 * (1. - smoothstep(.0, .3, d.z))), back * smoothstep(.004, .1, d.z));
}`;

/** Needs GRAIN and AIR first. Each star is in a little box of its own on the inside of the sky. */
const STARS = /* glsl */ `
vec3 stars(vec3 d) {
  vec3 q = d * 210., i = floor(q), f = fract(q) - .5; vec4 r = texelFetch(tNoise, ivec2(int(i.x) + int(i.z) * 57, int(i.y) + int(i.z) * 131) & 255, 0); float on = step(.955, r.x), dot_ = smoothstep(.3, .04, length(f - (r.yzw - .5) * .4)), size = pow(r.w, 7.) * 1.5 + .06, twinkle = .82 + .18 * sin(uTime * (3. + 5. * r.y) + r.z * 40.);
  float band = exp(-pow(dot(d, normalize(vec3(.62, -.5, .6))) * 3.2, 2.)) * (.35 + .9 * grainAt(d.xy * 5. + d.z * 3.).x * grainAt(d.yx * 13.).y); return (mix(vec3(1., .82, .66), vec3(.74, .85, 1.), r.z) * on * dot_ * size * twinkle + vec3(.018, .02, .029) * band) * smoothstep(.02, .3, d.z) * uStars;
}`;
const names = (all: object, own: Record<string, THREE.IUniform> = {}) => ({ ...(all as Record<string, THREE.IUniform>), ...own });
/** The sky all the way round, drawn behind everything else. Indoors it's a plain backdrop, the way a small set stands in a big dark studio. */
export function dome(all: Air): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ uniforms: names(all, { uBake: { value: 0 }, uFar: { value: 0 } }), side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: "varying vec3 vTo; void main() { vTo = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .9999999; }",
    fragmentShader: /* glsl */ `${GRAIN}\n${AIR}\n${CLOUDS}\n${STARS}\nuniform float uBake; varying vec3 vTo;
void main() {
  vec3 d = normalize(vTo), c; if (uAir.w < .5) { float up = d.z * .5 + .5; c = mix(uSide * .62, uSide * 1.04, smoothstep(.36, .62, up)); c = mix(c, uTop * .92, smoothstep(.62, 1., up)); gl_FragColor = vec4(c, 1.); return; }
  if (uPool.w > .5 && cameraPosition.z < uPool.x - .002 && uBake < .5) { gl_FragColor = vec4(murk(d), 1.); return; }
  c = airlight(vec3(d.xy, max(d.z, 0.))); vec4 k = clouds(d, uBake > .5 ? 4 : 6); float m = dot(d, uSunTo);
  if (uBake > .5) { if (d.z < 0.) c = mix(uSide * .7, uUnder, pow(-d.z, .4)); /* What lights things is a little dimmer than what's seen, or shadows would fill in. */ c = mix(c, k.rgb, k.a) * .72 + uSunHue * 150. * smoothstep(.9925, .9965, m); }
  else c = mix(c + (uStars > 0. ? stars(d) : vec3(0.)) + uSunHue * 34. * smoothstep(.99986, .99995, m), k.rgb, k.a); gl_FragColor = vec4(c, 1.);
}` }), mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.unseen = true; return mesh;
}

/** The surface of a lake, a pond or a puddle. It reflects the sky, shows less the deeper it is, and moves the same way the simulator says it does. `still` is for water with no waves of its own. */
export function water(all: Air & { tNear: U<THREE.Texture | null>; uNear: U<number> }, o: { still?: boolean; /** How murky: 1 is a clear lake. */ murk?: number; deep?: string; /** How high the trees round it stand above the skyline, as a slope. */ bank?: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: names(all, { uStill: { value: o.still ? 1 : 0 }, uMurk: { value: o.murk ?? 1 }, uDeep: { value: new THREE.Color(o.deep ?? "#0c4a4d") }, uBank: { value: o.bank ?? 0.05 } }), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: /* glsl */ `uniform vec4 uPool; uniform float uTime, uStill; varying vec3 vAt; varying float vZ, vUp;
/* The very waves the simulator floats things on: 4 metres from crest to crest. */
float swell(vec2 p) { float k = 1.5707963, w = 3.9247; return uPool.z * (sin(k * p.x - w * uTime) * .7 + sin(k * .62 * p.x + k * .78 * p.y - w * uTime) * .3); }
void main() { vec4 p = modelMatrix * vec4(position, 1.); vUp = normalize(mat3(modelMatrix) * normal).z; if (uStill < .5) p.z += swell(p.xy); vAt = p.xyz; p = viewMatrix * p; vZ = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */ `${GRAIN}\n${AIR}\n${CLOUDS}\nuniform sampler2D tNear; uniform float uNear, uStill, uMurk, uBank; uniform vec3 uDeep; varying vec3 vAt; varying float vZ, vUp;
vec2 tilt(vec2 p, float px) {
  vec2 s = vec2(0.); float f = uStill > .5 ? 3.2 : 1.1, a = uStill > .5 ? .008 : .034; for (int i = 0; i < 6; i++) { float see = 1. - smoothstep(.15, .6, f * px); if (see <= 0.) break; vec2 q = p * f + uWind * uTime * (.22 + .14 * float(i)) * (i % 2 == 0 ? 1. : -.7), e = vec2(.35, 0.); s += vec2(grain(q + e).x - grain(q - e).x, grain(q + e.yx).x - grain(q - e.yx).x) * a * see; f *= 1.93; a *= uStill > .5 ? .86 : 1.06; /* Each finer set of ripples rides at an angle over the last, bent by it. */ p = mat2(.8, .6, -.6, .8) * p + 3.1 + s * .6; } return s; }
void main() {
  if (vUp < .5) discard; vec3 v = cameraPosition - vAt; float far = length(v); /* Seen exactly edge on, a point can come out infinitely far off. */ if (!(far < 1e5)) discard; float px = max(length(dFdx(vAt.xy)), length(dFdy(vAt.xy))); vec3 d = v / far; vec2 s = tilt(vAt.xy, px);
  if (uStill < .5) { float k = 1.5707963, w = 3.9247, a = k * vAt.x - w * uTime, b = k * .62 * vAt.x + k * .78 * vAt.y - w * uTime; s += uPool.z * k * vec2(cos(a) * .7 + cos(b) * .186, cos(b) * .234); }
  vec3 n = normalize(vec3(-s, 1.));
  if (d.z < 0.) { /* Looking up from below: a round window of sky, and dark mirror outside it. */ float open = smoothstep(.62, .74, -d.z + dot(s, d.xy) * 1.6); vec3 up = vec3(d.xy * -1., -d.z); vec3 c = mix(murk(vec3(-d.xy, .1)) * 1.15, (airlight(normalize(up)) * 1.25 + clouds(normalize(up), 4).rgb * .3) * vec3(.5, .92, .92), open); gl_FragColor = vec4(mix(murk(-d), c, exp(-far / uPool.y)), 1.); return; }
  float f = .02 + .98 * pow(1. - max(dot(n, d), 0.), 5.); f = mix(f, min(f, .62), smoothstep(8., 90., far)); vec3 r = reflect(-d, n); r.z = abs(r.z); vec3 sky = airlight(r); vec4 k = clouds(r, 3); sky = mix(sky, k.rgb, k.a * .5);
  /* Trees on the far bank, upside down. */ float high = uBank * (.55 + .9 * grain(vec2(atan(r.y, r.x) * 24., 3.)).x); sky = mix(vec3(.028, .05, .022) + uSide * .06, sky, smoothstep(high * .75, high * 1.1 + .012, r.z));
  { float g = max(dot(r, uSunTo), 0.); sky += uSunHue * (pow(g, 700.) * 30. - .16 * pow(g, 40.)); }
  float back = uNear > .5 ? texelFetch(tNear, min(ivec2(gl_FragCoord.xy * .5), textureSize(tNear, 0) - 1), 0).b : 1e6, path = back > 9e5 ? 60. : max(0., back - vZ) * far / vZ; vec3 let_ = exp(-path * uMurk * vec3(.95, .36, .33)); float a = 1. - dot(let_, vec3(.3333));
  vec3 body = uDeep * (.55 + .5 * uSunTo.z) * (1. + .5 * grain(vAt.xy * .09).x); float foam = uStill > .5 ? 0. : (1. - smoothstep(0., .16, path)) * smoothstep(.42, .75, rough3(vAt.xy * 5. + uTime * .2).x) * .7;
  vec3 c = body * a * (1. - f) + sky * f; float o = mix(a, 1., f); c = mix(c, uSunHue * 1.1, foam); o = mix(o, 1., foam); gl_FragColor = vec4(hazed(c / max(o, .001), vec3(vAt.xy, uPool.x + .01)), o);
}` });
}
