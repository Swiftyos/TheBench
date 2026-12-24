// The 3D view of a small gadget: its real printed case, stand-ins for the bought parts, and the simulator driving them. It stands under the same lamps and on the same floor as the machines. The gadget itself is in millimetres with y up and its front towards z; the room round it is in metres with z up.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PART, SIGNAL, type PartId } from "./catalogue";
import type { Outputs, Readings } from "./engine";
import { AA, AXLE, PICO, TILT, WHEEL, type Build } from "./geometry";
import { Lightbox, type Stuff } from "./lightbox";
import type { Spec } from "./spec";

const LIGHT: Record<string, string> = { red: "#ff2a12", green: "#3dff6a", blue: "#3d7bff", amber: "#ffa51f" };
function place<T extends THREE.Object3D>(o: T, x: number, y: number, z: number) { o.position.set(x, y, z); return o; }
function turn<T extends THREE.Object3D>(o: T, x: number, y: number, z: number) { o.rotation.set(x, y, z); return o; }
const group = (...l: THREE.Object3D[]) => new THREE.Group().add(...l), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class Stage {
  private room: Lightbox; private camera = new THREE.PerspectiveCamera(32, 1, 0.01, 60); private controls: OrbitControls; private watch: ResizeObserver; private frame = 0; /** The stage that draws the tiles stands outside the page, where nobody waits for a better picture. */ private seen = true; private last = performance.now(); private until = 0; private drawn = "";
  /** Turns the gadget's millimetres into the room's metres. */ private yard = new THREE.Group(); private root = new THREE.Group(); private lid = new THREE.Group(); /** What hangs off it on a cable and lies beside it. */ private tails = new THREE.Group();
  /** Everything that comes off: where it lives and how far it goes, mm. */ private loose: { o: THREE.Object3D; home: THREE.Vector3; go: THREE.Vector3 }[] = []; private rest = 0; private lift = 0; private explode = 0; private explodeNow = 0;
  /** Its middle and how far it reaches from there, put together, and the same for when every part's by itself. Metres. */ private centre = V(0, 0, 0); private size = 0; private apart = { at: V(0, 0, 0), r: 0 }; /** The corners of each of its parts, put together and apart. */ private corners: [THREE.Vector3[], THREE.Vector3[]] = [[], []]; private goal: { eye: THREE.Vector3; at: THREE.Vector3 } | null = null; private kept: [number, number, number, number] = [0, 0, 0, 0];
  private outputs: Outputs = {}; private readings: Readings = {}; private spec?: Spec;
  private servo?: THREE.Object3D; private knob?: THREE.Object3D; private cap?: THREE.Object3D; private wheels: THREE.Object3D[] = []; private leds: THREE.MeshPhysicalMaterial[] = []; private lamp?: THREE.MeshPhysicalMaterial; private glow = new THREE.PointLight("#fff", 0, 0.4, 1.2);
  private screen?: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; shown: string };
  /** A hand on the knob or the button says so here, as if it were a reading. */ onSet?: (id: string, value: number) => void;
  /** What a hand has hold of, and how far it has turned the wheels and the flag away from where its program has them. */ private grip: { what: "knob" | "button" | "wheel" | "servo"; o: THREE.Object3D; x: number; y: number; id: number } | null = null; private flag = 0; private bent = 0;

  constructor(private host: HTMLElement, o: { /** Lit for a dark page, with a faint ruled floor. */ dark?: boolean } = {}) {
    this.room = new Lightbox(host, !!o.dark, () => this.wake(1000)); this.camera.up.set(0, 0, 1); this.yard.scale.setScalar(0.001); this.yard.add(this.root, this.tails); this.room.scene.add(this.yard);
    this.controls = new OrbitControls(this.camera, this.room.renderer.domElement); Object.assign(this.controls, { enableDamping: true, enablePan: false, maxPolarAngle: Math.PI / 2 - 0.03 }); this.controls.addEventListener("start", () => (this.goal = null)); // their hand wins
    host.addEventListener("pointerdown", this.press, true); addEventListener("pointermove", this.drag); addEventListener("pointerup", this.lift_); addEventListener("pointercancel", this.lift_);
    this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(host); this.resize(); const tick = () => { this.frame = requestAnimationFrame(tick); if (this.host.clientWidth) this.animate(); else this.last = performance.now(); }; tick();
  }
  private wake(ms = 300) { this.until = Math.max(this.until, performance.now() + ms); }

  // ---- taking hold of what moves ----
  private moving(x: number, y: number) {
    const b = this.room.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.camera);
    for (let o: THREE.Object3D | null = ray.intersectObject(this.yard, true)[0]?.object ?? null; o; o = o.parent) { const what = o === this.knob ? "knob" : o === this.cap ? "button" : o === this.servo ? "servo" : this.wheels.includes(o) ? "wheel" : null; if (what) return { what, o } as const; }
    return null;
  }
  private readonly press = (e: PointerEvent) => {
    if (this.grip || e.button !== 0 || e.target !== this.room.renderer.domElement) return; const g = this.moving(e.clientX, e.clientY); if (!g) return;
    this.grip = { ...g, x: e.clientX, y: e.clientY, id: e.pointerId }; this.controls.enabled = false; this.host.style.cursor = "grabbing"; if (g.what === "button") this.onSet?.("button.pressed", 1); this.wake(600);
  };
  private readonly drag = (e: PointerEvent) => {
    const g = this.grip;
    if (!g) { if (e.buttons || e.pointerType === "touch" || e.target !== this.room.renderer.domElement) return; this.host.style.cursor = this.moving(e.clientX, e.clientY) ? "grab" : ""; return; }
    if (e.pointerId !== g.id) return; /* Up or to the right turns it up. */ const by = e.clientX - g.x - (e.clientY - g.y); g.x = e.clientX; g.y = e.clientY;
    if (g.what === "knob") { const v = Math.max(0, Math.min(100, (this.readings["knob.level"] ?? 0) + by * 0.6)); this.readings = { ...this.readings, "knob.level": v }; this.onSet?.("knob.level", Math.round(v)); }
    if (g.what === "wheel") g.o.rotation.x -= by * 0.02;
    if (g.what === "servo") this.bent = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.bent - by * 0.015));
    this.wake(600); this.room.changed();
  };
  private readonly lift_ = (e: PointerEvent) => { const g = this.grip; if (!g || e.pointerId !== g.id) return; this.grip = null; this.controls.enabled = true; this.host.style.cursor = ""; if (g.what === "button") this.onSet?.("button.pressed", 0); this.wake(600); };
  private resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.seen = this.host.getBoundingClientRect().right > 0; this.room.fit(w, h); this.camera.aspect = w / h; this.offset(); if (this.size) this.aim(this.way()); }
  /** Pixels that panels cover at the left, right, top and bottom, so the build sits in the middle of what's left. */
  keep(l: number, r: number, t: number, b: number) { if ([l, r, t, b].every((v, i) => v === this.kept[i])) return; this.kept = [l, r, t, b]; this.offset(); if (this.size) this.aim(this.way()); }
  private offset() { this.wake(); const [l, r, t, b] = this.kept, w = this.host.clientWidth, h = this.host.clientHeight; if (l || r || t || b) this.camera.setViewOffset(w, h, (r - l) / 2, (b - t) / 2, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  private way() { return this.camera.position.clone().sub(this.controls.target).normalize(); }
  /** Its usual side. A rover's front is its other end, so it's turned round to face the lamps. */
  private home() { return (this.spec?.form === "rover" ? V(-0.75, -0.8, 0.62) : V(0.5, -1, 0.34)).normalize(); }
  /** The spot to look at and how far back to stand, so that every part is inside what the panels leave free, and in the middle of it. */
  private fill(dir: THREE.Vector3): { at: THREE.Vector3; far: number } {
    const { explode: v, kept: [l, r, t, b], corners: [near, apart] } = this, w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), side = V(0, 0, 1).cross(dir).normalize(), up = dir.clone().cross(side), k = Math.tan((this.camera.fov * Math.PI) / 360), ty = k * Math.max(0.35, (h - t - b) / h), tx = k * this.camera.aspect * Math.max(0.35, (w - l - r) / w), at = this.centre.clone().lerp(this.apart.at, v); let far = 0.01;
    for (let n = 0; ; n++) {
      const pts = near.map((p, i) => { const q = p.clone().lerp(apart[i], v).sub(at); return [q.dot(side), q.dot(up), q.dot(dir)]; }); far = Math.max(0.01, ...pts.map(([x, y, z]) => Math.max(Math.abs(x) / tx, Math.abs(y) / ty) + z)); if (n === 3 || !pts.length) return { at, far: far * 1.1 };
      const mid = (i: 0 | 1) => { const l = pts.map((q) => q[i] / (far - q[2])); return ((Math.min(...l) + Math.max(...l)) / 2) * far; }; at.addScaledVector(side, mid(0)).addScaledVector(up, mid(1));
    }
  }
  private aim(dir: THREE.Vector3) { const { at, far } = this.fill(dir); this.goal = null; this.controls.target.copy(at); this.camera.position.copy(at).addScaledVector(dir, far); this.controls.minDistance = far * 0.35; this.controls.maxDistance = far * 3; }
  /** How far apart it is: 0 is put together, 1 is every part by itself. */
  setExplode(v: number) {
    if (v === this.explode) return; const was = this.explode, eye = this.camera.position.clone(), at = this.controls.target.clone(), /** A slider makes many small moves, and each one carries on to where the last was heading, unless they've turned it themselves. */ way = this.goal ? this.goal.eye.clone().sub(this.goal.at).normalize() : this.way(); this.explode = v; if (!this.size) return;
    this.aim(was && v ? way : v ? (this.spec?.form === "rover" ? V(-1, -0.6, 0.5) : V(1, -0.8, 0.42)).normalize() : this.home()); this.goal = { eye: this.camera.position.clone(), at: this.controls.target.clone() }; this.camera.position.copy(eye); this.controls.target.copy(at);
  }
  private spread(v: number) { for (const { o, home, go } of this.loose) o.position.copy(home).addScaledVector(go, v); this.root.position.y = this.rest + this.lift * v; this.room.changed(); this.room.stand(this.size + v * (this.apart.r + this.apart.at.distanceTo(this.centre) - this.size), this.centre.x, this.centre.y, this.size); this.wake(); }
  /** What the part at a spot on the page is called. */
  hit(x: number, y: number): string | null { const b = this.room.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.camera); let o: THREE.Object3D | null = ray.intersectObject(this.yard, true)[0]?.object ?? null; while (o && !o.userData.called) o = o.parent; return (o?.userData.called as string | undefined) ?? null; }
  /** While a model has the graphics chip to itself. */ quiet(on: boolean) { this.room.quiet(on); }
  setState(readings: Readings, outputs: Outputs) { this.readings = readings; this.outputs = outputs; }

  // ---- pieces ----
  private box(w: number, h: number, d: number, color: string, as?: Stuff) { return this.room.piece(new THREE.BoxGeometry(w, h, d), color, as); }
  /** A round one, lying along y. */ private can(r: number, h: number, color: string, as?: Stuff, r2 = r) { return this.room.piece(new THREE.CylinderGeometry(r2, r, h, 40), color, as); }
  /** A round one that faces forward. */ private disc(r: number, h: number, color: string, as?: Stuff, r2 = r) { return turn(this.can(r, h, color, as, r2), Math.PI / 2, 0, 0); }
  /** A part that comes off, what it's called, and which way it goes. */ private off<T extends THREE.Object3D>(o: T, name: string, x: number, y: number, z: number) { o.userData.called = name; this.loose.push({ o, home: o.position.clone(), go: V(x, y, z) }); return o; }

  show(build: Build, spec: Spec) {
    const reform = !this.spec || this.spec.form !== spec.form || this.spec.name !== spec.name, rover = spec.form === "rover", L = build.layout, /** Far enough to be clear of the case. */ up = L.d + 10, { root, lid, tails } = this, { color, accent } = spec.look, piece = (n: string) => build.pieces.find((p) => p.name === n)!.shape;
    this.spec = spec; this.clear(); root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); /* Stood up first, then turned round. */ this.yard.rotation.set(Math.PI / 2, 0, rover ? Math.PI : 0, "ZYX"); this.lift = rover ? 26 : 0;
    root.add(this.room.piece(piece("body"), color, "print"), lid); lid.add(this.room.piece(piece("panel"), color, "print")); this.off(place(lid, 0, -L.tan * L.d, L.d), rover ? "Lid" : "Front panel", 0, 0, up + 82); root.userData.called = "Case";
    // The engraving reads as a two-colour print in the accent colour.
    if (L.label) lid.add(place(this.box(L.label.w, L.label.h + 1, 0.04, accent), 0, L.label.y, L.panel - 0.68));
    for (const [x, y] of L.posts) lid.add(this.off(place(group(this.disc(2.8, 1.7, "#c9ccd0", "metal", 2.4), place(this.disc(1.25, 0.2, "#17181a"), 0, 0, 0.8), place(this.disc(1.45, 12, "#b9bcc0", "metal"), 0, 0, -6.8)), x, y, L.panel + 0.85), "M3 × 10 mm screw", 0, 0, 24));

    const pico = group(this.box(PICO.w, PICO.h, 1, "#1b6b43"), place(this.box(7.5, 7.4, 2.7, "#c9c9c9", "metal"), PICO.w / 2 - 2.5, 0, 1.8), place(this.box(7, 7, 0.9, "#141516"), 1, 0, 0.9), place(this.box(3.6, 2.8, 1.5, "#dedcd4"), 12, 3.6, 1.2), ...[-1, 1].map((s) => place(this.box(48.6, 1.5, 1.08, "#d6b25e", "metal"), 0, s * 9.5, 0)));
    root.add(this.off(place(pico, L.pico.x, L.pico.y, L.wall + PICO.lift + 0.5), "Raspberry Pi Pico", 0, 0, up));
    if (L.battery) {
      const cells = [-1, 0, 1].map((i) => place(turn(group(place(this.can(7, 37, "#1e2022"), 0, -6.6, 0), place(this.can(7, 12, "#c88a3c", "metal"), 0, 18.1, 0), place(this.can(2.6, 1.4, "#cfd1d3", "metal"), 0, 24.7, 0)), 0, 0, i % 2 ? Math.PI / 2 : -Math.PI / 2), 0, i * 15, 8));
      root.add(this.off(place(group(this.box(AA.w, AA.h, 3, "#17181a"), ...[-1, 1].map((s) => place(this.box(2, AA.h, 9, "#17181a"), (s * AA.w) / 2 - s, 0, 5)), ...cells), L.battery.x, L.battery.y, L.wall + 1.6), "3 AA cells in a holder", 0, 0, up));
    }
    for (const e of L.extras) { const s = PART[e.id].inside!, tall = e.id === "pump"; root.add(this.off(place(group(this.box(s.w, s.h, 1.6, "#22479c"), place(this.box(5, 6, 1.6, "#141516"), tall ? 2 : 0, 0, 1.5), ...(tall ? [-1, 1].map((k) => place(this.box(7, 10, 8.6, "#2f8f58"), (k * (s.w - 8)) / 2, 0, 5)) : [])), e.x, e.y, L.wall + 1), s.name, 0, 0, up)); }
    for (const s of L.spots) { const p = this.proxy(s.id, spec); if (s.wall === "panel") lid.add(this.off(place(p, s.x, s.y, 0), PART[s.id].name, 0, 0, -32)); else { p.rotation.x = -Math.PI / 2; root.add(this.off(place(p, s.x, L.h / 2 - L.wall, L.wall + s.y), PART[s.id].name, 0, 30, 0)); } }
    if (L.axleY != null) {
      for (const side of [-1, 1]) {
        root.add(this.off(place(group(place(this.box(15, 10, 10, "#c4c6c8", "metal"), side * -4.5, 0, 0), place(this.box(9, 12, 10, "#c9a35a", "metal"), side * 7.5, 0, 0), place(turn(this.can(1.5, 12, "#d5d7d9", "metal"), 0, 0, Math.PI / 2), side * 17, 0, 0)), side * (L.inner.w / 2 - 12.5), L.axleY, L.wall + AXLE), "N20 gearmotor", 0, 0, up));
        const w = group(turn(this.can(WHEEL.d / 2, WHEEL.w, "#1b1b1a", "rubber"), 0, 0, Math.PI / 2), turn(this.can(WHEEL.d / 2 - 7, WHEEL.w + 0.6, accent), 0, 0, Math.PI / 2)); for (const a of [0, 1, 2]) w.add(turn(this.box(WHEEL.w + 1.2, 25, 3, "#1b1b1a"), (a * Math.PI) / 3, 0, 0));
        this.wheels.push(w); root.add(this.off(place(w, side * (L.w / 2 + WHEEL.w / 2 + 1.5), L.axleY, L.wall + AXLE), "Wheel", side * 34, 0, 0));
      }
      const skid = this.room.piece(piece("skid"), accent, "print"); skid.rotation.x = Math.PI; root.add(this.off(place(skid, 0, -L.h / 2 + 14, 0), "Skid", 0, 0, -22));
    }
    this.glow = new THREE.PointLight("#fff", 0, 0.4, 1.2); lid.add(place(this.glow, 0, 0, 40));

    if (spec.form === "desk") root.rotation.x = (-TILT * Math.PI) / 180; if (rover) root.rotation.x = -Math.PI / 2;
    this.yard.updateMatrixWorld(true); this.rest = root.position.y = -new THREE.Box3().setFromObject(root).min.z * 1000; root.updateMatrix();
    const out = (y: number, x: number) => V(x, y, L.wall + 18).applyMatrix4(root.matrix); if (L.cableY != null) spec.parts.filter((id) => PART[id].cable).forEach((id, i) => {
      // Beside it on the floor, at the end of a cable: a probe lies flat, a pump stands on its foot.
      const a = out(L.cableY!, -L.w / 2 + 4), b = out(L.cableY! + 2, -L.w / 2 - 11), x = -L.w / 2 - 38 - i * 34, z = b.z + 6, flat = id === "soil", path = flat ? [a, b, V(x + 13, 9, z - 48), V(x + 2, 2.6, z - 62), V(x, 2.4, z - 50)] : [a, b, V((b.x + x) / 2, b.y + 9, z), V(x, 46, z), V(x, 33, z)];
      const tail = new THREE.Group(); tail.userData.called = PART[id].name; tails.add(tail); tail.add(this.room.piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 48, 1.5, 10), "#1d1d1c", "rubber")); if (flat) tail.add(place(this.box(22, 1.6, 98, "#1c1d1f"), x, 0.8, z), place(this.box(20, 1.7, 1, "#e8e6df"), x, 0.83, z - 14), place(this.box(10, 5, 7, "#e8e6df"), x, 3.4, z - 45), place(this.box(5, 1.4, 5, "#111213"), x, 2.2, z - 32)); else tail.add(place(this.can(12, 30, "#eceae1"), x, 15, z), place(this.can(4, 5, "#eceae1"), x, 32, z));
    });
    this.room.shade(this.yard); const had = this.size, was = this.centre.clone(), ends = [1, 0].map((v) => { this.spread(v); this.yard.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(this.yard), of = (o: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(o); return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); }; return { at: q.getCenter(V(0, 0, 0)), r: q.getSize(V(0, 0, 0)).length() / 2, pts: [root.children[0], ...this.loose.map((x) => (x.o === lid ? lid.children[0] : x.o)), ...tails.children].flatMap(of) }; }); this.apart = ends[0]; this.corners = [ends[1].pts, ends[0].pts]; this.centre = ends[1].at; this.size = ends[1].r; this.spread(this.explodeNow);
    /* A new colour is no reason to move somebody's view. */ if (reform || !had || Math.abs(this.size - had) > 1e-4 || was.distanceTo(this.centre) > 1e-4) this.aim(reform || !had ? this.home() : this.way()); this.wake(600);
  }

  /** A stand-in for a bought part, with z = 0 at the back of the panel. */
  private proxy(id: PartId, spec: Spec): THREE.Object3D {
    const g = new THREE.Group(), { accent } = spec.look, legs = (...x: number[]) => x.map((v) => place(this.disc(0.3, 9, "#c9ccd0", "metal"), v, 0, -5.4)), add = (o: THREE.Object3D, x = 0, y = 0, z = 0) => g.add(place(o, x, y, z));
    if (id === "distance") { add(this.box(45, 20, 1.4, "#1f59a3"), 0, 0, -6.2); for (const x of [-13, 13]) { add(this.disc(8, 13, "#c4c7ca", "metal"), x, 0, 1); add(this.disc(6.6, 0.6, "#232423"), x, 0, 7.6); } }
    if (id === "climate") { add(this.box(16, 15, 1.4, "#3a2a6b"), 0, 0, -2.2); add(this.box(2.6, 2.6, 0.9, "#17181a"), 0, 0, -1.1); }
    if (id === "light") { add(this.disc(2.5, 2.6, "#d9713f"), 0, 0, 1.3); g.add(...legs(-1.7, 1.7)); }
    if (id === "motion") { add(this.room.piece(new THREE.SphereGeometry(5.1, 32, 20), "#f2f0e6"), 0, 0, 2.6); add(this.disc(5.6, 5, "#d9d6c9"), 0, 0, -2.6); add(this.box(10, 8, 1.2, "#1b6b43"), 0, 0, -5.8); }
    if (id === "button") { this.cap = this.disc(5.2, 6, accent); add(this.disc(7.5, 2, "#1b1b1a"), 0, 0, 3.4); add(this.cap, 0, 0, 5); add(this.disc(8, 2.4, "#3a3b3c"), 0, 0, -1.3); add(this.disc(5.9, 15, "#1b1b1a"), 0, 0, -9); g.add(...[-2.5, 2.5].map((x) => place(this.box(0.6, 2, 5, "#c9ccd0", "metal"), x, 0, -18.6))); }
    if (id === "knob") { this.knob = group(this.disc(8.2, 12, "#1b1b1a", "plain", 7.6), place(this.box(1.6, 7, 0.6, accent), 0, 4, 6.1)); add(this.knob, 0, 0, 9); add(this.disc(5, 2, "#c9ccd0", "metal"), 0, 0, 3.4); add(this.disc(8, 7, "#a9acaf", "metal"), 0, 0, -4); }
    if (id === "screen") {
      const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 128; const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; this.screen = { canvas, texture, shown: "" };
      add(new THREE.Mesh(new THREE.PlaneGeometry(25, 14.4), this.room.lighted(texture)), 0, 1.5, 0.4); add(this.box(26.8, 19.4, 1.2, "#0a0b0c"), 0, 1.5, -0.4); add(this.box(27.3, 27.8, 1.2, "#1b3f86"), 0, 0, -1.7);
    }
    if (id === "lamp") { const dome = this.room.piece(new THREE.SphereGeometry(2.5, 24, 16), "#ff6a4a", "lamp"); this.lamp = dome.material; add(dome, 0, 0, 4); const body = this.disc(2.5, 5, "#ff6a4a", "lamp"); body.material.dispose(); body.material = dome.material; add(body, 0, 0, 1.5); g.add(...legs(-1.3, 1.3)); }
    if (id === "lights") { add(this.box(51, 10, 1.4, "#141516"), 0, 0, -0.9); for (let i = 0; i < 8; i++) { const m = this.box(5, 5, 1.6, "#f4f4ee", "lamp"); this.leds.push(m.material); add(m, -22.4 + i * 6.4, 0, 0.6); } }
    if (id === "buzzer") { add(this.disc(6, 8, "#1b1b1a"), 0, 0, -4.2); add(this.disc(1.2, 0.3, "#050505"), 0, 0, -0.1); g.add(...legs(-3, 3).map((m) => { m.position.z = -11; return m; })); }
    if (id === "servo") {
      this.servo = group(place(this.box(5, 34, 1.8, "#f4f3ec"), 0, 14, 0), place(this.box(17, 11, 1, accent), 8, 27, 0), place(this.disc(3.4, 2.6, "#f4f3ec"), 0, 0, 0));
      add(this.box(22.6, 12.2, 23, "#2a5fd0"), 0, 0, -6); add(this.box(32.4, 12.2, 2.4, "#2a5fd0"), 0, 0, -1.3); add(this.disc(5.8, 5, "#2a5fd0"), 5.5, 0, 8); add(this.servo, 5.5, 0, 12);
    }
    return g;
  }

  private animate() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000), { outputs: o, spec, camera, controls } = this, ease = 1 - Math.exp(-dt * 9); this.last = now;
    if (this.explodeNow !== this.explode) { const to = this.explodeNow + (this.explode - this.explodeNow) * ease; this.explodeNow = Math.abs(this.explode - to) < 2e-3 ? this.explode : to; this.spread(this.explodeNow); }
    if (this.goal) { camera.position.lerp(this.goal.eye, ease * 0.6); controls.target.lerp(this.goal.at, ease * 0.6); if (camera.position.distanceTo(this.goal.eye) < 5e-4) this.goal = null; }
    /* Let go, the flag goes back to where the program has it. */ if (this.grip?.what !== "servo") this.bent -= this.bent * ease; if (this.servo) { this.flag += (((90 - (o.servo?.value ?? 0)) * Math.PI) / 180 - this.flag) * ease; this.servo.rotation.z = this.flag + this.bent; } if (this.knob) this.knob.rotation.z = ((135 - (this.readings["knob.level"] ?? 0) * 2.7) * Math.PI) / 180; if (this.cap) this.cap.position.z = this.readings["button.pressed"] ? 3.4 : 5;
    const drive = o.wheels; if (drive) this.wheels.forEach((w, i) => { w.rotation.x -= dt * 0.1 * drive.value * (drive.verb === "back" || (drive.verb === "turn" && i === 1) ? -1 : 1); });
    if (this.lamp) { this.lamp.emissive.set("#ff3a14"); this.lamp.emissiveIntensity = ((o.lamp?.value ?? 0) / 100) * 2.4; } const color = LIGHT[o.lights?.verb ?? "red"], bright = (o.lights?.value ?? 0) / 100; for (const m of this.leds) { m.color.set(bright ? color : "#f4f4ee"); m.emissive.set(color); m.emissiveIntensity = bright * 1.6; }
    this.glow.color.set(this.leds.length ? color : "#ff5a2a"); this.glow.intensity = this.leds.length ? bright * 0.5 : (o.lamp?.value ?? 0) * 0.0014; if (this.screen && spec) this.paint(this.screen, spec);
    // Drawn again only when something has moved or lit up. Otherwise the last picture stands, and it costs the Mac nothing.
    const state = [this.explodeNow.toFixed(3), this.servo?.rotation.z.toFixed(3), this.knob?.rotation.z, this.cap?.position.z, ...this.wheels.map((w) => w.rotation.x.toFixed(2)), drive?.value ? now : 0, this.lamp?.emissiveIntensity, color, bright, this.screen?.shown].join(); if (state !== this.drawn) this.room.changed(); if (controls.update() || this.goal || state !== this.drawn) this.wake(); this.drawn = state; if (now < this.until) this.room.show(this.camera); else if (this.seen) this.room.dwell(this.yard, this.camera, dt);
  }

  private paint(s: NonNullable<Stage["screen"]>, spec: Spec) {
    const sig = spec.screen ? SIGNAL[spec.screen] : undefined, v = sig ? this.readings[sig.id] : null, alert = !!this.outputs.screen, title = sig?.label ?? spec.look.label, value = !sig ? (alert ? "!!" : "OK") : v == null ? "--" : sig.toggle ? (v ? "YES" : "NO") : Math.round(v) + sig.unit.replace("°", ""), key = [title, value, alert].join("|"); if (key === s.shown) return; s.shown = key;
    const c = s.canvas.getContext("2d")!; c.fillStyle = alert ? "#d9f4ff" : "#05070a"; c.fillRect(0, 0, 256, 128); c.fillStyle = alert ? "#05070a" : "#d9f4ff"; c.textAlign = "center"; c.font = "700 21px type, monospace"; c.fillText(title.slice(0, 16), 128, 28); c.font = "700 58px type, monospace"; c.fillText(value.slice(0, 5), 128, 96); s.texture.needsUpdate = true;
  }

  /** A still at a fixed size, put together and seen from its usual side, whatever the view is doing right now. A PNG is for paper, so it stands on white. */
  picture(w = 1200, h = 800, type = "image/png"): string {
    const { camera: cam, controls: c, kept, goal, explode, explodeNow } = this, eye = cam.position.clone(), at = c.target.clone(), { minDistance, maxDistance } = c;
    try { this.explode = 0; this.spread(0); this.kept = [0, 0, 0, 0]; cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix(); if (this.size) this.aim(this.home()); cam.lookAt(c.target); return this.room.still(w, h, type, cam); }
    finally { this.kept = kept; this.explode = explode; this.spread(explodeNow); this.resize(); cam.position.copy(eye); c.target.copy(at); Object.assign(c, { minDistance, maxDistance }); this.goal = goal; }
  }

  private clear() { this.room.drop(this.yard); this.lid.clear(); this.root.clear(); this.tails.clear(); this.loose = []; this.leds = []; this.wheels = []; this.servo = this.knob = this.cap = this.lamp = this.screen = undefined; }
  dispose() { this.host.removeEventListener("pointerdown", this.press, true); removeEventListener("pointermove", this.drag); removeEventListener("pointerup", this.lift_); removeEventListener("pointercancel", this.lift_); cancelAnimationFrame(this.frame); this.watch.disconnect(); this.clear(); this.controls.dispose(); this.room.dispose(); }
}
