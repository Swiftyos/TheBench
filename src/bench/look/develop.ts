// Turns the raw light into a picture: darkens corners where light can't get in, lays the photograph over the live view once it's ready, and squeezes the brightness into what a screen can show, the way film does.
import * as THREE from "three";
import { FULL } from "./photo";

/** Two things worked out once for everything on screen, at half size and then smoothed: how shut in each spot is, and how much of the big lamp it can see. */
const NEAR = /* glsl */ `
precision highp float; precision highp sampler2D; uniform sampler2D tDepth, tFace, tSun; uniform mat4 uLens, uFlat, uEye, uSun; uniform mat3 uSlope; uniform vec3 uTo; uniform vec2 uSize, uGrain; uniform float uWide, uSoft, uOff, uLit; layout(location = 0) out vec4 o;
vec3 at(vec2 u) { float z = textureLod(tDepth, u, 0.).r; vec4 p = uLens * vec4(vec3(u, z) * 2. - 1., 1.); return p.xyz / p.w; }
vec2 round_(int i, float n, float a) { float r = sqrt((float(i) + .5) / n), t = float(i) * 2.39996323 + a; return vec2(cos(t), sin(t)) * r; }
/* First looks how far off whatever is in the way is, then blurs by that much: sharp where things touch, soft further out. */
float sun(vec3 x, vec3 n, float spin) {
  float nl = dot(n, uTo); if (nl <= 0.) return 0.; vec3 c = (uSun * vec4(x + n * uOff, 1.)).xyz; if (min(c.x, min(c.y, c.z)) < 0. || max(c.x, max(c.y, c.z)) > 1.) return 1.; vec3 m = uSlope * n; vec2 tilt = abs(m.z) > 1e-9 ? clamp(-m.xy / m.z, -6., 6.) : vec2(0.);
  float far = min(.13, uSoft * .2), near = 0., k = 0.; for (int i = 0; i < 16; i++) { vec2 q = round_(i, 16., spin) * far; float d = textureLod(tSun, c.xy + q, 0.).r; if (d < c.z + dot(tilt, q) - .0012 - .004 * length(q)) { near += d; k++; } } if (k < .5) return 1.;
  float w = clamp((c.z - near / k) * uSoft, 1.4 * uGrain.x, far), s = 0.; for (int i = 0; i < 28; i++) { vec2 q = round_(i, 28., spin + 1.) * w; s += step(c.z + dot(tilt, q) - .0005 - .0015 * length(q) / uGrain.x * uGrain.x, textureLod(tSun, c.xy + q, 0.).r); } return s / 28.;
}
void main() {
  vec2 u = gl_FragCoord.xy / uSize; float z = textureLod(tDepth, u, 0.).r; if (z >= 1.) { o = vec4(1., 1., 1e6, 1.); return; } vec3 p = at(u), n = normalize(textureLod(tFace, u, 0.).xyz * 2. - 1.); if (dot(n, p) > 0.) n = normalize(n - p * dot(n, p) / dot(p, p) * 1.02);
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, sum = 0., k = uFlat[1][1] / -p.z * .5, bias = -p.z * .0008;
  for (int i = 0; i < 20; i++) { float f = (float(i) + .5) / 20., a = float(i) * 2.39996 + spin, R = uWide * f * f; vec2 q = u + vec2(cos(a) * uFlat[0][0] / uFlat[1][1], sin(a)) * R * k; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) continue; vec3 v = at(q) - p; float s = dot(v, v), c = max(0., dot(v, n) - bias) / sqrt(s + 1e-12); sum += c * (1. - smoothstep(R * R, R * R * 7., s)); }
  vec3 x = (uEye * vec4(p, 1.)).xyz; o = vec4(clamp(1. - sum / 20. * 1.75, 0., 1.), uLit > .5 ? sun(x, normalize(mat3(uEye) * n), spin) : 1., -p.z, 1.);
}`;
const EVEN = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D tIn, tFace; uniform ivec2 uStep; layout(location = 0) out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy), z = textureSize(tIn, 0) - 1; vec4 c = texelFetch(tIn, p, 0); vec3 n = texelFetch(tFace, p, 0).xyz * 2. - 1.; vec2 s = c.rg; float w = 1.; for (int i = -4; i <= 4; i++) { if (i == 0) continue; ivec2 q = clamp(p + uStep * i, ivec2(0), z); vec4 v = texelFetch(tIn, q, 0); vec3 m = texelFetch(tFace, q, 0).xyz * 2. - 1.; float k = exp(-float(i * i) * .09) * exp(-abs(v.b - c.b) / (c.b * .006 + 1e-6)) * smoothstep(.55, .95, dot(m, n)); s += v.rg * k; w += k; } o = vec4(s / w, c.b, 1.); }`;
const LAST = /* glsl */ `
precision highp float; precision highp sampler2D; uniform sampler2D tLive, tPhoto; uniform float uMix, uFaith, uTone; layout(location = 0) out vec4 o; in vec2 vUv;
${THREE.ShaderChunk.tonemapping_pars_fragment}
/* Half the way film does it, which is kind to bright lights, and half the way shop pictures do, which keeps a colour the colour it is. */
vec3 film(vec3 c) { vec3 n = NeutralToneMapping(c); c = AgXToneMapping(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, 1.24)); c = mix(c, c * c * (3. - 2. * c), .3); return mix(c, n, uTone); }
void main() {
  vec4 a = textureLod(tLive, vUv, 0.); if (uMix > 0.) a = mix(a, textureLod(tPhoto, vUv, 0.), uMix); vec3 c = a.a > 0. ? a.rgb / a.a : vec3(0.);
  if (uFaith > .5) { c *= toneMappingExposure; float m = max(c.r, max(c.g, c.b)); c *= m > .88 ? (1. - .0144 / (m - .76)) / m : 1.; } else c = film(c); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; o = vec4(clamp(c, 0., 1.) * a.a, a.a);
}`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, uv = false) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: uv ? "in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }" : `in vec3 position; ${FULL}`, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

/** What the live view reads the two from. */
export type Near = { tNear: { value: THREE.Texture | null }; uNear: { value: number } };
export class Darkroom {
  private live?: THREE.WebGLRenderTarget; private flat?: THREE.WebGLRenderTarget; private a?: THREE.WebGLRenderTarget; private b?: THREE.WebGLRenderTarget; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.Camera(); private scene = new THREE.Scene(); private blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); private facing = new THREE.MeshNormalMaterial();
  private near = pass(NEAR, Object.fromEntries(["tDepth", "tFace", "tSun", "uLens", "uFlat", "uEye", "uSun", "uSlope", "uTo", "uSize", "uGrain", "uWide", "uSoft", "uOff", "uLit"].map((k) => [k, { value: null as unknown }]))); private even = pass(EVEN, { tIn: { value: null }, tFace: { value: null }, uStep: { value: new THREE.Vector2() } }); private last = pass(LAST, { tLive: { value: null }, tPhoto: { value: null }, uMix: { value: 0 }, uFaith: { value: 0 }, uTone: { value: 0.5 }, toneMappingExposure: { value: 1 } }, true);
  constructor(private r: THREE.WebGLRenderer, private to: Near) { this.blank.needsUpdate = true; this.quad.frustumCulled = false; this.scene.add(this.quad); }
  private draw(m: THREE.Material, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  private size(w: number, h: number) {
    if (this.live?.width === w && this.live.height === h) return; for (const t of [this.live, this.flat, this.a, this.b]) t?.dispose(); this.live = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); const p = Math.ceil(w / 2), q = Math.ceil(h / 2), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
    this.flat = new THREE.WebGLRenderTarget(p, q, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(p, q, THREE.UnsignedIntType) }); this.a = new THREE.WebGLRenderTarget(p, q, o); this.b = new THREE.WebGLRenderTarget(p, q, o);
  }
  /** Draws the scene, and over it `mix` of the photograph. `wide` is how far a corner's shade reaches, metres. `again` keeps the live picture from last time, when nothing in it has moved. */
  show(scene: THREE.Scene, cam: THREE.PerspectiveCamera, sun: THREE.DirectionalLight, o: { behind: THREE.Color; wide: number; soft: number; bright: number; photo?: THREE.Texture; mix?: number; /** Leave colours as they are: they stand for numbers. */ faithful?: boolean; again?: boolean; /** Left out when working out shade: see-through things and hidden walls. */ hidden?: THREE.Object3D[]; /** Only what's on the far side of this is there. */ cut?: THREE.Plane; whole?: THREE.Object3D[] }) {
    const r = this.r, z = r.getDrawingBufferSize(new THREE.Vector2()); this.size(Math.max(1, z.x), Math.max(1, z.y)); const live = this.live!, flat = this.flat!, auto = r.autoClear; r.autoClear = false;
    if (!o.again) {
      // Which way everything faces and how far off it is. This draws the shadows' own picture too, so it isn't drawn twice.
      const gone = (o.hidden ?? []).filter((x) => x.visible), bg = scene.background, fog = scene.fog, off = r.shadowMap.autoUpdate; for (const x of gone) x.visible = false; scene.background = null; scene.fog = null; scene.overrideMaterial = this.facing; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.setRenderTarget(flat); r.setClearColor(0x8080ff, 1); r.clear();
      if (o.cut) { const some = (o.whole ?? []).filter((x) => x.visible); for (const x of some) x.visible = false; r.clippingPlanes = [o.cut]; r.render(scene, cam); r.clippingPlanes = []; for (const x of some) x.layers.enable(1); for (const x of some) x.visible = true; cam.layers.set(1); r.render(scene, cam); cam.layers.set(0); for (const x of some) x.layers.disable(1); } else r.render(scene, cam);
      scene.overrideMaterial = null; scene.background = bg; scene.fog = fog; for (const x of gone) x.visible = true;
      const n = this.near.uniforms, s = sun.shadow, m = new THREE.Matrix3().setFromMatrix4(s.matrix); n.tDepth.value = flat.depthTexture; n.tFace.value = flat.texture; n.tSun.value = s.map?.depthTexture ?? this.blank; n.uLit.value = s.map ? 1 : 0; n.uLens.value = cam.projectionMatrixInverse; n.uFlat.value = cam.projectionMatrix; n.uEye.value = cam.matrixWorld; n.uSun.value = s.matrix; n.uSlope.value = m.invert().transpose(); n.uTo.value = sun.position.clone().sub(sun.target.position).normalize(); n.uSize.value = new THREE.Vector2(flat.width, flat.height); n.uGrain.value = new THREE.Vector2(1 / s.mapSize.x, 1 / s.mapSize.y); n.uWide.value = o.wide; n.uSoft.value = o.soft; n.uOff.value = s.normalBias; this.draw(this.near, this.a!);
      const e = this.even.uniforms; e.tFace.value = flat.texture; e.tIn.value = this.a!.texture; e.uStep.value.set(1, 0); this.draw(this.even, this.b!); e.tIn.value = this.b!.texture; e.uStep.value.set(0, 1); this.draw(this.even, this.a!);
      this.to.tNear.value = this.a!.texture; this.to.uNear.value = 1; r.setRenderTarget(live); r.setClearColor(0, 0); r.clear(); r.setClearColor(o.behind, 1); r.render(scene, cam); r.shadowMap.autoUpdate = off;
    }
    const l = this.last.uniforms; l.tLive.value = live.texture; l.tPhoto.value = o.photo ?? this.blank; l.uMix.value = o.photo ? (o.mix ?? 0) : 0; l.uFaith.value = o.faithful ? 1 : 0; l.toneMappingExposure.value = o.bright; r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); this.draw(this.last, null); r.autoClear = auto;
  }
  /** Just the photograph, onto the canvas. */
  print(photo: THREE.Texture, bright: number) { const r = this.r, l = this.last.uniforms, auto = r.autoClear; r.autoClear = false; l.tLive.value = this.blank; l.tPhoto.value = photo; l.uMix.value = 1; l.uFaith.value = 0; l.toneMappingExposure.value = bright; r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); this.draw(this.last, null); r.autoClear = auto; }
  dispose() { for (const t of [this.live, this.flat, this.a, this.b]) t?.dispose(); for (const m of [this.near, this.even, this.last, this.facing]) m.dispose(); this.blank.dispose(); this.quad.geometry.dispose(); }
}
