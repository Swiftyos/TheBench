// The live view's version of the same surfaces and the same lamps, quick enough to turn round by hand: three.js's own paint with our patterns put into it, soft light worked out from nine colours, and shadows that blur with distance the way a big lamp's do.
import * as THREE from "three";
import { AIR, air, breathe, GRAIN, type Air } from "./air";
import type { Dressed } from "./dress";
import { ambient, unrolled, type Sky } from "./light";
import { half } from "./photo";
import { KIND, pigment, SURFACE, type Paint, type Surface } from "./surface";

/** Everything painted shares these, so changing the light changes all of it at once. */
export type Shared = Air & { uSh: { value: THREE.Vector3[] }; tNear: { value: THREE.Texture | null }; uNear: { value: number }; uLine: { value: number }; uReach: { value: number }; uGround: { value: THREE.Vector3 }; uHub: { value: THREE.Vector3 } };
export const shared = (): Shared => ({ ...air(), uSh: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, tNear: { value: null }, uNear: { value: 0 }, uLine: { value: 50 }, uReach: { value: 1000 }, uGround: { value: new THREE.Vector3(0.03, 0.031, 0.033) }, uHub: { value: new THREE.Vector3() } });

const SHADE = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#else(?=[^#]*float getShadow\( sampler2D shadowMap)[\s\S]*?#endif\s+#if NUM_SUN_LIGHT_SHADOWS/, "#else\n  float getShadow(sampler2D m, vec2 z, float k, float bias, float radius, vec4 c) { return mix(1., lit, k); }\n#endif\n#if NUM_SUN_LIGHT_SHADOWS");
if (!SHADE.includes("mix(1., lit, k)")) throw new Error("three.js has moved its shadow code, so skin.ts needs another look.");
/** How shut in this spot is and how much of the big lamp it sees, from the half-size picture of both: whichever of the four nearest dots are on the same thing. */
const AROUND = "float lit = 1., shut = 1.; uniform sampler2D tNear; uniform float uNear; void around(float z) { if (uNear < .5) return; vec2 u = gl_FragCoord.xy * .5 - .5; ivec2 i = ivec2(floor(u)), e = textureSize(tNear, 0) - 1; vec2 f = u - vec2(i), s = vec2(0.); float t = 0.; for (int k = 0; k < 4; k++) { ivec2 d = ivec2(k & 1, k >> 1); vec4 v = texelFetch(tNear, clamp(i + d, ivec2(0), e), 0); float w = (d.x == 1 ? f.x : 1. - f.x) * (d.y == 1 ? f.y : 1. - f.y) + .004; w *= exp(-abs(v.b - z) / (z * .01 + 1e-6)) + 1e-5; s += v.rg * w; t += w; } if (t > 2e-4) { shut = s.x / t; lit = s.y / t; } }\n";
const SOFT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  { vec3 w = inverseTransformDirection(geometryNormal, viewMatrix); irradiance += lamplit(wAt, w) * 3.1416; irradiance += mix(shut, 1., .12) * max(vec3(0.), .429043 * uSh[8] * (w.x * w.x - w.y * w.y) + .743125 * uSh[6] * w.z * w.z + .886227 * uSh[0] - .247708 * uSh[6] + .858086 * (uSh[4] * w.x * w.y + uSh[7] * w.x * w.z + uSh[5] * w.y * w.z) + 1.023328 * (uSh[3] * w.x + uSh[1] * w.y + uSh[2] * w.z)); }
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  { float open_ = mix(shut, 1., .25) * mix(.55, 1., lit); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * open_;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += getIBLRadiance(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness) * open_;
  #endif
  }
