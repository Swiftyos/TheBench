// Draws the trees that grow.ts grows, and hedges, for the places things are tested in. A tree one metre tall is made once and stretched to size. Metres, z up.
import * as THREE from "three";
import { cross, dice, grow, unit, type Limb, type Sort, type V } from "./grow";
import { madeOf, type Shared } from "./skin";

export type { Sort } from "./grow";
type Tree = { leaves: THREE.BufferGeometry; wood: THREE.BufferGeometry };

/** Sprays of leaves, each one a little card with a twig up the middle of it. `n` is the way the whole bough bulges there, so it's lit as one soft mass and not as confetti. `light` is how far it is out of the shade of the rest. */
class Sprays {
  pos: number[] = [];
  nor: number[] = [];
  tag: number[] = [];
  ix: number[] = [];
  add(at: V, n: V, face: V, grow: V, size: number, light: number, hue: number) {
    const y = unit(grow), x = unit(cross(y, Math.abs(y[0] * face[0] + y[1] * face[1] + y[2] * face[2]) > 0.97 ? [y[2], y[0], y[1]] : face)), i = this.pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = (u * size) / 2, q = (v * size) / 2;
      this.pos.push(at[0] + x[0] * p + y[0] * q, at[1] + x[1] * p + y[1] * q, at[2] + x[2] * p + y[2] * q);
      this.nor.push(...n);
      this.tag.push(u, v, light, hue);
    }
    this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("tag", new THREE.Float32BufferAttribute(this.tag, 4));
    g.setIndex(this.ix);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
/** Round, tapering limbs through a line of spots. Thick ones are rounder. */
function limbs(list: Limb[], coarse: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], ix: number[] = [];
  for (const { at, r } of list) {
    const sides = Math.max(3, Math.round((r[0] > 0.011 ? 14 : r[0] > 0.004 ? 7 : 4) * coarse));
    let base = pos.length / 3, x: V = [1, 0, 0];
    at.forEach((p, i) => {
      const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      // Each ring starts from the same side as the one before, so the bark doesn't twist.
      const y = unit(cross(d, Math.abs(d[0] * x[0] + d[1] * x[1] + d[2] * x[2]) > 0.97 ? [0, 1, 0] : x));
      x = cross(y, d);
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), n: V = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s];
        pos.push(p[0] + n[0] * r[i], p[1] + n[1] * r[i], p[2] + n[2] * r[i]);
        nor.push(...n);
      }
    });
    for (let i = 0; i + 1 < at.length; i++, base += sides + 1) for (let k = 0; k < sides; k++) { const a = base + k, b = a + sides + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
const made = new Map<string, Tree>();
/** `fine` is how much of it is drawn, against a tree close enough to stand under. With fewer sprays each one's bigger, so the crown looks just as full. */
export function tree(sort: Sort, seed: number, fine = 1): Tree {
  const id = `${sort} ${seed} ${fine}`, had = made.get(id);
  if (had) return had;
  const g = grow(sort, seed), s = new Sprays(), n = Math.round(g.sprays.length * Math.min(1, fine)), big = 1 / Math.sqrt(Math.min(1, fine)) ** 0.85;
  for (const p of g.sprays.slice(0, n)) s.add(p.at, p.bulge, p.face, p.grow, p.size * big, p.light, p.hue);
  const t = { leaves: s.done(), wood: limbs(fine < 0.2 ? g.limbs.slice(0, 7) : fine < 0.6 ? [...g.limbs.slice(0, Math.ceil(g.limbs.length * 0.35)), ...g.roots] : [...g.limbs, ...g.roots], fine < 0.2 ? 0.4 : fine < 0.6 ? 0.6 : 1) };
  made.set(id, t);
  return t;
}
/** A clipped hedge: x long, y thick, z tall, standing on the ground. */
export function hedge(long: number, thick: number, tall: number, seed = 1): THREE.BufferGeometry {
  const r = dice(seed), s = new Sprays(), wild = (k: number) => (r() - 0.5) * k;
  const faces: [number, (u: number, v: number) => V, V][] = [
    [long * tall, (u, v) => [(u - 0.5) * long, -thick / 2, v * tall], [0, -1, 0]],
    [long * tall, (u, v) => [(u - 0.5) * long, thick / 2, v * tall], [0, 1, 0]],
    [long * thick, (u, v) => [(u - 0.5) * long, (v - 0.5) * thick, tall], [0, 0, 1]],
    [thick * tall, (u, v) => [-long / 2, (u - 0.5) * thick, v * tall], [-1, 0, 0]],
    [thick * tall, (u, v) => [long / 2, (u - 0.5) * thick, v * tall], [1, 0, 0]],
  ];
  for (const [area, at, n] of faces)
    for (let i = 0; i < area * 150; i++) {
      const v = r(), p = at(r(), v), k = wild(0.09) + Math.sin(p[0] * 2.1 + seed) * 0.03, stray = r() < 0.03 ? 0.07 : 0;
      s.add([p[0] + n[0] * (k + stray), p[1] + n[1] * (k + stray), p[2] + n[2] * (k + stray) + wild(0.03)], unit([n[0] + wild(0.5), n[1] + wild(0.5), n[2] + 0.3 + wild(0.4)]), [n[0] + wild(1.2), n[1] + wild(1.2), n[2] + wild(1.2)], [n[0] * 0.6 + wild(1.2), n[1] * 0.6 + wild(1.2), 0.7 + wild(0.9)], 0.1 + 0.07 * r(), n[2] ? 0.95 : 0.4 + 0.5 * Math.min(1, p[2] / tall), r());
    }
  return s.done();
}

/** What the leaves on a twig look like. `round_` is half how wide one is against its length, `n` how many there are, `long` how long each is against the card, and `cut` how deep its lobes are. */
const LEAF: Record<Exclude<Sort, "pine"> | "hedge", { n: number; long: number; round_: number; cut: number; tip: number }> = {
  broad: { n: 9, long: 0.52, round_: 0.3, cut: 0.34, tip: 0.1 }, // an oak's, with lobes
  ash: { n: 13, long: 0.46, round_: 0.17, cut: 0, tip: 0.35 }, // narrow, in pairs
  tall: { n: 12, long: 0.32, round_: 0.38, cut: 0.05, tip: 0.5 }, // a birch's, small and pointed
  poplar: { n: 10, long: 0.36, round_: 0.42, cut: 0, tip: 0.4 },
  thorn: { n: 14, long: 0.3, round_: 0.34, cut: 0.3, tip: 0.1 },
  hedge: { n: 13, long: 0.34, round_: 0.27, cut: 0, tip: 0.2 },
};
const twig = (k: (typeof LEAF)["broad"], blooms: boolean) => /* glsl */ `
  float edge = .035 * (1.2 - q.y) - abs(q.x + .05 * sin(q.y * 3. + vTag.w * 20.)); if (q.y > .72) edge = -1.; vLeaf = -1.;
  for (int i = 0; i < ${k.n}; i++) {
    float t = (float(i) + .5) / ${k.n.toFixed(1)}, side = (i & 1) == 0 ? 1. : -1., wob = fract(sin(float(i) * 12.99 + vTag.w * 78.2) * 437.6), a = side * mix(1.25, .12, t * t) + (wob - .5) * .5, L = ${k.long.toFixed(2)} * (.8 + .4 * wob) * (1. - .25 * t);
    vec2 w = q - vec2(0., mix(-.86, .62, t)); w = vec2(w.x * cos(a) - w.y * sin(a), w.x * sin(a) + w.y * cos(a)); float s = w.y / L; if (s < 0. || s > 1.) continue;
    float wide = L * ${k.round_.toFixed(2)} * pow(sin(3.1416 * pow(s, ${(1 - k.tip * 0.45).toFixed(3)})), ${(0.7 + k.tip).toFixed(2)}) * (1. ${k.cut ? `- ${k.cut.toFixed(2)} * (.5 + .5 * cos(s * 25.))` : ""}), e = wide - abs(w.x); if (e > edge) { edge = e; vLeaf = wob; vRib = smoothstep(.02, .0, abs(w.x)); }
  }${blooms ? "\n  if (vTag.w > .58) { for (int i = 0; i < 5; i++) { vec2 c = vec2(sin(float(i) * 2.4 + vTag.w * 30.), cos(float(i) * 2.4 + vTag.w * 30.)) * .45, w = q - c; float a = atan(w.y, w.x), e = .17 * (.72 + .28 * abs(cos(a * 2.5))) - length(w); if (e > 0.) { edge = e; vLeaf = 2.; } } }" : ""}`;
const NEEDLES = /* glsl */ `
  float edge = -1.; vLeaf = .5; for (int i = 0; i < 7; i++) { float t = float(i) / 6., side = (i & 1) == 0 ? 1. : -1., a = i == 6 ? 0. : side * .95, L = i == 6 ? 1.7 : .95 * (1. - .5 * t); vec2 w = q - vec2(0., i == 6 ? -.95 : mix(-.85, .35, t)); w = vec2(w.x * cos(a) - w.y * sin(a), w.x * sin(a) + w.y * cos(a)); float s = w.y / L; if (s < 0. || s > 1.) continue; float comb = .55 + .45 * abs(sin((w.y + abs(w.x) * -.8) * 46.)), e = .15 * comb * sqrt(1. - s * .85) - abs(w.x); if (e > edge) { edge = e; vLeaf = .3 + .4 * s; vRib = smoothstep(.03, .0, abs(w.x)); } }`;
export type Leaves = Sort | "hedge";
/** Paint for leaves. They let some of the sun through, so a tree with the sun behind it glows at the edges. */
export function leafy(all: Shared, color: string, o: { /** How much it moves. */ sway?: number; sort?: Leaves; /** In flower. */ blooms?: boolean } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide, alphaToCoverage: true }), sort = o.sort ?? "broad", pine = sort === "pine";
  return madeOf(m, all, {
    key: `leaf-${sort}${o.blooms ? "-blooms" : ""}`,
    own: { uSway: { value: o.sway ?? 1 }, uKey: all.uKey },
    vars: "varying vec4 vTag; varying vec3 vBulge;",
    vertexVars: "attribute vec4 tag; uniform float uSway;",
    // A gust goes through the crown as a wave, each bough follows a little late, and the leaves shiver on top of that.
    vertex: "vTag = tag; vBulge = normalize(mat3(whole) * normal); { vec3 root = whole[3].xyz; float z = max(position.z, 0.), t = uTime * 1.25 + root.x * .37 + root.y * .21, puff_ = .5 + .5 * sin(uTime * .7 - dot(root.xy, uWind) * .05 + position.z * 1.5), blow = length(uWind); transformed.xy += uSway * z * z * (uWind * (.003 + .005 * puff_) * (1. + .5 * sin(t)) + vec2(sin(t * 1.7 + position.y * 9.), cos(t * 1.3 + position.x * 9.)) * .0022 * (.5 + blow)); transformed.z -= uSway * .003 * blow * puff_ * length(position.xy); transformed += uSway * sin(uTime * (4. + 3. * tag.w) + tag.w * 40. + position.x * 30.) * .0011 * (.6 + blow * puff_) * vec3(tag.xy, tag.x); }",
    vars2: "uniform vec3 uKey; float vLeaf = .5, vRib = 0.;",
    color: /* glsl */ `{ vec2 q = vTag.xy; float px = max(length(dFdx(q)), length(dFdy(q))), rr = length(q); ${pine ? NEEDLES : twig(LEAF[sort], !!o.blooms)}
      /* Too far off to tell one leaf from the next, a spray is a soft patch. */ float cut = clamp(edge / max(px * .9, 1e-3) + .5, 0., 1.); diffuseColor.a = mix(cut, clamp((1. - rr) * 2.2, 0., 1.) * .8, smoothstep(.22, .6, px)); if (diffuseColor.a < .02) discard;
      float each = vLeaf < 0. ? 0. : vLeaf; diffuseColor.rgb *= (.74 + .42 * vTag.w) * mix(vec3(1.), vec3(1.3, 1.07, .6), step(.86, fract(vTag.w * 17.3)) * .5) * (.8 + .42 * each) * (1. + .22 * vRib); ${pine ? "diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.35, .95), smoothstep(.3, 1., q.y));" : "if (vLeaf < 0. && px < .3) diffuseColor.rgb = vec3(.13, .1, .06);"} ${o.blooms ? "if (vLeaf > 1.5) diffuseColor.rgb = vec3(.86, .84, .78);" : ""}
      if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))), .18) * 1.1; }`,
    // Mostly lit as part of the bough, with a little of each leaf's own tilt.
    normal: "{ vec3 b_ = normalize((viewMatrix * vec4(normalize(vBulge), 0.)).xyz), t_ = vec3(sin(vLeaf * 91.), cos(vLeaf * 57.), 0.) * .34; normal = normalize(b_ + t_); }",
    light: "float deep_ = clamp(vTag.z, 0., 1.); lit *= mix(.4, 1., deep_); shut *= mix(.3, 1., deep_);",
    after: "{ vec3 dir = normalize(vWorld - cameraPosition); float t = pow(max(dot(dir, uSunTo), 0.), 3.) * .8 + .14; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.1, .45) * uKey * t * lit * .3183 * deep_; reflectedLight.indirectSpecular *= .35; }",
  });
}
/** Ridged and mossy, or a birch's: white, with dark bands across it and black where it's old. */
export function bark(all: Shared, color = "#6d5a46", birch = false): THREE.MeshStandardMaterial {
  return madeOf(new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), all, {
    key: birch ? "bark-birch" : "bark",
    vars: "varying vec3 vMine;",
    vertex: "vMine = position;",
    color: birch
      ? "{ float a = atan(vMine.y, vMine.x); vec4 k = grain(vec2(a * .9, vMine.z * 70.)), j = grain(vec2(a * 2.5, vMine.z * 14.)); float old = smoothstep(.12, 0., vMine.z), thin = smoothstep(.010, .004, length(vMine.xy)) * step(.4, vMine.z); diffuseColor.rgb *= .86 + .2 * j.x; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .045, .04), max(smoothstep(.66, .74, k.x) * .85, old * smoothstep(.35, .6, j.y))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .07, .05), thin * .6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .06, .035) * (.6 + .8 * j.z), smoothstep(.012, .0, vMine.z + (j.x - .5) * .01)); }"
      : "{ float a = atan(vMine.y, vMine.x) * 3.; vec4 k = grain(vec2(a * 3.2, vMine.z * 26.)), j = grain(vec2(a * 9., vMine.z * 60.)); diffuseColor.rgb *= .42 + .8 * k.x * (.6 + .6 * j.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .12, .05), smoothstep(.62, .8, k.z) * .45 * smoothstep(.5, .0, vMine.z)); /* Moss at the foot, then earth where it goes into the ground. */ diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .15, .035) * (.6 + .8 * j.x), smoothstep(.055, .008, vMine.z + (k.y - .5) * .05) * .75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .055, .035) * (.6 + .8 * j.z), smoothstep(.007, -.001, vMine.z + (j.x - .5) * .006)); }",
  });
}
