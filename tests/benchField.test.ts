// The colours one result is painted in over a whole machine. The key beside the picture and the paint on the parts have to say the same thing, and lighter always has to mean more.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { valueAt, type Lens, type Whole } from "../src/bench/lab/all/shown";
import { bothWays, Field, fieldColour, GREY, homeOf, laid, OVER, overAt, stopsOf } from "../src/bench/look/field";
import { shared } from "../src/bench/look/skin";
import type { Built } from "../src/bench/machine/model";

const scale = (lens: Lens, lo: number, hi: number, log?: true) => ({ lens, lo, hi, ...(log ? { log } : {}) });
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
/** How light a colour looks, 0 to 100, the way CIE works it out (L* from the 1976 formula, sRGB's own curve and white). */
const light = (c: string) => { const [r, g, b] = rgb(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), y = 0.2126 * r + 0.7152 * g + 0.0722 * b; return y > (6 / 29) ** 3 ? 116 * Math.cbrt(y) - 16 : (y * 24389) / 27; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const some = (o: Partial<Whole> = {}): Whole => { const n: [number, number, number] = [7, 5, 6]; return { lens: "stress", case: "x", room: { n, h: 10, lo: [-20, 5, 0] }, values: Float32Array.from({ length: 8 * 6 * 7 }, () => (rnd() < 0.3 ? NaN : rnd())), lo: 0, hi: 1, unit: "", name: "", bare: [], each: [], says: "", how: "", limits: "", ...o }; };
/** Two boxes on two links, one of them turned and moved, so a part's own measurements aren't the machine's. */
const pair = (): { b: Built; parts: Map<string, { group: THREE.Group; mats: THREE.Material[] }>; own: THREE.Material[] } => {
  const items = ["a", "b"].map((key, i) => ({ key, type: key, name: key, link: i, at: [i * 5, 2, 0], turn: [0, 0, i * 90], bits: [], how: "print" })), I = [1, 0, 0, 0, 1, 0, 0, 0, 1], b = { m: { items, screens: [], links: [{}, {}] }, rest: [{ at: [0, 0, 0], turn: I }, { at: [10, 0, 30], turn: [0, -1, 0, 1, 0, 0, 0, 0, 1] }], lo: [0, 0, 0], hi: [50, 50, 50] } as unknown as Built, own: THREE.Material[] = [];
  return { b, own, parts: new Map(items.map(({ key }) => { const m = new THREE.MeshPhysicalMaterial(), group = new THREE.Group(); own.push(m); group.add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), m)); return [key, { group, mats: [m] }]; })) };
};

describe("the colours", () => {
  it.each([["stress", scale("stress", 0, 0.8)], ["radio", scale("radio", -1, 2.5, true)], ["heat", scale("heat", 25, 85)]] as const)("get lighter all the way up for %s", (_, w) => {
    let was = -1; for (let i = 0; i <= 400; i++) { const l = light(fieldColour(w, w.lo + ((w.hi - w.lo) * i) / 400)); expect(l).toBeGreaterThan(was - 0.12); /* A screen only has 256 steps, so two neighbours can round to the same. */ was = Math.max(was, l); }
    const l = stopsOf(w).map((s) => light(fieldColour(w, w.lo + s[0] * (w.hi - w.lo)))); for (let i = 1; i < l.length; i++) expect(l[i] - l[i - 1]).toBeGreaterThan(5); expect(l[0]).toBeGreaterThan(25); // the stage behind it is about 10
  });
  it("keeps red for a part that has more on it than it can take, whatever the scale", () => {
    for (const hi of [0.15, 1, 3]) { const w = scale("stress", 0, hi); expect(fieldColour(w, 1.0001)).toBe(OVER); expect(fieldColour(w, 1)).not.toBe(OVER); expect(fieldColour(w, 0.09)).not.toBe(OVER); expect(overAt(w)).toBeCloseTo(1 / hi, 9); }
    expect(fieldColour(scale("heat", 25, 85), 500)).toBe(fieldColour(scale("heat", 25, 85), 85)); expect(fieldColour(scale("radio", -1, 2.5, true), 9)).toBe("#f7ec6e");
    // Nothing on the way up looks like it: red always has plenty of green or blue with it.
    for (const w of [scale("stress", 0, 1), scale("radio", 0, 2)]) for (let i = 0; i <= 100; i++) { const [r, g, b] = rgb(fieldColour(w, (i / 100) * w.hi)); expect(Math.max(g, b)).toBeGreaterThan(r * 0.9); }
  });
  it("is cool where air pulls, warm where it presses, and nearly white where it does neither", () => {
    const w = scale("air", -80, 40), [r0, g0, b0] = rgb(fieldColour(w, 0)); expect(Math.max(r0, g0, b0) - Math.min(r0, g0, b0)).toBeLessThan(0.03); expect(r0).toBeGreaterThan(0.8);
    const pull = rgb(fieldColour(w, -40)), push = rgb(fieldColour(w, 40)); expect(pull[2]).toBeGreaterThan(pull[0] + 0.3); expect(push[0]).toBeGreaterThan(push[2] + 0.3);
    /* 40 is the top of the scale on one side and half way on the other. It's as strong either way. */ expect(fieldColour(w, 40)).toBe(fieldColour(scale("air", -80, 80), 40)); expect(bothWays(scale("radio", -1, 2.5, true))).toBe(false);
  });
  it("is grey where there's nothing to say", () => { expect(fieldColour(scale("stress", 0, 1), NaN)).toBe(GREY); expect(fieldColour(scale("air", -1, 1), NaN)).toBe(GREY); });
});