#endif`;
/** Where a dot is, in metres, from what three.js already knows about it. */
const WHERE = "vec3 wAt = cameraPosition - vViewPosition * mat3(viewMatrix);";
/** The nine colours of soft light, for paint that isn't three.js's own. Gives light falling on something that faces `w`. */
export const GLOWING = "uniform vec3 uSh[9]; vec3 softly(vec3 w) { return max(vec3(0.), .429043 * uSh[8] * (w.x * w.x - w.y * w.y) + .743125 * uSh[6] * w.z * w.z + .886227 * uSh[0] - .247708 * uSh[6] + .858086 * (uSh[4] * w.x * w.y + uSh[7] * w.x * w.z + uSh[5] * w.y * w.z) + 1.023328 * (uSh[3] * w.x + uSh[1] * w.y + uSh[2] * w.z)); }";
const names = `uniform vec3 uSh[9];\n${GRAIN}\n${AIR}`;
/** three.js's own shader with our light in it, and the air between it and the eye. */
export const shaded = (f: string) => f.replace("#include <shadowmap_pars_fragment>", AROUND + SHADE).replace("#include <fog_fragment>", "gl_FragColor.rgb = hazed(gl_FragColor.rgb, wAt);").replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\naround(vViewPosition.z); ${WHERE} lit *= pane(wAt);`).replace("#include <lights_fragment_maps>", SOFT).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect *= 0.;\n#endif`);
/** The same lamps for something with an ordinary finish: the ground, scenery, stress colours. */
export function underLight<T extends THREE.MeshStandardMaterial>(m: T, all: Shared): T { m.customProgramCacheKey = () => "bench-lit"; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, all); s.fragmentShader = shaded(s.fragmentShader.replace("#include <common>", `#include <common>\n${names}`)); }; return m; }
/** The same again with more written into it: \`vertex\` moves \`transformed\` about, \`skin\` can change \`diffuseColor\`, \`rough\`, \`normal\` and \`lit\`, each at its own point. */
export type More = { key: string; own?: Record<string, THREE.IUniform>; vars?: string; vertexVars?: string; vertex?: string; vars2?: string; color?: string; rough?: string; normal?: string; light?: string; after?: string };
export function madeOf<T extends THREE.MeshStandardMaterial>(m: T, all: Shared, o: More): T {
  m.customProgramCacheKey = () => `bench-${o.key}`; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, all, o.own); const both = `varying vec3 vWorld; ${o.vars ?? ""}`;
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${GRAIN}\nuniform float uTime; uniform vec2 uWind; ${both}\n${o.vertexVars ?? ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nmat4 whole = modelMatrix;\n#ifdef USE_INSTANCING\nwhole = modelMatrix * instanceMatrix;\n#endif\n${o.vertex ?? ""}\nvWorld = (whole * vec4(transformed, 1.)).xyz;`);
    let f = s.fragmentShader.replace("#include <common>", `#include <common>\n${names}\n${both}\n${o.vars2 ?? ""}`).replace("#include <color_fragment>", `#include <color_fragment>\n${o.color ?? ""}`); if (o.rough) f = f.replace("#include <roughnessmap_fragment>", `float roughnessFactor = ${o.rough};`); if (o.normal) f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${o.normal}`);
    f = shaded(f).replace("lit *= pane(wAt);", `lit *= pane(wAt); ${o.light ?? ""}`); if (o.after) f = f.replace("vec3 totalDiffuse =", `${o.after}\nvec3 totalDiffuse =`); s.fragmentShader = f; }; return m;
}
function patch(m: THREE.MeshPhysicalMaterial, own: Record<string, THREE.IUniform>, all: Shared, edged: boolean, floor: boolean) {
  m.customProgramCacheKey = () => `bench${edged ? "-edged" : ""}${floor ? "-floor" : ""}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, all); const mine = "uniform int sKind; uniform vec4 sK; uniform vec3 sLift, sSize, sMid; uniform float sSeed, sEase, uLine, uReach; uniform vec3 uGround, uHub;";
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nuniform vec3 sMid; varying vec3 vSp, vSn; ${edged ? "attribute vec3 rim; attribute vec4 past0, past1, past2; varying vec3 vRim; flat varying vec3 vA, vB, vC;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${floor ? "vSp = (modelMatrix * vec4(position, 1.)).xyz * 1000.; vSn = vec3(0., 0., 1.);" : "vSp = position - sMid; vSn = normal;"} ${edged ? "vRim = rim; vA = past0.xyz; vB = past1.xyz; vC = past2.xyz;" : ""}`);
    s.fragmentShader = (floor ? shaded(s.fragmentShader).replace("geometryNormal, material.roughness) * open_", "geometryNormal, material.roughness * .72) * open_ * sPool * mix(.5, 1.05, smoothstep(.04, .5, dot(geometryViewDir, geometryNormal)))") : shaded(s.fragmentShader)).replace("#include <common>", `#include <common>\n${names} ${mine} uniform mat3 normalMatrix; varying vec3 vSp, vSn; ${edged ? "varying vec3 vRim; flat varying vec3 vA, vB, vC;" : ""}\n${SURFACE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat sPx = max(max(length(dFdx(vSp)), length(dFdy(vSp))), 1e-3); vec3 sN = normalize(vSn);
        ${floor ? "float sR; float sPool = pool(length(vSp.xy - uHub.xy), uReach); Skin sS = Skin(ruled(vSp.xy - uHub.xy, sPx, uLine, uGround, sR) * sPool, sR, 0., 0., 0.); diffuseColor.a = 1. - smoothstep(uReach * .3, uReach, length(vSp.xy - uHub.xy)); vec3 sB = sN;"
          : `${edged ? "if (min(vRim.x, min(vRim.y, vRim.z)) < 1e3) sN = eased(sN, vRim, normalize(vA), normalize(vB), normalize(vC), clamp(sPx * 1.3, sEase, sEase * 3.));" : ""} Skin sS = skin(sKind, diffuseColor.rgb, sK, sSize, sSeed, vSp, sN, sPx, sLift); vec3 sB = bumped(sKind, sK, sSize, sSeed, vSp, sN, sPx);\n/* Where one dot takes in a whole bend, it shines all ways at once, not like a mirror. */ { vec3 gx = dFdx(sB), gy = dFdy(sB); sS.rough = sqrt(min(1., sS.rough * sS.rough + min(.3, .4 * (dot(gx, gx) + dot(gy, gy))))); }`} diffuseColor.rgb = sS.c;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = sS.rough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = sS.metal;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${floor ? "" : "nonPerturbedNormal = normalize(normalMatrix * sN) * (gl_FrontFacing ? 1. : -1.); normal = normalize(normalMatrix * mix(sN, sB, .7)) * (gl_FrontFacing ? 1. : -1.);"}`);
  };
}
/** Smallest edge anybody would leave on it, mm. */
export const easeOf = (s: Surface, size: number[]) => { const t = Math.min(...size); return Math.max(0.06, Math.min(t * 0.06, s.kind === KIND.wood ? 1.1 : s.kind === KIND.ply || s.kind === KIND.speck ? 0.5 : s.kind === KIND.metal || s.kind === KIND.carbon ? 0.3 : s.kind === KIND.food || s.kind === KIND.wax || s.kind === KIND.stone ? 1 : 0.42)); };
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export function paintOf(color: string, s: Surface, d: Dressed, key: string): Paint { const c = new THREE.Color(color), size = [0, 1, 2].map((k) => Math.max(0.05, d.hi[k] - d.lo[k])) as Paint["size"]; return { color: pigment([c.r, c.g, c.b], s), s, size, mid: [0, 1, 2].map((k) => (d.lo[k] + d.hi[k]) / 2) as Paint["mid"], seed: hash(key) }; }

