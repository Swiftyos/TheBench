// Takes a photograph: follows light from the eye out into the scene, bouncing off things and through glass until it reaches a lamp, thousands of times over, and averages what comes back. Soft shadows, reflections and glow between colours all come out by themselves.
import * as THREE from "three";
import { aimed, unrolled, type Sky } from "./light";
import { KIND, SURFACE, type Paint } from "./surface";
import { ROW, type Tree } from "./tree";

export const FULL = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0., 1.); }`;
const TRACE = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
uniform sampler2D tNode, tPaint, tSky, tShare, tShow; uniform usampler2D tTri, tTo; uniform mat4 uEye, uLens; uniform vec2 uSize, uFocus; uniform uint uTurn; uniform float uFloor, uLine, uReach, uCone; uniform vec3 uHub, uGround; uniform vec4 uCut; uniform int uBounces;
layout(location = 0) out vec4 oLight; layout(location = 1) out vec4 oColor; layout(location = 2) out vec4 oWay;
#define PI 3.14159265
${SURFACE}
// ---- Numbers that look random, spread evenly over all the rays of a dot (Burley's shuffled Sobol points).
uint seed; int dim = 0;
uint rev(uint x) { x = ((x >> 1u) & 0x55555555u) | ((x & 0x55555555u) << 1u); x = ((x >> 2u) & 0x33333333u) | ((x & 0x33333333u) << 2u); x = ((x >> 4u) & 0x0f0f0f0fu) | ((x & 0x0f0f0f0fu) << 4u); x = ((x >> 8u) & 0x00ff00ffu) | ((x & 0x00ff00ffu) << 8u); return (x >> 16u) | (x << 16u); }
uint mixed(uint x, uint s) { x += s; x ^= x * 0x6c50b47cu; x ^= x * 0xb82f1e52u; x ^= x * 0xc7afe638u; x ^= x * 0x8d22f6e6u; return x; }
vec2 two() { uint s = pcg(seed + uint(dim++) * 0x9e3779b9u), i = rev(mixed(rev(uTurn), s)), y = i; y ^= (y >> 1u) & 0x55555555u; y ^= (y >> 2u) & 0x33333333u; y ^= (y >> 4u) & 0x0f0f0f0fu; y ^= (y >> 8u) & 0x00ff00ffu; y ^= (y >> 16u) & 0x0000ffffu; return min(vec2(float(rev(mixed(i, pcg(s + 1u)))), float(rev(mixed(y, pcg(s + 2u))))) * (1. / 4294967296.), vec2(.99999994)); }
// ---- What a ray meets.
struct Hit { float t; int i; vec2 b; };
vec3 unfold(uint k) { vec2 e = (vec2(float(k & 0xffffu), float(k >> 16u)) - 1.) / 65534. * 2. - 1.; vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); if (v.z < 0.) v.xy = (1. - abs(v.yx)) * vec2(v.x >= 0. ? 1. : -1., v.y >= 0. ? 1. : -1.); return normalize(v); }
ivec2 at(int i) { return ivec2(i & ${ROW - 1}, i >> ${Math.log2(ROW)}); }
float meets(int i, vec3 o, vec3 d, out vec2 b) { vec3 p = uintBitsToFloat(texelFetch(tTri, at(i * 4), 0).xyz), e = uintBitsToFloat(texelFetch(tTri, at(i * 4 + 1), 0).xyz) - p, f = uintBitsToFloat(texelFetch(tTri, at(i * 4 + 2), 0).xyz) - p, h = cross(d, f); float a = dot(e, h); if (abs(a) < 1e-12) return -1.; a = 1. / a; vec3 s = o - p; float u = dot(s, h) * a; if (u < 0. || u > 1.) return -1.; vec3 q = cross(s, e); float v = dot(d, q) * a; if (v < 0. || u + v > 1.) return -1.; b = vec2(u, v); return dot(f, q) * a; }
bool gone(vec3 p) { return dot(p, uCut.xyz) > uCut.w; }
void look(vec3 o, vec3 d, inout Hit h) {
  vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-12); int st[44], n = 0, k = 0;
  for (int go = 0; go < 900; go++) {
    ivec2 q = at(k * 4); vec4 a = texelFetch(tNode, q, 0), c = texelFetch(tNode, q + ivec2(2, 0), 0); vec3 b = texelFetch(tNode, q + ivec2(1, 0), 0).xyz, e = texelFetch(tNode, q + ivec2(3, 0), 0).xyz;
    vec3 l = (a.xyz - o) * inv, m = (b - o) * inv, lo = min(l, m), hi = max(l, m); float n0 = max(max(lo.x, lo.y), max(lo.z, 0.)), f0 = min(min(hi.x, hi.y), min(hi.z, h.t)); l = (c.xyz - o) * inv; m = (e - o) * inv; lo = min(l, m); hi = max(l, m); float n1 = max(max(lo.x, lo.y), max(lo.z, 0.)), f1 = min(min(hi.x, hi.y), min(hi.z, h.t));
    bool g0 = n0 <= f0, g1 = n1 <= f1; int r0 = int(a.w), r1 = int(c.w);
    if (g0 && r0 < 0) { int v = -r0 - 1; for (int i = v >> 3, z = i + (v & 7); i < z; i++) { vec2 w; float t = meets(i, o, d, w); if (t > 1e-3 && t < h.t && !gone(o + d * t)) h = Hit(t, i, w); } g0 = false; }
    if (g1 && r1 < 0) { int v = -r1 - 1; for (int i = v >> 3, z = i + (v & 7); i < z; i++) { vec2 w; float t = meets(i, o, d, w); if (t > 1e-3 && t < h.t && !gone(o + d * t)) h = Hit(t, i, w); } g1 = false; }
    if (g0 && g1) { bool f = n0 <= n1; k = f ? r0 : r1; st[n++] = f ? r1 : r0; } else if (g0) k = r0; else if (g1) k = r1; else { if (n == 0) break; k = st[--n]; }
  }
}
// How much of a lamp's light gets through to here. Clear things dim it a little; anything else stops it.
float open(vec3 o, vec3 d) {
  vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-12); int st[44], n = 0, k = 0; float left = 1.;
  for (int go = 0; go < 900; go++) {
    ivec2 q = at(k * 4); vec4 a = texelFetch(tNode, q, 0), c = texelFetch(tNode, q + ivec2(2, 0), 0); vec3 b = texelFetch(tNode, q + ivec2(1, 0), 0).xyz, e = texelFetch(tNode, q + ivec2(3, 0), 0).xyz;
    vec3 l = (a.xyz - o) * inv, m = (b - o) * inv, lo = min(l, m), hi = max(l, m); bool g0 = max(max(lo.x, lo.y), max(lo.z, 0.)) <= min(hi.x, min(hi.y, hi.z)); l = (c.xyz - o) * inv; m = (e - o) * inv; lo = min(l, m); hi = max(l, m); bool g1 = max(max(lo.x, lo.y), max(lo.z, 0.)) <= min(hi.x, min(hi.y, hi.z)); int r0 = int(a.w), r1 = int(c.w);
    if (g0 && r0 < 0) { int v = -r0 - 1; for (int i = v >> 3, z = i + (v & 7); i < z; i++) { vec2 w; float t = meets(i, o, d, w); if (t > 1e-3 && !gone(o + d * t)) { if ((texelFetch(tTri, at(i * 4 + 3), 0).x >> 31u) == 0u) return 0.; left *= .84; } } g0 = false; }
    if (g1 && r1 < 0) { int v = -r1 - 1; for (int i = v >> 3, z = i + (v & 7); i < z; i++) { vec2 w; float t = meets(i, o, d, w); if (t > 1e-3 && !gone(o + d * t)) { if ((texelFetch(tTri, at(i * 4 + 3), 0).x >> 31u) == 0u) return 0.; left *= .84; } } g1 = false; }
    if (g0 && g1) { k = r0; st[n++] = r1; } else if (g0) k = r0; else if (g1) k = r1; else { if (n == 0) break; k = st[--n]; }
  } return left;
}
// ---- The lamps.
vec2 where(vec3 d) { return vec2(atan(d.z, d.x) / (2. * PI) + .5, asin(clamp(d.y, -1., 1.)) / PI + .5); }
vec3 sky(vec3 d) { return textureLod(tSky, where(d), 0.).rgb; }
float chance(vec3 d) { vec2 w = where(d); ivec2 z = textureSize(tShare, 0); return texelFetch(tShare, ivec2(min(w * vec2(z), vec2(z) - 1.)), 0).r * float(z.x * z.y) / (2. * PI * PI * max(sqrt(max(0., 1. - d.y * d.y)), 1e-4)); }
vec3 lamp(vec2 u, out float p) { ivec2 z = textureSize(tShare, 0); float s = u.x * 65536.; int i = int(s), k = int(texelFetch(tTo, ivec2(i & 255, i >> 8), 0).r); vec2 w = (vec2(float(k % z.x), float(k / z.x)) + vec2(fract(s), u.y)) / vec2(z); float v = (w.y - .5) * PI, a = (w.x - .5) * 2. * PI, c = cos(v); vec3 d = vec3(c * cos(a), sin(v), c * sin(a)); p = chance(d); return d; }
// ---- How surfaces throw light about.
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float p5(float x) { x = clamp(1. - x, 0., 1.); float y = x * x; return y * y * x; }
float spread(float nh, float a) { float b = a * a, d = nh * nh * (b - 1.) + 1.; return b / (PI * d * d); }
float hidden(float nv, float a) { float b = a * a; return 2. * nv / (nv + sqrt(b + (1. - b) * nv * nv)); }
mat3 frame(vec3 n) { float s = n.z >= 0. ? 1. : -1., a = -1. / (s + n.z), b = n.x * n.y * a; return mat3(vec3(1. + s * n.x * n.x * a, s * b, -s * n.x), vec3(b, s + n.y * n.y * a, -n.y), n); }
vec3 facet(vec3 v, float a, vec2 u) { vec3 h = normalize(vec3(a * v.xy, v.z)); float l = dot(h.xy, h.xy); vec3 x = l > 0. ? vec3(-h.y, h.x, 0.) / sqrt(l) : vec3(1., 0., 0.), y = cross(h, x); float r = sqrt(u.x), f = 2. * PI * u.y, p = r * cos(f), q = r * sin(f), s = .5 * (1. + h.z); q = (1. - s) * sqrt(1. - p * p) + s * q; vec3 n = p * x + q * y + sqrt(max(0., 1. - p * p - q * q)) * h; return normalize(vec3(a * n.xy, max(1e-6, n.z))); }
struct Stuff { float shy; vec3 c, f0; float a, dull, coat, sheen, pc, ps; };
Stuff stuff(Skin s, float nv, int kind) { Stuff m; m.shy = 1.; m.dull = 1. - s.metal; m.c = s.c; m.a = max(s.rough * s.rough, .0016); m.f0 = mix(vec3(kind == ${KIND.weave} || kind == ${KIND.fuzz} || kind == ${KIND.foam} ? .02 : .042), s.c, s.metal); m.coat = s.coat; m.sheen = s.sheen; float f = lum(m.f0) + (1. - lum(m.f0)) * p5(nv), d = lum(m.c) * m.dull * (1. - f); m.ps = m.dull <= .01 ? 1. : clamp(f / (f + d + 1e-4), .1, .9); m.pc = m.coat > 0. ? clamp(m.coat * (.04 + .96 * p5(nv)) * 1.6, .12, .9) : 0.; return m; }
#define COAT .0025
/* Light from l thrown towards v, times how squarely it lands; and how likely we were to have sent a ray there. */
vec3 thrown(Stuff m, vec3 n, vec3 cn, vec3 v, vec3 l, out float p) {
  p = 0.; float nl = dot(n, l), nv = max(dot(n, v), 1e-3); vec3 o = vec3(0.), h = normalize(v + l); float vh = max(dot(v, h), 0.), under = 1.;
  if (m.coat > 0.) { float cl = dot(cn, l), cv = max(dot(cn, v), 1e-3), ch = max(dot(cn, h), 0.); under = 1. - m.coat * (.04 + .96 * p5(cv)); if (cl > 0.) { float d = spread(ch, COAT), g = hidden(cv, COAT); o += m.coat * (.04 + .96 * p5(vh)) * d * g * hidden(cl, COAT) / (4. * cv); p += m.pc * d * g / (4. * cv); } }
  if (nl > 0.) { float nh = max(dot(n, h), 0.), d = spread(nh, m.a), g = hidden(nv, m.a); vec3 f = (m.f0 + (1. - m.f0) * p5(vh)) * m.shy; o += under * (f * d * g * hidden(nl, m.a) / (4. * nv) + (m.c * m.dull * (1. - lum(f)) + m.sheen * mix(vec3(1.), m.c, .5) * p5(max(dot(l, h), 0.)) + m.sheen * m.c * .5 * p5(nv)) * nl / PI); p += (1. - m.pc) * (m.ps * d * g / (4. * nv) + (1. - m.ps) * nl / PI); }
  return o;
}
vec4 pt(int i, int k) { return texelFetch(tPaint, ivec2(k, i), 0); }
void main() {
  ivec2 xy = ivec2(gl_FragCoord.xy); seed = pcg(uint(xy.x) + pcg(uint(xy.y)) * 7u); vec2 u = two(); u = vec2(u.x < .5 ? sqrt(2. * u.x) - 1. : 1. - sqrt(2. - 2. * u.x), u.y < .5 ? sqrt(2. * u.y) - 1. : 1. - sqrt(2. - 2. * u.y)) * .85;
  vec4 e = uLens * vec4((gl_FragCoord.xy + u) / uSize * 2. - 1., 0., 1.); vec3 o = uEye[3].xyz, d = normalize(mat3(uEye) * (e.xyz / e.w)), eye = -normalize(uEye[2].xyz); float run = 0.;
  if (uFocus.x > 0.) { vec2 r = two(); float a = 2. * PI * r.x; vec3 aim = o + d * (uFocus.y / max(dot(d, eye), .1)); o += (uEye[0].xyz * cos(a) + uEye[1].xyz * sin(a)) * uFocus.x * sqrt(r.y); d = normalize(aim - o); }
  vec3 L = vec3(0.), T = vec3(1.), color = vec3(0.), way = vec3(0.); float seen = 0., p = 0., far = 0., wide = uCone; /* Light that has come through glass after a dull surface was already counted when we asked how much of the lamp could be seen. */ bool direct = true, first = true, via = false, dull = false; int through = 0;
  for (int b = 0; b <= uBounces; b++) {
    Hit h = Hit(1e20, -1, vec2(0.)); look(o, d, h); float tf = d.z < -1e-5 ? (uFloor - o.z) / d.z : -1.; bool ground = tf > 1e-3 && tf < h.t; float t = ground ? tf : h.t;
    if (h.i < 0 && !ground) { if (first || via) break; vec3 s = sky(d); L += T * min(s * (direct ? 1. : p / (p + chance(d))), vec3(direct ? 40. : 30.)); break; }
    run += t; vec3 x = o + d * t, v = -d, ng, n; float px = max(run * wide, .004), hide = 1., lit = 1.; Skin s; int kind; vec3 cn; vec4 k1 = vec4(0.);
    if (ground) {
      float r = length(x.xy - uHub.xy); hide = 1. - smoothstep(uReach * .3, uReach, r); if (first) { seen = hide; if (hide <= 0.) break; } kind = ${KIND.floor}; ng = n = cn = vec3(0., 0., 1.); float q; vec3 c = mix(uGround, ruled(x.xy - uHub.xy, px / max(-d.z, .08), uLine, uGround, q), .55); lit = pool(r, uReach); s = Skin(c * lit, q, 0., 0., 0.);
    } else {
      uvec4 m = texelFetch(tTri, at(h.i * 4 + 3), 0); int id = int(m.x & 0x7fffffffu); uvec4 a = texelFetch(tTri, at(h.i * 4), 0), bb = texelFetch(tTri, at(h.i * 4 + 1), 0), c = texelFetch(tTri, at(h.i * 4 + 2), 0); vec3 A = uintBitsToFloat(a.xyz), B = uintBitsToFloat(bb.xyz), C = uintBitsToFloat(c.xyz), w = vec3(1. - h.b.x - h.b.y, h.b), cr = cross(B - A, C - A); float two_ = length(cr); ng = cr / two_; n = normalize(unfold(a.w) * w.x + unfold(bb.w) * w.y + unfold(c.w) * w.z);
      vec4 k0 = pt(id, 0), k2 = pt(id, 2), k3 = pt(id, 3), r0 = pt(id, 4), r1 = pt(id, 5), r2 = pt(id, 6), k7 = pt(id, 7); k1 = pt(id, 1); kind = int(k0.w);
      if (k2.w > 0. && through < 6 && two().x < k2.w) { through++; o = x + d * .02; b--; continue; }
      bool back = dot(ng, v) < 0.; mat3 R = transpose(mat3(r0.xyz, r1.xyz, r2.xyz)); vec3 lp = vec3(dot(r0.xyz, x) + r0.w, dot(r1.xyz, x) + r1.w, dot(r2.xyz, x) + r2.w); float up = max(abs(dot(ng, v)), .12), fp = b == 0 || direct ? px / sqrt(up) : max(px * 3., 1.5);
      if (kind != ${KIND.glass}) { vec3 far3 = vec3(m.y != 0u ? w.z * two_ / length(B - A) : 1e4, m.z != 0u ? w.x * two_ / length(C - B) : 1e4, m.w != 0u ? w.y * two_ / length(A - C) : 1e4); if (min(far3.x, min(far3.y, far3.z)) < 1e3) n = eased(n, far3, m.y != 0u ? unfold(m.y) : n, m.z != 0u ? unfold(m.z) : n, m.w != 0u ? unfold(m.w) : n, clamp(fp * 1.3, k7.x, k7.x * 3.)); }
      cn = n; vec3 ln = R * n; s = skin(kind, k0.rgb, k1, k3.xyz, k3.w, lp, ln, fp, k2.xyz); if (b < 2 && direct || b == 0) n = normalize(transpose(R) * bumped(kind, k1, k3.xyz, k3.w, lp, ln, fp));
      if (kind == ${KIND.glow}) { vec3 q = k0.rgb * k7.y; if (first) { color = vec3(1.); way = ng; far = run; seen = 1.; } L += T * q; break; }
      if (kind == 20) { vec2 uv = (lp.xy / k3.xy + .5) * k1.zw + k1.xy; vec3 q = back ? vec3(0.) : pow(textureLod(tShow, uv, 0.).rgb, vec3(2.2)); L += T * q * 1.15; s = Skin(vec3(.012), .1, 0., 1., 0.); }
      if (back && kind != ${KIND.glass}) { ng = -ng; n = -n; cn = -cn; }
      if (kind == ${KIND.glass}) {
        // In at one side and out at the other, bent both times, with some thrown back each time.
        if (first) { color = vec3(1.); way = back ? -ng : ng; far = run; seen = 1.; first = false; } vec3 q = back ? -n : n; if (dot(q, v) < .001) q = back ? -ng : ng; vec2 r = two(); if (k1.x > .01) { mat3 F = frame(q); vec3 lv = v * F; if (lv.z > 0.) q = F * facet(lv, k1.x * k1.x, r); } if (back) T *= pow(max(k0.rgb, vec3(.02)), vec3(t / 5.)); float i = back ? k1.y : 1. / k1.y, c1 = clamp(dot(q, v), 0., 1.), s2 = i * i * (1. - c1 * c1), F = 1., c2 = 0.; if (s2 < 1.) { c2 = sqrt(1. - s2); float a1 = (i * c1 - c2) / (i * c1 + c2), a2 = (c1 - i * c2) / (c1 + i * c2); F = .5 * (a1 * a1 + a2 * a2); }
        bool turned = two().x < F; d = turned ? reflect(d, q) : normalize(i * d + (i * c1 - c2) * q); o = x + (dot(d, ng) > 0. ? ng : -ng) * .01; if (dull) via = true; else direct = true; if (++through > 14) break; if (through < 10) b--; continue;
      }
    }
    if (dot(n, v) < .02) n = normalize(n + v * (.02 - dot(n, v) + .001)); if (first) { color = mix(s.c, vec3(1.), s.coat * .15); way = n; far = run; first = false; seen = ground ? hide : 1.; }
    Stuff m = stuff(s, max(dot(n, v), 0.), kind); if (ground) m.shy = lit; vec3 start = x + ng * max(.004, run * 2e-6); float q; vec3 l = lamp(two(), q);
    if (dot(l, ng) > 0. && q > 0.) { float w; vec3 f = thrown(m, n, cn, v, l, w); if (lum(f) > 1e-5) { float g = l.z < 0. && (uFloor - start.z) / l.z > 0. ? 0. : open(start, l); if (g > 0.) L += min(T * f * sky(l) * g / (q + w), vec3(b == 0 ? 60. : 8.)); } }
    vec2 r = two(), pick_ = two(); dull = pick_.x >= m.pc && m.a > .03; via = false; if (pick_.x < m.pc) { mat3 F = frame(cn); l = reflect(-v, F * facet(v * F, COAT, r)); } else if ((pick_.x - m.pc) / (1. - m.pc) < m.ps) { mat3 F = frame(n); l = reflect(-v, F * facet(v * F, m.a, r)); } else { float a = 2. * PI * r.x, c = sqrt(r.y); l = frame(n) * vec3(c * cos(a), c * sin(a), sqrt(1. - r.y)); }
    if (dot(l, ng) <= 0.) break; vec3 f = thrown(m, n, cn, v, l, p); if (p <= 0.) break; T *= f / p; if (!(lum(T) > 1e-4)) break; direct = false; if (b > 1) { float live = min(.95, max(T.x, max(T.y, T.z))); if (pick_.y > live) break; T /= live; } o = start; d = l; wide = max(wide, m.a * .02);
  }
  if (any(isnan(L)) || any(isinf(L))) L = vec3(0.); oLight = vec4(L, 1.) * vec4(vec3(seen), seen); oColor = vec4(color, 1.); oWay = vec4(way, far);
}`;