describe("the paint", () => {
  it("uses the same colours as the key", () => {
    const { b, parts } = pair(), f = new Field(b, parts, [], new THREE.Group(), shared()); for (const w of [some(), some({ lens: "heat", lo: 20, hi: 90 }), some({ lens: "radio", lo: -1, hi: 2, log: true }), some({ lens: "air", lo: -9, hi: 4 }), some({ hi: 0.2 })]) {
      f.show(w); const own = (f as unknown as { own: { uStops: { value: THREE.Vector4[] }; uOver: { value: number } } }).own, l = own.uStops.value; expect(l.map((s) => s.toArray())).toEqual(stopsOf(w).map((s) => [...s]));
      // What the graphics card does with them, one step at a time.
      const card = (t: number) => { if (t > own.uOver.value) return OVER; let c = l[0].toArray().slice(1); for (let i = 1; i < l.length; i++) { const k = Math.min(1, Math.max(0, (t - l[i - 1].x) / (l[i].x - l[i - 1].x))); c = c.map((v, q) => v + (l[i].toArray()[q + 1] - v) * k); } return `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`; };
      const top = bothWays(w) ? Math.max(-w.lo, w.hi) : w.hi - w.lo, zero = bothWays(w) ? 0 : w.lo; for (let i = -50; i <= 150; i++) { const got = rgb(card(i / 100)), key = rgb(fieldColour(w, zero + (i / 100) * top)); got.forEach((v, q) => expect(Math.abs(v - key[q])).toBeLessThan(0.0045)); }
    }
  });
  it("reads the same number off the block as the words do", () => {
    const w = some(), t = laid(w), { n, h, lo } = w.room, A = n[0] + 1, B = n[1] + 1; let used = 0; for (let q = 0; q < 3000; q++) {
      const g = n.map((c) => rnd() * c), i = g.map((v, k) => Math.min(n[k] - 1, Math.floor(v))), want = valueAt(w, g.map((v, k) => lo[k] + v * h) as [number, number, number]); if (Number.isNaN(want)) continue; let v = 0, sure = 0, known = 0; for (let c = 0; c < 8; c++) { const s = [c & 1, (c >> 1) & 1, c >> 2], o = i[0] + s[0] + A * (i[1] + s[1] + B * (i[2] + s[2])), k = s.reduce((a, on, z) => a * (on ? g[z] - i[z] : 1 - g[z] + i[z]), 1); v += t[o * 2] * k; sure += t[o * 2 + 1] * k; if (w.values[o] === w.values[o]) known += k; }
      if (known < 0.2) continue; used++; expect(Math.abs(v / sure - want)).toBeLessThan(0.07); } expect(used).toBeGreaterThan(1500);
  });
  it("carries on a little past the last number, and no further", () => { const w = some({ values: new Float32Array(8 * 6 * 7).fill(NaN) }); w.values[0] = 0.5; const t = laid(w); expect([t[0], t[1]]).toEqual([0.5, 1]); expect(t[2] / t[3]).toBeCloseTo(0.5, 6); expect(t[3]).toBeLessThan(0.02); expect(t[4 * 2 + 1]).toBe(0); });
  it("goes by where a part is in the machine at rest", () => { const { b } = pair(), p = new THREE.Vector3(1, 0, 0).applyMatrix4(homeOf(b, 1)); /* Its own turn takes x to y, and it sits at 5,2: so 5,3 on its link. The link's turn takes that to -3,5, and it stands at 10,0,30. */ expect(p.toArray().map((v) => Math.round(v * 1e6) / 1e6)).toEqual([7, 5, 30]); });
  it("comes off again without a trace, and doesn't pile up", () => {
    const { b, parts, own } = pair(), root = new THREE.Group(), f = new Field(b, parts, [], root, shared()), on = () => [...parts.values()].map((p) => (p.group.children[0] as THREE.Mesh).material as THREE.Material), at = () => (f as unknown as { own: { uField: { value: THREE.Data3DTexture } } }).own.uField.value; let gone = 0;
    f.show(some()); f.lay(null, null); const first = at(), coats = on(); first.addEventListener("dispose", () => gone++); expect(coats.some((m) => own.includes(m))).toBe(false); f.show(some({ lens: "heat" })); f.lay(null, null); expect(at()).toBe(first); expect(on()).toEqual(coats);
    f.show(some({ bare: [1] })); f.lay(null, null); expect((on()[1] as THREE.MeshStandardMaterial).color.getHexString()).toBe(GREY.slice(1)); f.lay(["a"], null); expect(on()[0].transparent && on()[1].opacity < 0.2).toBe(true); f.tint(new Map([["b", "#123456"]])); f.lay(null, null); expect(on().map((m) => `#${(m as THREE.MeshStandardMaterial).color.getHexString()}`)).toEqual([GREY, "#123456"]);
    f.leave(); expect(on()).toEqual(own); expect(on().every((m, i) => m === own[i])).toBe(true); expect(gone).toBe(1); expect(root.children).toHaveLength(0);
  });
});