export function painted(p: Paint, all: Shared, edged: boolean): THREE.MeshPhysicalMaterial {
  const s = p.s, glass = s.kind === KIND.glass, glow = s.kind === KIND.glow, m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...p.color), roughness: s.rough, metalness: s.metal ?? 0, clearcoat: s.coat ?? 0, clearcoatRoughness: 0.05 }), deep = Math.min(...p.size); m.specularIntensity = s.kind === KIND.weave || s.kind === KIND.fuzz || s.kind === KIND.foam ? 0.45 : 1;
  if (s.sheen) { m.sheen = s.sheen * 0.5; m.sheenRoughness = 0.5; m.sheenColor.copy(m.color).lerp(new THREE.Color(1, 1, 1), 0.35); } if (glass) Object.assign(m, { transmission: 1, ior: s.a ?? 1.5, thickness: Math.min(deep, 8), attenuationColor: new THREE.Color(...p.color), attenuationDistance: 0.005 }); if (glow) m.emissive.setRGB(...p.color); if (s.pass) { m.transparent = true; m.opacity = 1 - s.pass * 0.4; }
  patch(m, { sKind: { value: s.kind }, sK: { value: new THREE.Vector4(s.rough, s.a ?? 0, s.b ?? 0, s.c ?? 0) }, sLift: { value: new THREE.Vector3(s.metal ?? 0, s.coat ?? 0, s.sheen ?? 0) }, sSize: { value: new THREE.Vector3(...p.size) }, sMid: { value: new THREE.Vector3(...p.mid) }, sSeed: { value: p.seed }, sEase: { value: easeOf(s, p.size) } }, all, edged && !glass, false); return m;
}
/** The mat it all stands on. It thins out to nothing, so the page behind shows. */
export function floored(all: Shared): THREE.Mesh {
  const m = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.5 }); Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  patch(m, { sKind: { value: KIND.floor }, sK: { value: new THREE.Vector4() }, sLift: { value: new THREE.Vector3() }, sSize: { value: new THREE.Vector3(1, 1, 1) }, sMid: { value: new THREE.Vector3() }, sSeed: { value: 0 }, sEase: { value: 0 } }, all, false, true); const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 72), m); mesh.receiveShadow = true; mesh.renderOrder = -10; return mesh;
}
export function geometryOf(d: Dressed): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3)); g.setAttribute("rim", new THREE.BufferAttribute(d.rim, 3)); d.past.forEach((p, i) => g.setAttribute("past" + i, new THREE.BufferAttribute(p, 4, true))); g.computeBoundingSphere(); return g; }

/** Light and reflections for one sky, made ready once. */
export type Lit = { sky: Sky; room: THREE.Texture; view: THREE.DataTexture; sh: THREE.Vector3[]; key: ReturnType<typeof ambient>["key"] };
/** `sky_` is a scene with nothing but the sky in it. Out of doors that's what's reflected, clouds and all. */
export function lighten(r: THREE.WebGLRenderer, sky: Sky, all?: Shared, sky_?: THREE.Scene): Lit {
  const view = new THREE.DataTexture(half(unrolled(sky, 1024, 512)), 1024, 512, THREE.RGBAFormat, THREE.HalfFloatType); view.mapping = THREE.EquirectangularReflectionMapping; view.minFilter = view.magFilter = THREE.LinearFilter; view.wrapS = THREE.RepeatWrapping; view.needsUpdate = true; const a = ambient(sky), pm = new THREE.PMREMGenerator(r); if (all) breathe(all, sky, a.key); const room = (sky.air && sky_ ? pm.fromScene(sky_, 0, 0.1, 100) : pm.fromEquirectangular(view)).texture; pm.dispose();
  return { sky, room, view, sh: Array.from({ length: 9 }, (_, i) => new THREE.Vector3(a.sh[i * 3], a.sh[i * 3 + 1], a.sh[i * 3 + 2])), key: a.key };
}