/** Smooths the last of the speckle out of flat areas, without crossing from one thing to another. */
const CALM = /* glsl */ `
precision highp float; precision highp sampler2D; uniform sampler2D tIn, tColor, tWay; uniform int uGap; uniform float uFirm; layout(location = 0) out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), z = textureSize(tIn, 0); vec4 k = texelFetch(tColor, p, 0), w = texelFetch(tWay, p, 0) / max(k.a, 1.), c = texelFetch(tIn, p, 0); if (c.a <= 0.) { o = c; return; } float l = dot(c.rgb, vec3(.3, .6, .1)), s = 1.; vec3 sum = c.rgb;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { if (i == 0 && j == 0) continue; ivec2 q = p + ivec2(i, j) * uGap; if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, z))) continue; vec4 e = texelFetch(tIn, q, 0); if (e.a <= 0.) continue; float n = max(texelFetch(tColor, q, 0).a, 1.); vec4 v = texelFetch(tWay, q, 0) / n; float m = dot(e.rgb, vec3(.3, .6, .1)), a = float(i * i + j * j);
    float f = exp(-a * .22) * pow(clamp(dot(v.xyz, w.xyz), 0., 1.), 48.) * exp(-abs(v.w - w.w) / (w.w * .002 * float(uGap) + 1e-3)) * exp(-abs(m - l) / (l + .04) * uFirm); s += f; sum += e.rgb * f; } o = vec4(sum / s, c.a);
}`;
/** Light alone, with the colours of things taken out, so colours stay crisp while the light is smoothed. */
const SPLIT = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D tLight, tColor; layout(location = 0) out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(tColor, p, 0), l = texelFetch(tLight, p, 0); float n = max(c.a, 1.); o = l.a > 0. ? vec4(l.rgb / l.a / max(c.rgb / n, vec3(.015)), l.a / n) : vec4(0.); }`;
/** And put back together. */
const JOIN = /* glsl */ `precision highp float; precision highp sampler2D; uniform sampler2D tIn, tLight, tColor; uniform float uRaw; layout(location = 0) out vec4 o; void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(tColor, p, 0), l = texelFetch(tLight, p, 0), s = texelFetch(tIn, p, 0); float n = max(c.a, 1.); vec3 raw = l.rgb / n; o = vec4(mix(s.rgb * max(c.rgb / n, vec3(.015)) * s.a, raw, uRaw), l.a / n); }`;

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `in vec3 position; ${FULL}`, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more });
const table = (data: Float32Array | Uint32Array, w: number, h: number, format: THREE.PixelFormat, type: THREE.TextureDataType, inside?: THREE.PixelFormatGPU) => { const t = new THREE.DataTexture(data as Float32Array<ArrayBuffer>, w, h, format, type); if (inside) t.internalFormat = inside; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
const skies = new WeakMap<Sky, { sky: THREE.DataTexture; share: THREE.DataTexture; to: THREE.DataTexture }>();
function skyTables(s: Sky) { let t = skies.get(s); if (!t) { const a = aimed(s), sky = new THREE.DataTexture(half(unrolled(s, 1024, 512)), 1024, 512, THREE.RGBAFormat, THREE.HalfFloatType); sky.minFilter = sky.magFilter = THREE.LinearFilter; sky.wrapS = THREE.RepeatWrapping; sky.generateMipmaps = false; sky.needsUpdate = true; t = { sky, share: table(a.share, a.w, a.h, THREE.RedFormat, THREE.FloatType, "R32F"), to: table(a.to, 256, 256, THREE.RedIntegerFormat, THREE.UnsignedIntType, "R32UI") }; skies.set(s, t); } return t; }
export const half = (f: Float32Array): Uint16Array<ArrayBuffer> => { const o = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(Math.min(65000, f[i])); return o; };

/** One paint and where its part is: from the room to the middle of the part, three rows of four. */
export type Coat = { paint: Paint; from: number[]; /** How rounded its edges are, mm. */ ease: number; glow?: number; /** A corner of the picture of all the screens: x, y, width, height, as shares. */ show?: [number, number, number, number] };
export type Shoot = { tree: Tree; coats: Coat[]; sky: Sky; /** Where the ground is, how far apart its lines are, where it fades out, and the spot it's centred on. All mm. */ floor: number; line: number; reach: number; hub: [number, number, number]; ground: [number, number, number]; shows?: THREE.Texture; cut?: [number, number, number, number] };

export class Photo {
  /** Rays sent through each dot so far. */ count = 0; private sum?: THREE.WebGLRenderTarget; private a?: THREE.WebGLRenderTarget; private b?: THREE.WebGLRenderTarget; private done?: THREE.WebGLRenderTarget; private row = 0; private share = 0.12; private kept: THREE.Texture[] = []; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.Camera(); private scene = new THREE.Scene(); private shot?: Shoot; private calmed = -1; ready = false;
  private none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); private trace = pass(TRACE, Object.fromEntries(["tNode", "tPaint", "tSky", "tShare", "tShow", "tTri", "tTo", "uEye", "uLens", "uSize", "uFocus", "uTurn", "uFloor", "uLine", "uReach", "uCone", "uHub", "uGround", "uCut", "uBounces"].map((k) => [k, { value: null as unknown }])), { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  private calm = pass(CALM, { tIn: { value: null }, tColor: { value: null }, tWay: { value: null }, uGap: { value: 1 }, uFirm: { value: 1 } }); private split = pass(SPLIT, { tLight: { value: null }, tColor: { value: null } }); private join = pass(JOIN, { tIn: { value: null }, tLight: { value: null }, tColor: { value: null }, uRaw: { value: 0 } });
  constructor(private r: THREE.WebGLRenderer) { this.none.needsUpdate = true; this.quad.frustumCulled = false; this.scene.add(this.quad); }
  /** Some old or odd graphics chips can't add up numbers this fine. They keep the live view. */
  static can(r: THREE.WebGLRenderer) { const g = r.getContext(); return !!(g.getExtension("EXT_color_buffer_float") && g.getExtension("EXT_float_blend")); }
  /** Turns the program into something the graphics chip can run. It takes a second or so, and doesn't hold anything up. */
  async warm() { if (this.ready) return; this.quad.material = this.trace; this.uniforms(); try { await this.r.compileAsync(this.scene, this.cam); } catch { /* It'll be done on first use. */ } this.ready = true; }
  private uniforms(): Record<string, THREE.IUniform> { return this.trace.uniforms; }
  load(s: Shoot) {
    for (const t of this.kept) t.dispose(); this.kept = []; this.shot = s; const u = this.uniforms(), n = Math.max(1, s.coats.length), p = new Float32Array(8 * n * 4); s.coats.forEach(({ paint: c, from: m, ease, glow, show }, i) => { const k = c.s; p.set([...c.color, k.kind, k.rough, k.a ?? 0, k.b ?? 0, k.c ?? 0, k.metal ?? 0, k.coat ?? 0, k.sheen ?? 0, k.pass ?? 0, ...c.size, c.seed, ...m, ease, glow ?? 0, 0, 0], i * 32); if (show) p.set([...show], i * 32 + 4); });
    const sky = skyTables(s.sky), node = table(s.tree.nodes, ROW, s.tree.nodes.length / 4 / ROW, THREE.RGBAFormat, THREE.FloatType, "RGBA32F"), tri = table(s.tree.tris, ROW, s.tree.tris.length / 4 / ROW, THREE.RGBAIntegerFormat, THREE.UnsignedIntType, "RGBA32UI"), paint = table(p, 8, n, THREE.RGBAFormat, THREE.FloatType, "RGBA32F"); this.kept.push(node, tri, paint);
    u.tNode.value = node; u.tTri.value = tri; u.tPaint.value = paint; u.tSky.value = sky.sky; u.tShare.value = sky.share; u.tTo.value = sky.to; u.tShow.value = s.shows ?? this.none; u.uFloor.value = s.floor; u.uLine.value = s.line; u.uReach.value = s.reach; u.uHub.value = new THREE.Vector3(...s.hub); u.uGround.value = new THREE.Vector3(...s.ground); u.uCut.value = new THREE.Vector4(...(s.cut ?? [0, 0, 0, 1])); u.uBounces.value = 6; this.count = this.row = 0; this.calmed = -1; this.share = Math.min(this.share, 0.08);
  }
  get loaded() { return !!this.shot; }
  /** Points it, in metres as the live view has it, and starts again. `lens` is how wide the opening is, mm: the wider, the more the background blurs. */
  aim(cam: THREE.PerspectiveCamera, w: number, h: number, focus = 0, lens = 0) {
    if (!this.sum || this.sum.width !== w || this.sum.height !== h) { for (const t of [this.sum, this.a, this.b, this.done]) t?.dispose(); const o = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const; this.sum = new THREE.WebGLRenderTarget(w, h, { ...o, count: 3, type: THREE.FloatType }); [this.a, this.b] = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.HalfFloatType })); this.done = new THREE.WebGLRenderTarget(w, h, { ...o, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    cam.updateMatrixWorld(); const u = this.uniforms(), e = cam.matrixWorld.clone(), k = e.elements; k[12] *= 1000; k[13] *= 1000; k[14] *= 1000; u.uEye.value = e; u.uLens.value = cam.projectionMatrixInverse.clone(); u.uSize.value = new THREE.Vector2(w, h); u.uFocus.value = new THREE.Vector2(lens, focus * 1000); u.uCone.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h; this.count = this.row = 0; this.calmed = -1; this.share = Math.min(this.share, 0.25);
    const was = this.r.getRenderTarget(), c = new THREE.Color(), a = this.r.getClearAlpha(); this.r.getClearColor(c); this.r.setRenderTarget(this.sum); this.r.setClearColor(0, 0); this.r.clear(true, false, false); this.r.setRenderTarget(was); this.r.setClearColor(c, a);
  }
  private draw(m: THREE.Material, to: THREE.WebGLRenderTarget) { const was = this.r.getRenderTarget(), auto = this.r.autoClear, tm = this.r.toneMapping; this.r.autoClear = false; this.r.toneMapping = THREE.NoToneMapping; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); this.r.setRenderTarget(was); this.r.autoClear = auto; this.r.toneMapping = tm; }
  /** Adds some light: a strip on a slow machine, a few whole passes on a quick one. Nothing more is asked for until the last lot is done, and how long that took says how much to ask for next. So a model on the same graphics chip gets its turn, and no single job is ever long enough for the system to step in and stop it. `ms` is how long the last frame took. Gives back whether that finished a whole pass. */
  step(ms: number): boolean {
    const t = this.sum, g = this.r.getContext() as WebGL2RenderingContext; if (!t || !this.shot || g.isContextLost()) return false;
    if (this.fence) { const s = g.clientWaitSync(this.fence, 0, 0); if (s === g.TIMEOUT_EXPIRED) { this.held++; return false; } g.deleteSync(this.fence); this.fence = null; const took = performance.now() - this.sent; this.share = took < Math.min(34, Math.max(17, ms) * 1.4) + 4 ? Math.min(this.most, this.share * 1.25) : Math.max(0.01, this.share * (took > 70 ? 0.4 : took > 45 ? 0.6 : 0.8)); }
    let left = Math.max(8, Math.ceil(t.height * this.share)), done = false; t.scissorTest = true; while (left > 0) { const h = Math.min(t.height - this.row, left); this.uniforms().uTurn.value = this.count; t.scissor.set(0, this.row, t.width, h); this.draw(this.trace, t); left -= h; this.row += h; if (this.row >= t.height) { this.row = 0; this.count++; done = true; } } t.scissorTest = false;
    this.fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); this.sent = performance.now(); g.flush(); return done;
  }
  private fence: WebGLSync | null = null; private sent = 0; /** How often the chip was still busy when asked. */ held = 0; /** Whole passes at once, at most. */ most = 3;
  /** The picture so far. */
  develop(): THREE.Texture {
    const { sum, a, b, done } = this; if (!sum || !a || !b || !done) return this.none; if (this.calmed === this.count) return done.texture; this.calmed = this.count; const [light, color, way] = sum.textures, raw = Math.min(1, Math.max(0, (this.count - 48) / 260));
    this.split.uniforms.tLight.value = light; this.split.uniforms.tColor.value = color; this.draw(this.split, a); let from = a, to = b; const u = this.calm.uniforms; u.tColor.value = color; u.tWay.value = way; for (const gap of raw >= 1 ? [] : [1, 2, 4, 8]) { u.tIn.value = from.texture; u.uGap.value = gap; u.uFirm.value = Math.sqrt(this.count) * 0.34; this.draw(this.calm, to); [from, to] = [to, from]; }
    const j = this.join.uniforms; j.tIn.value = from.texture; j.tLight.value = light; j.tColor.value = color; j.uRaw.value = raw; this.draw(this.join, done); return done.texture;
  }
  dispose() { for (const t of [this.sum, this.a, this.b, this.done]) t?.dispose(); for (const t of this.kept) t.dispose(); this.trace.dispose(); this.calm.dispose(); this.split.dispose(); this.join.dispose(); this.none.dispose(); this.quad.geometry.dispose(); }
}
