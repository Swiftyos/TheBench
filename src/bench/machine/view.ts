// Draws a machine, and the place it's being tested in. Metres, z up.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Kernel, Shape } from "../geometry";
import { breathe, dome } from "../look/air";
import { cloud, clouded } from "../look/cloud";
import { Darkroom } from "../look/develop";
import { dress } from "../look/dress";
import { SKIES } from "../look/light";
import { graphics, rigOf } from "../look/quality";
import { Photo, type Coat } from "../look/photo";
import { Field, homeOf } from "../look/field";
import { Halo, nearest } from "../look/near";
import { easeOf, floored, geometryOf, lighten, painted, paintOf, shared, underLight, type Lit } from "../look/skin";
import { KIND, surfaceOf, type Paint, type Surface } from "../look/surface";
import type { Lump, Tree } from "../look/tree";
import { euler, flip, type Mat, type Room, type Vec } from "../sim/engine";
import type { Breeze as Air } from "../air/shown";
import { Breeze, type Show } from "./breeze";
import { Effects } from "./effects";
import { plot, thermal, type Eye } from "./eyes";
import { dragged, jointOf, moved, placesOf, spotOn } from "./hand";
import { apart, gone, holding, isSet, lumps, type Loose } from "./apart";
import { restOf, seeThrough, type Bit, type Built } from "./model";
import { keysOf } from "./paint";
import type { Whole } from "../lab/all/shown";
import type { Place, Thing } from "./place";
import { Outing } from "./out";
import type { Sim } from "./play";
import { across, cutFor, placed, raw, saw, type Way } from "./saw";
import { Scenery, type Stand } from "./scenery";
import { Sock } from "./sock";
import { atRest } from "./screens";
import { shapeOf } from "./solid";
import { Whirl } from "./whirl";

/** How taking it apart looks. Every part goes straight out from the middle, this many times as far again, and a share of the way it really comes off, so what's tucked inside something gets clear of it. */
const BURST = 1.5, SLIDES = 0.35;

const geos = new WeakMap<Shape, THREE.BufferGeometry>();
function geo(s: Shape): THREE.BufferGeometry { let g = geos.get(s); if (!g) { g = geometryOf(dress(s)); geos.set(s, g); } return g; }
const pose = (o: THREE.Object3D, at: Vec, m?: Mat) => { if (m) o.matrix.set(m[0], m[1], m[2], at[0], m[3], m[4], m[5], at[1], m[6], m[7], m[8], at[2], 0, 0, 0, 1); else o.matrix.makeTranslation(...at); o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true; };
let font: Promise<unknown> | undefined;
/** The letters that screens are written in. The page knows them by another name, so they're put in the list again under the one the painters use. */
const letters = () => (font ??= (async () => { const f = new FontFace("Barlow Condensed", "url(/assets/barlowcondensed.ttf)"); document.fonts.add(f); await f.load(); })().catch(() => {}));
const m3 = (m: Mat) => new THREE.Matrix3().set(...m);
export type Shot = { from?: Vec; far?: number };
/** How it's drawn, when somebody asks for something other than the usual. */
export type Style = { /** Every part is see-through, so what's inside shows. */ clear: boolean; /** Every kind of part has a colour of its own. */ tints: boolean; /** A line along every sharp edge. */ edges: boolean; /** The ruled floor. */ grid: boolean };
export const PLAIN: Style = { clear: false, tints: false, edges: false, grid: true };
/** Where it's being looked at from: metres from its middle. It can be kept and gone back to. */
export type Seat = { eye: Vec; at: Vec };
/** The colour a kind of part gets when each has its own, by its place in the list. Neighbours in the list look nothing alike. */
export const tintOf = (n: number) => `#${new THREE.Color().setHSL((n * 0.381966 + 0.58) % 1, 0.52, 0.6, THREE.SRGBColorSpace).getHexString()}`;
export class MachineView {
  private renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(34, 1, 0.02, 3000); private controls: OrbitControls;
  private sun = new THREE.DirectionalLight(); /** What everything painted shares: the light, and the mat it stands on. */ private all = shared(); private room: Darkroom; private lit!: Lit; private lits = new Map<string, Lit>(); private ground: THREE.Mesh; private links: THREE.Group[] = []; private root = new THREE.Group(); private set = new THREE.Group(); private things = new Map<string, THREE.Group>();
  private lamps = new Map<string, THREE.MeshPhysicalMaterial[]>(); private screens: { name: string; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; mesh: THREE.Mesh }[] = []; private specks: { mesh: THREE.InstancedMesh; seen: number }[] = []; private trail?: THREE.Line; private dots = new THREE.Group();
  private frame = 0; private last = performance.now(); private watch?: ResizeObserver; private built?: Built; private sim: Sim | null = null; private size = 0.3; private points = [new THREE.Vector3(0.1, 0.1, 0.1)]; private eye: Vec = [0, 0, 0]; private was?: Vec; private yaw = 0; private hands = 0; private paintDue = 0; private parts = new Map<string, { group: THREE.Group; home: THREE.Matrix4; mats: THREE.MeshPhysicalMaterial[]; plain?: THREE.Material | THREE.Material[] }>(); /** Everything that comes off by itself, once somebody has asked: how it goes, and its corners in metres from the middle. */ private away?: { l: Loose; group: THREE.Object3D; home: THREE.Matrix4; back: THREE.Matrix3; pts: THREE.Vector3[] }[]; private wider = 1; private open = 0; private openNow = 0;
  /** The camera on its way somewhere. */ private glide?: { from: THREE.Vector3; to: THREE.Vector3; at0: THREE.Vector3; at1: THREE.Vector3; t: number }; private near = false; /** What it last went to look at. */ private sought = ""; /** It's gone in close on a part, rather than showing the whole of it. */ get close() { return this.near; }
  /** Called every frame with the seconds since the last one. */ onFrame?: (dt: number) => void;
  constructor(private host: HTMLElement, private kernel: Kernel, private o: { still?: boolean; /** Lit for a dark screen, with a faint ruled floor. */ dark?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }); void letters(); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.BasicShadowMap; this.renderer.toneMapping = THREE.NoToneMapping; host.append(this.renderer.domElement); this.room = new Darkroom(this.renderer, this.all); graphics.meet(rigOf(this.renderer.getContext())); this.unhear = graphics.hear(() => this.regrade()); this.renderer.domElement.addEventListener("webglcontextrestored", () => this.recover());
    this.camera.up.set(0, 0, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(graphics.now.shadow); this.room.how = graphics.now; this.ground = floored(this.all); this.scene.add(this.sun, this.sun.target, this.ground, this.root, this.set, this.dots); this.under("studio");
    this.controls = new OrbitControls(this.camera, this.renderer.domElement); Object.assign(this.controls, { enableDamping: true, enablePan: false, maxPolarAngle: Math.PI / 2 - 0.02 }); this.controls.addEventListener("start", () => { this.hands = performance.now(); this.glide = undefined; this.own = true; }); this.controls.addEventListener("end", () => (this.hands = performance.now()));
    if (!o.still) { host.addEventListener("pointerdown", this.press, true); addEventListener("pointermove", this.drag); addEventListener("pointerup", this.letGo); addEventListener("pointercancel", this.letGo); }
    if (!o.still) { this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(host); const tick = () => { this.frame = requestAnimationFrame(tick); if (!this.host.clientWidth) { this.last = performance.now(); return; } const now = performance.now(), real = (now - this.last) / 1000, dt = Math.min(0.05, real); this.last = now; this.onFrame?.(dt); this.draw(dt, Math.min(0.3, real)); }; tick(); } this.resize();
  }
  private unhear?: () => void; private fx?: Effects;
  /** The graphics settings have changed, by hand or because frames were coming slowly. */
  private regrade() {
    const q = graphics.now, s = this.sim; this.room.how = q; if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.sun.shadow.mapSize.setScalar(q.shadow); } this.stale = true; this.resize();
    // The grass and trees have to be planted again. Whoever's looking stays where they are.
    if (s) { const at = this.camera.position.clone(), eye = this.eye, was = this.was, { through, peek, yaw, hands, you } = this; this.enter(s); this.camera.position.copy(at); this.controls.target.set(...eye); Object.assign(this, { eye, was, through, peek, yaw, hands, you }); }
  }
  /** The system took the graphics chip away and has given it back. Everything drawn into it's gone: the lamps' reflections, the shade, the photograph. After a second time it's left at the live picture. */
  private recover() { this.losses++; this.lits.clear(); const id = this.lit.sky.id; this.lit = undefined as unknown as Lit; this.room = new Darkroom(this.renderer, this.all); this.small = undefined; this.under(id); this.shots = undefined; this.atlas = undefined; this.sorting = false; this.stale = true; if (this.losses > 1) this.hush = this.given = true; this.sun.shadow.map = null; this.wake(1000); }
  private losses = 0; private given = false;
  /** Nobody's there: it draws only when asked. */ asleep = false;
  private until = 0; private gap = 0; private soft = 1;
  /** Something has changed, so it's drawn again for a moment. With nothing changing nothing is drawn, and a machine standing still costs the Mac nothing. */
  wake(ms = 400) { this.until = Math.max(this.until, performance.now() + ms); this.aimed = false; this.mix = 0; }
  /** Nothing but the sky, for working out what shiny things reflect. */ private heaven?: THREE.Scene;
  /** Puts it under one of the skies: which lamps there are, and what's reflected. */
  private under(id: string) { let l = this.lits.get(id); if (!l) { this.heaven ??= heaven(this.all); l = lighten(this.renderer, SKIES[id], this.all, this.heaven); this.lits.set(id, l); } if (this.lit === l) return; breathe(this.all, l.sky, l.key); this.lit = l; this.stale = true; this.scene.environment = l.room; this.all.uSh.value = l.sh; const [r, g, b] = l.key.c, k = Math.max(r, g, b); this.sun.color.setRGB(r / k, g / k, b / k); this.sun.intensity = k; }
  /** The mat it stands on, ruled at a round distance apart so size can be read off the screen, and fading out. */
  private rule(r: number, at: Vec) { const a = this.all; this.gap = [0.01, 0.05, 0.1, 0.5, 1, 5].find((s) => r / s < 9) ?? 10; const far = r * 8; a.uLine.value = this.o.dark ? this.gap * 1000 : 1e7; a.uReach.value = far * 1000; a.uHub.value.set(at[0] * 1000, at[1] * 1000, 0); a.uGround.value.set(...(this.o.dark ? DARK : PAPER)); this.ground.scale.setScalar(far); this.ground.position.set(...at); this.ground.visible = true; }
  /** Metres between two floor lines. */ get step(): number { return this.gap; }
  // ---- taking hold of what moves ----
  /** Where each joint has been put by hand, on the bench. Nothing when it's as it was built. */ private qs: number[] | null = null;
  /** Says when something has been moved by hand, or put back. */ onPose?: () => void;
  private grip: { joint: number; link: number; local: Vec; x: number; y: number; id: number } | null = null; private due = 0;
  /** Whether hands can get at it: not in pieces, not sawn open, and nothing taken out. */
  private get handy() { return !!this.built && (!!this.sim || (!this.open && this.share === null && !this.outing?.trips.length)); }
  private under_hand(x: number, y: number) {
    if (!this.handy) return; const h = this.hitAt(x, y), item = h && this.built!.m.items.find((i) => i.key === h.key); if (!h || !item) return; const joint = jointOf(this.built!.m, item.link); if (joint === undefined) return;
    const l = this.links[item.link]; l.updateMatrixWorld(true); const p = l.worldToLocal(h.point.clone()); return { joint, link: item.link, local: [p.x * 1000, p.y * 1000, p.z * 1000] as Vec };
  }
  private readonly press = (e: PointerEvent) => {
    if (this.grip || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.target !== this.renderer.domElement) return; const g = this.under_hand(e.clientX, e.clientY); if (!g) return;
    // The camera leaves this drag alone.
    this.grip = { ...g, x: e.clientX, y: e.clientY, id: e.pointerId }; this.controls.enabled = false; this.glide = undefined; this.host.style.cursor = "grabbing";
  };
  private readonly drag = (e: PointerEvent) => {
    const g = this.grip;
    if (!g) { if (e.buttons || e.pointerType === "touch" || e.target !== this.renderer.domElement) return; cancelAnimationFrame(this.due); const { clientX: x, clientY: y } = e; this.due = requestAnimationFrame(() => (this.host.style.cursor = this.under_hand(x, y) ? "grab" : "")); return; }
    if (e.pointerId !== g.id || !this.built) return; const by: [number, number] = [e.clientX - g.x, e.clientY - g.y]; if (!by[0] && !by[1]) return; g.x = e.clientX; g.y = e.clientY;
    const m = this.built.m, sim = this.sim, now = sim ? m.links.map((_, i) => ({ at: sim.w.place(i).map((v) => v * 1000) as Vec, turn: sim.w.turn(i) })) : null, from = now ? placesOf(m, now) : (this.qs ?? m.links.map((l) => l.q));
    // Its motor may have pulled it back a little since. The hand builds on where the hand had it.
    if (sim?.handled?.joint === g.joint) from[g.joint] = sim.handled.q;
    let root = g.link; while (m.links[root].parent >= 0) root = m.links[root].parent;
    const pose = (qs: number[]) => restOf(m.links.map((l, i) => ({ ...l, q: qs[i] }))), box = this.renderer.domElement.getBoundingClientRect(), was = pose(from)[root];
    // In a test it may have driven off and turned round, so the spot is carried to wherever it is now.
    const seen = (q: number): [number, number] => {
      const posed = pose(moved(m, from, g.joint, q)); let p = spotOn(posed, g.link, g.local);
      if (now) { const d = p.map((v, k) => v - was.at[k]) as Vec, R = was.turn, own: Vec = [R[0] * d[0] + R[3] * d[1] + R[6] * d[2], R[1] * d[0] + R[4] * d[1] + R[7] * d[2], R[2] * d[0] + R[5] * d[1] + R[8] * d[2]]; p = spotOn(now, root, own); }
      const s = new THREE.Vector3(p[0] / 1000, p[1] / 1000, p[2] / 1000).project(this.camera); return [(s.x * box.width) / 2, (-s.y * box.height) / 2];
    };
    const q = dragged(m, g.joint, from[g.joint], by, seen);
    if (sim) sim.handled = { joint: g.joint, q }; else this.setJoint(g.joint, q);
  };
  private readonly letGo = (e: PointerEvent) => { if (!this.grip || e.pointerId !== this.grip.id) return; this.grip = null; this.controls.enabled = true; this.host.style.cursor = ""; if (this.sim) this.sim.handled = null; };
  /** Where a joint is now, radians or metres. */
  jointAt(joint: number): number { return this.qs?.[joint] ?? this.built?.m.links[joint]?.q ?? 0; }
  /** Puts a joint somewhere by hand, and whatever goes with it. */
  setJoint(joint: number, q: number) { const b = this.built; if (!b || !this.handy || this.sim) return; this.qs = moved(b.m, this.qs ?? b.m.links.map((l) => l.q), joint, q); this.stand(this.qs); this.onPose?.(); }
  /** Back to how it was built. */
  unpose() { if (!this.qs || this.sim) return; this.qs = null; this.stand(null); this.onPose?.(); }
  get posed() { return !!this.qs; }
  private stand(qs: number[] | null) { const b = this.built!, r = qs ? restOf(b.m.links.map((l, i) => ({ ...l, q: qs[i] }))) : b.rest; r.forEach((p, i) => pose(this.links[i], [p.at[0] / 1000, p.at[1] / 1000, p.at[2] / 1000], p.turn)); this.stale = true; this.wake(); }
  /** The part under the pointer, by its key. */
  hit(x: number, y: number): string | null { return this.hitAt(x, y)?.key ?? null; }
  /** The same, and which piece of it. */
  hitAt(x: number, y: number): { key: string; bit: number; point: THREE.Vector3 } | null {
    const box = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera); let best: { key: string; bit: number; point: THREE.Vector3 } | null = null, near = Infinity;
    { const h = nearest(ray.ray, this.parts, this.share === null ? undefined : (p) => this.plane.distanceToPoint(p) > -1e-5, near); if (h) best = { key: h.key, bit: h.bit, point: ray.ray.at(h.far, new THREE.Vector3()) }; } return best;
  }
  /** The part under the pointer, and where on it: millimetres in the machine as it stands at rest, however it's been moved about since. */
  probe(x: number, y: number): { key: string; at: Vec } | null { const b = this.built, box = this.renderer.domElement.getBoundingClientRect(), ray = this.caster; if (!b) return null; ray.setFromCamera(this.spot.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera); const h = nearest(ray.ray, this.parts, this.share === null ? undefined : (p) => this.plane.distanceToPoint(p) > -1e-5); return h && { key: h.key, at: restSpot(b, h.key, h.on) }; }
  private caster = new THREE.Raycaster(); private spot = new THREE.Vector2(); private halo?: Halo; private over?: Field; private outing?: Outing; private get calm() { return !!this.o.still || matchMedia("(prefers-reduced-motion: reduce)").matches; }
  /** A soft line round the part the pointer is over. Null takes it off. It's laid over the picture that's there, so nothing else is drawn again. */
  hover(key: string | null) { if (key === (this.halo?.key ?? null) || (!this.halo && !this.built)) return; const h = (this.halo ??= new Halo(this.renderer, this.all)); h.key = key; if (this.built && performance.now() >= this.until) this.expose({ photo: this.mix > 0 && this.shots?.count ? this.shots.develop() : undefined, mix: this.mix, again: true }); }
  /** Paints one result over the whole machine: every part at once, by the same numbers. Null puts its own paint back. */
  field(w: Whole | null) { if (!w || !this.built || this.sim) return this.peel(); this.coated().show(w); this.restyle(); this.stale = true; this.wake(); }
  /** Gives whole parts one colour each, by their keys, and the rest grey. Null puts their own paint back. */
  flat(colours: Map<string, string> | null) { if (!colours || !this.built || this.sim) return this.peel(); this.coated().tint(colours); this.restyle(); this.stale = true; this.wake(); }
  private coated(): Field { if (!this.over) { this.dress(PLAIN); this.blow(null); this.untint(); this.over = new Field(this.built!, this.parts, this.screens, this.root, this.all, this.calm); this.numbers = true; } return this.over; }
  private peel() { if (!this.over) return; this.over.leave(); this.over = undefined; this.numbers = false; this.stale = true; this.wake(); }
  /** Slides some parts out the way they'd really come, a battery say, after whatever is in their way. Null puts them back. Gives the keys of everything that had to move. */
  takeOut(keys: string[] | null): string[] { if (!this.built || this.sim || (!keys?.length && !this.outing)) return []; if (keys?.length) this.unpose(); if (this.open) this.setOpen(0); this.stale = true; this.wake(); const l = (this.outing ??= new Outing(this.built, this.parts, this.screens, this.calm)).want(keys); this.roomFor(); return l; }
  /** Steps back if what has come out would be off the picture, and goes back to where it stood once it's all in again. */
  private roomFor() { const l = this.outing!.trips, was = this.stoodAt; if (!l.length) { this.stoodAt = undefined; if (was && !this.near) this.fly(was.at, was.d, was.far); return; } const d = this.camera.position.clone().sub(this.controls.target), far = d.length(), v = new THREE.Vector3(), eye = new THREE.Vector3(...this.eye), out = l.flatMap((t) => this.points.slice(t.item * 8, t.item * 8 + 8).map((p) => p.clone().add(v.set(...t.by).divideScalar(1000)))); this.camera.updateMatrixWorld(); if (this.glide || !out.some((p) => { v.copy(p).add(eye).project(this.camera); return Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.92; })) return; const all = [...this.points, ...out], mid = new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()); d.normalize(); this.stoodAt ??= { at: this.controls.target.clone(), d: d.clone(), far }; const to = this.back(d, all, mid); this.fly(mid.add(eye), d, Math.max(far, to)); }
  private stoodAt?: { at: THREE.Vector3; d: THREE.Vector3; far: number };
  /** Does something with every part in its own paint and in its place, for a picture to keep, then goes back to how it was. */
  private asMade<T>(f: () => T): T { const { over, outing, numbers } = this; over?.lift(); outing?.rest(); this.over = this.outing = undefined; this.numbers = false; try { return f(); } finally { Object.assign(this, { over, outing, numbers }); this.restyle(); this.stale = true; } }
  /** Nothing painted over, nothing out and nothing pointed at, for a new design or a test. */
  private tidy() { this.peel(); this.outing?.back(); this.outing = this.stoodAt = undefined; this.halo?.rest(); }
  /** Lays a coloured sheet of numbers through the machine: air speed, heat. Millimetres, in the machine's own frame. */
  slice(s: { w: number; h: number; data: ArrayLike<number>; hole?: ArrayLike<number>; lo: number; hi: number; /** Speed of air nothing has disturbed. That's left clear. */ calm?: number; /** How far off that speed, as a share of it, the colour starts to show, and how much further it's solid. */ clear?: readonly [number, number] } | null, at: Vec = [0, 0, 0], size: [number, number] = [1, 1], flip = false) {
    this.wake(); this.stale = true; if (this.cutaway) { this.root.remove(this.cutaway); (this.cutaway.material as THREE.MeshBasicMaterial).map?.dispose(); (this.cutaway.material as THREE.Material).dispose(); this.cutaway.geometry.dispose(); this.cutaway = undefined; } if (!s) return;
    const [from, over] = s.clear ?? [0.13, 0.2], px = new Uint8Array(s.w * s.h * 4), col = new THREE.Color(); for (let i = 0; i < s.w * s.h; i++) { heat(col, (s.data[i] - s.lo) / Math.max(1e-9, s.hi - s.lo)); col.convertLinearToSRGB(); px[i * 4] = col.r * 255; px[i * 4 + 1] = col.g * 255; px[i * 4 + 2] = col.b * 255; px[i * 4 + 3] = s.hole?.[i] ? 0 : s.calm ? 225 * Math.min(1, Math.max(0, Math.abs(s.data[i] / s.calm - 1) - from) / over) : 205; }
    const t = new THREE.DataTexture(px, s.w, s.h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.PlaneGeometry(size[0] / 1000, size[1] / 1000); if (flip) g.scale(-1, 1, 1); g.rotateX(Math.PI / 2);
    this.cutaway = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color().setScalar(1 / FLAT), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); this.cutaway.position.set(at[0] / 1000, at[1] / 1000, at[2] / 1000); this.root.add(this.cutaway);
  }
  private cutaway?: THREE.Mesh;
  /** Shows the air round it: how hard it pulls and pushes on the skin, or how fast it goes past, with a slice through it at the wing. Null takes it off again. */
  blow(a: Air | null, show: Show = "press") {
    if (this.breeze?.seen === a && this.breeze?.show === show) return; if (this.breeze) { this.breeze.leave(); this.breeze = undefined; this.numbers = false; this.slice(null); } this.wake(); this.stale = true; if (!a || !this.built || this.sim) return;
    this.dress(PLAIN); const home = this.built.rest[0].at; this.untint(); this.numbers = true; this.breeze = new Breeze(a, show, this.parts, this.root, this.all, home, !!this.o.still || matchMedia("(prefers-reduced-motion: reduce)").matches); if (show === "speed") { const at = a.slice.place!.at; this.slice(a.slice, [at[0] + home[0], at[1] + home[1], at[2] + home[2]], a.slice.size); }
  }
  private breeze?: Breeze;
  resize(w = this.host.clientWidth, h = this.host.clientHeight) { if (!w || !h) return; /* A big sharp screen has more dots than anybody can see, and each one costs. */ this.renderer.setPixelRatio(this.plate ? 1 : Math.min(devicePixelRatio, 2, Math.max(0.6, Math.sqrt((graphics.now.dots * 1e6) / (w * h))))); this.renderer.setSize(w, h); this.camera.aspect = w / h; this.centre(); this.wake(); }
  /** What one piece of a part is painted with. */
  private coat(bits: Bit[], i: number, shape: Shape, it?: { mat?: string; key: string }): { s: Surface; p: Paint } { const b = bits[i], main = !i || (b.c === bits[0].c && b.shine === bits[0].shine), s = surfaceOf(it?.mat, b.shine, !!it && main, b.c, !!b.lamp); return { s, p: paintOf(b.c, s, dress(shape), `${it?.key ?? "thing"} ${i}`) }; }
  /** Other colours on the same shapes, quick enough to follow a hand on a colour picker. False if that isn't the design on show, so it has to be shown afresh. */
  recolour(b: Built): boolean {
    const was = this.built; if (!was || was.shapes !== b.shapes || was.m.items.length !== b.m.items.length) return false; const style = this.style; this.dress(PLAIN); this.built = b; let any = false;
    b.m.items.forEach((item, i) => { const old = was.m.items[i], part = this.parts.get(item.key); if (old.bits === item.bits || !part) return; item.bits.forEach((q, k) => {
      if (q.c === old.bits[k].c && item.bits[0].c === old.bits[0].c) return; const m = part.mats[k], mesh = part.group.children[k] as THREE.Mesh | undefined; if (!m || !mesh) return; any = true; const had = mesh.userData.paint as Paint, { s, p } = this.coat(item.bits, k, b.shapes[i][k], item);
      // Nearly always it's the same surface in another colour. Painted wood stops showing its grain, so that's another surface.
      let to = m; if (JSON.stringify(s) === JSON.stringify(had.s) && !s.sheen && s.kind !== KIND.glass && s.kind !== KIND.glow) m.color.setRGB(...p.color); else { to = painted(p, this.all, true); const { transparent, opacity, depthWrite, clippingPlanes, clipShadows } = m; Object.assign(to.userData, { clear: s.kind === KIND.glass, thin: to.opacity }); Object.assign(to, { transparent, opacity, depthWrite, clippingPlanes, clipShadows }); part.mats[k] = to; if (part.plain === m) part.plain = to; m.dispose(); }
      for (const c of part.group.children as THREE.Mesh[]) { if (c.material === m) c.material = to; if (c.userData.paint === had) c.userData.paint = p; } }); });
    if (any) { this.stale = true; this.wake(); if (this.share !== null) this.sawOpen(this.share); } this.dress(style); return true;
  }
  private bits(bits: Bit[], shapes: Shape[], it?: { mat?: string; key: string }): { group: THREE.Group; mats: THREE.MeshPhysicalMaterial[] } {
    const group = new THREE.Group(), mats: THREE.MeshPhysicalMaterial[] = []; bits.forEach((b, i) => {
      const { s, p } = this.coat(bits, i, shapes[i], it), m = painted(p, this.all, true), clear = s.kind === KIND.glass; Object.assign(m.userData, { clear, thin: m.opacity });
      if (b.lamp) { m.emissiveIntensity = 0; this.lamps.set(b.lamp, [...(this.lamps.get(b.lamp) ?? []), m]); } const mesh = new THREE.Mesh(geo(shapes[i]), m); Object.assign(mesh.userData, { paint: p, shape: shapes[i], solid: !clear && !s.pass }); mesh.castShadow = !clear && !s.pass; mesh.receiveShadow = true; group.add(mesh); mats.push(m); }); return { group, mats };
  }
  private way?: Way; private sawn: { mesh: THREE.Mesh; rim: THREE.LineSegments; area: number; item: number }[] = []; private plane = new THREE.Plane(); private share: number | null = null; private shut = -1e9; private own = false;
  /** Saws it open and takes the nearer half away, `share` of the way through. Null closes it up again. Gives back the places in the list of the parts it goes through, the biggest first. */
  sawOpen(share: number | null, way = this.way): number[] {
    if (share !== null) this.unpose(); const turned = way?.axis !== this.way?.axis || way?.flip !== this.way?.flip; this.way = way; this.wake(); if (share !== this.share || turned) this.stale = true; const b = this.built, was = turned ? null : this.share; if (this.share !== null) this.shut = performance.now(); for (const s of this.sawn) { s.mesh.removeFromParent(); s.rim.removeFromParent(); s.mesh.geometry.dispose(); s.rim.geometry.dispose(); (s.mesh.material as THREE.Material).dispose(); } this.sawn = []; if (!b || this.sim) share = null; this.share = share;
    const cut = share === null || !b ? null : across(b, share, way), planes = cut ? [this.plane] : null; if (cut) this.plane.set(new THREE.Vector3(...cut.n).negate(), cut.d / 1000); this.renderer.localClippingEnabled = !!cut; for (const p of this.parts.values()) for (const m of p.mats) { m.clippingPlanes = planes; m.clipShadows = true; } for (const s of this.screens) (s.mesh.material as THREE.Material).clippingPlanes = planes;
    // The lamps come round to whichever side has been opened, or there'd be nothing to see but shade.
    if (!this.sim) this.under(cut?.n[0] ? "opened" : "studio"); if (!this.sim && (turned || (was === null) !== (share === null))) this.light(this.size); this.restyle(); if (!cut || !b) return [];
    b.m.items.forEach((item, i) => { const { turn, at } = placed(b, i), c = cutFor(cut, turn, at); item.bits.forEach((bit, k) => { const { face, rim } = saw(b.shapes[i][k], c, true); if (!face) return; const g = new THREE.BufferGeometry(), n = new Float32Array(face.positions.length); for (let j = 0; j < n.length; j++) n[j] = c.n[j % 3]; g.setAttribute("position", new THREE.BufferAttribute(face.positions, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(face.triangles, 1));
      const group = this.parts.get(item.key)!.group, had = (group.children[k] as THREE.Mesh).userData.paint as Paint, own = GRAINED.has(had.s.kind), paint: Paint = own ? had : { ...had, ...paintOf(raw(bit.c), CUT, dress(b.shapes[i][k]), item.key) }, mat = painted(paint, this.all, false), mesh = new THREE.Mesh(g, mat), line = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(rim, 3)), RIM); Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); mesh.receiveShadow = mesh.castShadow = true; Object.assign(mesh.userData, { sawn: true, paint, solid: true }); group.add(mesh, line); let area = 0; const { positions: p, triangles: t } = face; for (let j = 0; j < t.length; j += 3) { const [x, y, z] = [t[j] * 3, t[j + 1] * 3, t[j + 2] * 3], u = [0, 1, 2].map((q) => p[y + q] - p[x + q]) as Vec, v = [0, 1, 2].map((q) => p[z + q] - p[x + q]) as Vec; area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } this.sawn.push({ mesh, rim: line, area, item: i }); }); });
    // Round to where it can be seen, unless that's where the eye is already.
    if (was === null) { const d = this.camera.position.clone().sub(this.controls.target).normalize(); if (d.dot(new THREE.Vector3(...cut.n)) < 0.72) { const to = new THREE.Vector3(...cut.from).normalize(); this.near = false; if (!turned && performance.now() - this.shut < 200) this.aim(cut.from); else this.fly(new THREE.Vector3(...this.eye), to, this.back(to, this.corners())); } }
    this.restyle(); const sum = new Map<number, number>(); for (const s of this.sawn) sum.set(s.item, (sum.get(s.item) ?? 0) + s.area); return [...sum].sort((p, q) => q[1] - p[1]).map(([i]) => i);
  }
  /** Puts a machine on show, standing as it rests. */
  show(b: Built) {
    this.tidy();
    /* Somebody making one part bigger, press by press, is still looking at that part. */ const near = this.near && !!this.built, eye0 = this.eye, at0 = this.camera.position.clone(), to0 = this.controls.target.clone(); this.wake(); this.stale = true; this.faded = this.numbers = false; this.built = b; this.sim = null; this.qs = null; this.grip = null; this.controls.enabled = true; this.onPose?.(); this.through = -1; this.peek = undefined; this.chosen = null; this.clear(); this.under("studio"); this.lamps.clear(); this.parts.clear(); this.away = undefined; this.open = 0; this.glide = undefined; this.near = false; const mid: Vec = [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2, (b.lo[2] + b.hi[2]) / 2];
    b.m.links.forEach((_, n) => { const g = new THREE.Group(); this.links.push(g); this.root.add(g); pose(g, [b.rest[n].at[0] / 1000, b.rest[n].at[1] / 1000, b.rest[n].at[2] / 1000], b.rest[n].turn); });
    b.m.items.forEach((item, i) => { const { group, mats } = this.bits(item.bits, isSet(b, i) ? [lumps(b.shapes[i][0])[0]] : b.shapes[i], item), m = euler(item.turn), hold = new THREE.Group(); hold.scale.setScalar(0.001); const inner = group; pose(inner, item.at, m); hold.add(inner); this.links[item.link].add(hold); if (isSet(b, i)) for (const s of lumps(b.shapes[i][0]).slice(1)) { const one = group.children[0] as THREE.Mesh, m = new THREE.Mesh(geo(s), one.material); Object.assign(m.userData, one.userData, { shape: s }); m.castShadow = one.castShadow; m.receiveShadow = true; group.add(m); } this.parts.set(item.key, { group: inner, home: inner.matrix.clone(), mats }); });
    for (const s of b.m.screens) { const canvas = document.createElement("canvas"); canvas.width = s.px; canvas.height = Math.round((s.px * s.h) / s.w); const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; const g = canvas.getContext("2d")!; g.fillStyle = s.bg; g.fillRect(0, 0, canvas.width, canvas.height); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w / 1000, s.h / 1000), underLight(new THREE.MeshPhysicalMaterial({ color: "#060607", emissive: "#fff", emissiveMap: texture, emissiveIntensity: GLOW, roughness: 0.12 }), this.all)); pose(mesh, [s.at[0] / 1000, s.at[1] / 1000, s.at[2] / 1000], euler(s.turn)); this.links[s.link].add(mesh); this.screens.push({ name: s.name, canvas, texture, mesh }); }
    // They show what they would just after it's switched on. The letters may still be on their way, so it's done again once they've come.
    if (this.screens.length) { const how = atRest(b), put = () => { if (this.built !== b || this.sim) return; for (const p of this.screens) this.fillIn(p, how[p.name]); }; put(); void letters().then(put); }
    this.size = Math.hypot(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]) / 2000; this.points = b.m.items.flatMap((item, i) => { const l = b.rest[item.link], m = euler(item.turn), { lo, hi } = b.bulk[i]; return Array.from({ length: 8 }, (_, c) => { const p = [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]], q = [0, 1, 2].map((k) => item.at[k] + m[k * 3] * p[0] + m[k * 3 + 1] * p[1] + m[k * 3 + 2] * p[2]); return new THREE.Vector3(...([0, 1, 2].map((k) => (l.at[k] + l.turn[k * 3] * q[0] + l.turn[k * 3 + 1] * q[1] + l.turn[k * 3 + 2] * q[2] - mid[k]) / 1000) as Vec)); }); }); this.scene.background = null; this.scene.fog = null; this.rule(this.size, [mid[0] / 1000, mid[1] / 1000, Math.min(0, b.lo[2] / 1000) - 0.0002]); this.eye = [mid[0] / 1000, mid[1] / 1000, mid[2] / 1000]; { const l = b.rest[0], d = l ? mid.map((v, i) => v - l.at[i]) : [0, 0, 0]; this.off = [0, 1, 2].map((k) => (l ? (l.turn[k] * d[0] + l.turn[k + 3] * d[1] + l.turn[k + 6] * d[2]) / 1000 : 0)) as Vec; } this.home(); if (near) { const by = new THREE.Vector3(...this.eye).sub(new THREE.Vector3(...eye0)); this.camera.position.copy(at0).add(by); this.controls.target.copy(to0).add(by); this.near = true; this.controls.minDistance = Math.min(this.controls.minDistance, this.size * 0.2); this.controls.update(); } this.light(this.size); this.openNow = 0; this.spread(0); this.restyle();
  }
  private fillIn(p: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture }, f?: (c: CanvasRenderingContext2D, w: number, h: number) => void) { if (!f) return; this.wake(100); this.stale = true; const g = p.canvas.getContext("2d")!; g.save(); try { f(g, p.canvas.width, p.canvas.height); } catch { /* It keeps what it had. */ } g.restore(); p.texture.needsUpdate = true; }
  private kept: [number, number, number, number] = [0, 0, 0, 0];
  /** From where its first part is to the middle of the whole of it, as that part sees it. A bottle's first part starts at its foot. */
  private off: Vec = [0, 0, 0];
  private middle(s: Sim): Vec { const at = s.at, m = s.turn, o = this.off; return s.brain.eye?.() ?? [0, 1, 2].map((i) => at[i] + m[i * 3] * o[0] + m[i * 3 + 1] * o[1] + m[i * 3 + 2] * o[2]) as Vec; }
  /** Pixels at the left, right, top and bottom that panels cover, so the machine sits in the middle of what's left. */
  keep(l: number, r: number, t: number, b: number) { this.kept = [l, r, t, b]; this.centre(); }
  private centre() { this.wake(); const [l, r, t, b] = this.kept, w = this.host.clientWidth, h = this.host.clientHeight; if (l || r || t || b) this.camera.setViewOffset(w, h, (r - l) / 2, (b - t) / 2, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  /** The corners of some parts, or of all of them, with it this far apart. */
  private corners(types?: string[] | null, open = this.open) { const m = this.built?.m.items; if (open && this.away && m) { const up = this.lift(open); return this.away.flatMap(({ l, pts }) => { if (l.poured) return []; if (types && !types.includes(m[l.item].type)) return []; const s = gone(l.moves, open), v = new THREE.Vector3(s[0] / 1000, s[1] / 1000, s[2] / 1000 + up); return pts.map((p) => p.clone().add(v)); }); } return m && types ? m.flatMap((item, i) => (types.includes(item.type) ? this.points.slice(i * 8, i * 8 + 8) : [])) : this.points; }
  /** What has come off downwards mustn't sink into the floor, so all of it goes up by that much. Metres. */
  private lift(open: number) { if (!this.away || !open) return 0; let low = Infinity, was = Infinity; for (const { l, pts } of this.away) { if (l.poured) continue; const s = gone(l.moves, open)[2] / 1000; for (const p of pts) { low = Math.min(low, p.z + s); was = Math.min(was, p.z); } } return Math.max(0, was - low) + Math.min(1, open * 3) * this.size * 0.04; }
  /** Where the middle of it is, from the middle of it put together. Taken apart, it grows more one way than another. */
  private heart(open = this.open) { return open && this.away && !this.sim ? new THREE.Box3().setFromPoints(this.corners(null, open)).getCenter(new THREE.Vector3()) : new THREE.Vector3(); }
  /** How far back to stand to fit all of these in, clear of the panels. */
  private back(d: THREE.Vector3, pts: THREE.Vector3[], mid = new THREE.Vector3()) {
    const side = new THREE.Vector3().crossVectors(UP, d).normalize(), up = new THREE.Vector3().crossVectors(d, side), t = Math.tan((this.camera.fov * Math.PI) / 360), [L, R, T, B] = this.kept, W = this.host.clientWidth || 1, H = this.host.clientHeight || 1, ty = t * Math.max(0.3, (H - T - B) / H), tx = t * this.camera.aspect * Math.max(0.3, (W - L - R) / W), v = new THREE.Vector3(); let far = 0.01;
    for (const p of pts) { v.subVectors(p, mid); const z = v.dot(d); far = Math.max(far, Math.abs(v.dot(side)) / tx + z, Math.abs(v.dot(up)) / ty + z); } return far * 1.12;
  }
  /** Where to look and how far back to stand so it fills the window, seen from `d`. In pieces it's lopsided, so the middle of it isn't the middle of the picture. */
  private fill(d: THREE.Vector3, open = this.open): { c: THREE.Vector3; far: number } {
    const pts = this.corners(null, open), c = this.heart(open), far0 = this.back(d, pts, c); if (!open || !this.away || this.sim) return { c, far: far0 }; const side = new THREE.Vector3().crossVectors(UP, d).normalize(), up = new THREE.Vector3().crossVectors(d, side), t = Math.tan((this.camera.fov * Math.PI) / 360), [L, R, T, B] = this.kept, W = this.host.clientWidth || 1, H = this.host.clientHeight || 1, ty = t * Math.max(0.3, (H - T - B) / H), tx = t * this.camera.aspect * Math.max(0.3, (W - L - R) / W), v = new THREE.Vector3(), at = c.clone(); let far = far0;
    for (let n = 0; n < 4; n++) { let l = 1e9, r = -1e9, lo = 1e9, hi = -1e9; for (const p of pts) { v.subVectors(p, at); const z = Math.max(far / 20, far - v.dot(d)), x = v.dot(side) / z / tx, y = v.dot(up) / z / ty; l = Math.min(l, x); r = Math.max(r, x); lo = Math.min(lo, y); hi = Math.max(hi, y); } at.addScaledVector(side, (tx * (l + r) * far) / 2).addScaledVector(up, (ty * (lo + hi) * far) / 2); far *= (Math.max(r - l, hi - lo) / 2) * 1.09; }
    const k = Math.min(1, open / 0.3), s = k * k * (3 - 2 * k); return { c: c.lerp(at, s), far: far0 + (far - far0) * s };
  }
  private limits(far: number) { this.wake(); this.camera.near = Math.max(0.004, far / 30); this.camera.far = 4000; this.camera.updateProjectionMatrix(); this.controls.minDistance = far * 0.2; this.controls.maxDistance = Math.max(far * 6, 30); }
  /** Looks at it from a direction, just far enough away to fit all of it in. */
  aim(from: Vec, zoom = 1, at = this.eye) {
    const d = new THREE.Vector3(...from).normalize(), f = this.fill(d), { c } = f, far = f.far * zoom; this.glide = undefined; this.near = false;
    this.controls.target.set(...at).add(c); this.camera.position.copy(this.controls.target).addScaledVector(d, far); this.limits(far); this.controls.update();
  }
  /** Looks at the whole of it: from its usual side, or from wherever somebody has turned it to. */
  home() { const d = this.camera.position.clone().sub(this.controls.target); this.aim(this.own ? [d.x, d.y, d.z] : this.usual()); }
  private usual = (): Vec => this.built?.m.play.view?.from ?? [1, -0.95, 0.62];
  /** Goes to look at some parts, with the rest faded, from whatever side it's being looked at now. Null goes back to the whole of it. */
  look(types: string[] | null) {
    if (!this.built || this.sim) return; this.pick(types); if (!types && !this.near) return; this.near = !!types; const all = this.corners(types), d = this.camera.position.clone().sub(this.controls.target).normalize(), { c: heart, far: whole } = this.fill(d), mid = types ? new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()) : heart;
    // Not so close that there's no telling where on the machine it is.
    const far = types ? Math.min(whole, Math.max(this.back(d, all, mid) * 1.45, whole * 0.3)) : whole; this.fly(mid.add(new THREE.Vector3(...this.eye)), d, far);
  }
  /** The same for a part somebody has picked, but only goes closer when it's too small to see well from here. */
  seek(types: string[] | null) { if (!this.built || this.sim) return; if (!types) return this.look(null); /* One that's being looked at already may grow a good deal before the view goes back out again. */ const same = types.join(), small = this.near && same === this.sought ? 0.6 : 0.36; this.sought = same; const d = this.camera.position.clone().sub(this.controls.target).normalize(), all = this.corners(types); if (this.back(d, all, new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3())) < this.fill(d).far * small) return this.look(types); if (this.near) this.look(null); this.pick(types); }
  private fly(at: THREE.Vector3, d: THREE.Vector3, far: number) { this.limits(far); this.controls.minDistance = Math.min(this.controls.minDistance, this.size * 0.2); const to = at.clone().addScaledVector(d, far); if (this.o.still || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.controls.target.copy(at); this.camera.position.copy(to); this.controls.update(); return; } this.glide = { from: this.camera.position.clone(), to, at0: this.controls.target.clone(), at1: at, t: 0 }; }
  private light(r: number, at: Vec = [0, 0, 0]) { this.wake(100); const s = this.sun, k = Math.max(r * 2.2, 0.05), { d, wide } = this.lit.key, far = k * 5 + Math.min(60, Math.max(0, at[2]) * 2.2); s.position.set(at[0] + d[0] * k * 2.6, at[1] + d[1] * k * 2.6, at[2] + d[2] * k * 2.6); s.target.position.set(...at); Object.assign(s.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 0, far }); s.shadow.camera.updateProjectionMatrix(); s.shadow.normalBias = k * (this.sim ? 0.0012 : 0.0022); s.shadow.bias = -0.0002; this.soft = (far * (this.lit.sky.disc ?? wide)) / (2 * k); this.lamp = k; }
  /** Half the width of the patch that shadows are worked out for. */ private lamp = 1;
  /** Takes it apart: 0 is put together, 1 is every part and screw by itself, well clear of the rest. */
  setOpen(v: number) { v = Math.min(1, Math.max(0, v)); if (v === this.open || this.sim || !this.built) return; if (v) this.unpose(); this.wake(); if (v && !this.away) this.loosen(); this.open = v; this.near = false; if (this.glide) { this.camera.position.copy(this.glide.to); this.controls.target.copy(this.glide.at1); this.glide = undefined; } if (this.o.still) { this.openNow = v; this.spread(v); this.home(); } }
  /** Works out how it comes apart. Takes a moment, so it waits until it's wanted. */
  private loosen() {
    const b = this.built!, { loose, size } = apart(b), mid = this.eye; this.wider = size; this.away = loose.map((l) => { const item = b.m.items[l.item], p = this.parts.get(item.key)!, link = m3(b.rest[item.link].turn), own = m3(euler(item.turn)), one = l.one !== undefined, group = one ? p.group.children[l.one!] : p.group, box = new THREE.Box3();
      if (one) box.setFromArray((group as THREE.Mesh).geometry.attributes.position.array as Float32Array); const at = new THREE.Vector3(...item.at), off = new THREE.Vector3(...b.rest[item.link].at), pts = one ? Array.from({ length: 8 }, (_, c) => new THREE.Vector3(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).applyMatrix3(own).add(at).applyMatrix3(link).add(off).divideScalar(1000).sub(new THREE.Vector3(...mid))) : this.points.slice(l.item * 8, l.item * 8 + 8);
      // On the screen it all goes at once and every way, not only the way each part slides.
      const off1 = gone(l.moves, 1), heart = pts.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1000 / pts.length).toArray(), by = off1.map((v, k) => v * SLIDES + heart[k] * BURST) as Vec; return { l: l.poured ? l : { ...l, moves: [{ by, from: 0 }] }, group, home: one ? new THREE.Matrix4() : p.home, back: (one ? link.clone().multiply(own) : link).transpose(), pts }; });
    // A picture on a screen goes along with the display it's on.
    const on = holding(b); this.riders = this.screens.map((s) => { const n = b.m.screens.findIndex((q) => q.name === s.name); return { mesh: s.mesh, home: s.mesh.matrix.clone(), on: this.away!.find((x) => x.l.item === on[n]), link: m3(flip(b.rest[b.m.screens[n].link].turn)) }; });
  }
  private riders: { mesh: THREE.Mesh; home: THREE.Matrix4; on?: { l: Loose }; link: THREE.Matrix3 }[] = [];
  /** How many separate things there are to see. */ get pieces(): number { return this.away?.filter((x) => !x.l.poured).length ?? 0; }
  private spread(v: number) {
    this.wake(100); this.stale = true; if (!this.away) return; const m = new THREE.Matrix4(), up = this.lift(v) * 1000, s = new THREE.Vector3();
    for (const { l, group, home, back } of this.away) { if (l.poured) { group.visible = v < 0.004; continue; } const g = gone(l.moves, v); s.set(g[0], g[1], g[2] + up).applyMatrix3(back); m.makeTranslation(s.x, s.y, s.z); group.matrixAutoUpdate = false; group.matrix.multiplyMatrices(m, home); group.matrixWorldNeedsUpdate = true; } for (const { mesh, home, on, link } of this.riders) { if (!on) continue; const g = gone(on.l.moves, v); s.set(g[0], g[1], g[2] + up).applyMatrix3(link).divideScalar(1000); m.makeTranslation(s.x, s.y, s.z); mesh.matrixAutoUpdate = false; mesh.matrix.multiplyMatrices(m, home); mesh.matrixWorldNeedsUpdate = true; }
    const wide = 1 + (this.wider - 1) * v; /* Black parts against a black floor can't be seen, so it's lighter while things are lying about. */ if (this.o.dark && !this.sim) this.all.uGround.value.set(...DARK).multiplyScalar(1 + 2.4 * v); this.all.uReach.value = this.size * 8000 * Math.max(1, wide * 0.7); this.ground.scale.setScalar((this.all.uReach.value as number) / 1000); this.light(this.size * wide);
  }
  /** Keeps all of it in the picture as it comes apart, from wherever it's being looked at and as close as somebody has gone. */
  private follow(was: number, now: number) { if (this.sim) return; const d = this.camera.position.clone().sub(this.controls.target), far = d.length(); d.normalize(); const a = this.fill(d, was), z = this.fill(d, now), to = this.controls.target.add(z.c).sub(a.c); this.limits(Math.max(far * (z.far / a.far), 0.02)); this.controls.minDistance = Math.min(this.controls.minDistance, this.size * 0.2); this.camera.position.copy(to).addScaledVector(d, far * (z.far / a.far)); }
  /** Shows some parts properly and fades the rest. Null brings everything back. */
  pick(types: string[] | null) {
    if (!this.built) return; this.wake(); this.faded = !!types; this.stale = true; this.built.m.items.forEach((item) => { const p = this.parts.get(item.key)!, on = !types || types.includes(item.type);
      for (const m of p.mats) { const { clear, thin } = m.userData as { clear: boolean; thin: number }, through = !!types || thin < 1; /* three.js writes see-through into the shader, so it has to be told to write it again. */ if (m.transparent !== through || (clear && m.transmission > 0 !== on)) { m.transparent = through; if (clear) m.transmission = on ? 1 : 0; m.needsUpdate = true; } m.opacity = on ? thin : 0.07; m.depthWrite = on; }
      p.group.children.forEach((c) => { /* What's picked goes over the faint ones, or it'd take on their colour. */ c.renderOrder = !types ? 0 : on ? 2 : 1; if (c instanceof THREE.LineSegments || c.userData.sawn) c.visible = on; else c.castShadow = on && c.userData.solid === true; }); });
    this.chosen = types; this.restyle();
  }
  // ---- drawn another way, and parts put out of sight ----
  private style: Style = PLAIN; private chosen: string[] | null = null; private out = new Set<string>(); private swapped = new Map<THREE.Mesh, { was: THREE.Material; to: THREE.MeshStandardMaterial }>(); private lines = new Map<THREE.Mesh, THREE.LineSegments>(); private edge = new THREE.LineBasicMaterial({ color: "#14150f", transparent: true, opacity: 0.55 });
  /** See-through, a colour to each part, edges and the floor. */
  dress(s: Style) { if (JSON.stringify(s) === JSON.stringify(this.style)) return; this.style = s; this.stale = true; this.wake(); this.restyle(); }
  /** Puts some parts out of sight, by their keys. */
  hide(keys: ReadonlySet<string>) { if (keys.size === this.out.size && [...keys].every((k) => this.out.has(k))) return; this.out = new Set(keys); this.stale = true; this.wake(); this.restyle(); }
  /** It's drawn some other way than usual, so the photograph, which only knows the usual, stays out of it. */
  private get styled() { return this.style.clear || this.style.tints || this.style.edges; }
  private restyle() {
    this.ground.visible = !this.sim && !!this.built && this.style.grid; for (const [mesh, { was, to }] of this.swapped) { if (mesh.material === to) mesh.material = was; to.dispose(); } this.swapped.clear(); if (!this.built || this.sim) { this.drop(); return; }
    this.over?.lay(this.chosen, this.share === null ? null : [this.plane]);
    const kinds = [...new Set(this.built.m.items.map((i) => i.type))], { clear, tints, edges } = this.style, planes = this.share === null ? null : [this.plane]; this.edge.clippingPlanes = planes; if (!edges) this.drop(); this.edge.color.set(clear ? "#e8e9e2" : "#14150f"); this.edge.opacity = clear ? 0.22 : 0.55;
    /* Half way through swapping one design for another, some aren't there yet. */ this.built.m.items.forEach((item) => { const p = this.parts.get(item.key); if (!p) return; const on = !this.chosen || this.chosen.includes(item.type), tint = tintOf(kinds.indexOf(item.type)); p.group.visible = !this.out.has(item.key); for (const c of p.group.children) { const mesh = c as THREE.Mesh; if (!mesh.isMesh) continue;
      if (edges) { let l = this.lines.get(mesh); if (!l) { l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 32), this.edge); this.lines.set(mesh, l); mesh.add(l); } l.visible = on; }
      if ((!clear && !tints) || p.plain) continue; const was = mesh.material as THREE.MeshPhysicalMaterial, paint = mesh.userData.paint as Paint | undefined, to = underLight(new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }), this.all); if (tints) to.color.set(tint); else if (paint) to.color.setRGB(...paint.color); to.clippingPlanes = planes; to.clipShadows = true;
      if (clear || !on) Object.assign(to, { transparent: true, depthWrite: false, opacity: !on ? 0.05 : 0.3 }); to.side = mesh.userData.sawn ? THREE.DoubleSide : was.side; this.swapped.set(mesh, { was, to }); mesh.material = to; if (clear) mesh.castShadow = false; else if (on) mesh.castShadow = mesh.userData.solid === true; } });
    if (!clear) for (const p of this.parts.values()) for (const c of p.group.children) if ((c as THREE.Mesh).isMesh && c.userData.solid && !this.chosen) c.castShadow = true;
  }
  private drop() { for (const [mesh, l] of this.lines) { mesh.remove(l); l.geometry.dispose(); } this.lines.clear(); }
  // ---- where it's looked at from ----
  /** Looks at the whole of it from one side. */
  turnTo(from: Vec) { if (!this.built || this.sim) return; /* Hands stop at the floor, but the cube may go under it. */ this.controls.maxPolarAngle = from[2] < 0 || this.camera.position.z < this.controls.target.z ? Math.PI : Math.PI / 2 - 0.02; const d = new THREE.Vector3(...from).normalize(), { c, far } = this.fill(d); this.near = false; this.own = true; this.fly(new THREE.Vector3(...this.eye).add(c), d, far); }
  /** From its usual side again. */
  reset() { this.own = false; this.turnTo(this.usual()); this.own = false; }
  /** All of it in the window, from the side it's being looked at. */
  fit() { const d = this.camera.position.clone().sub(this.controls.target).normalize(); this.turnTo([d.x, d.y, d.z]); }
  seat(): Seat { const e = new THREE.Vector3(...this.eye), a = this.camera.position.clone().sub(e), b = this.controls.target.clone().sub(e); return { eye: [a.x, a.y, a.z], at: [b.x, b.y, b.z] }; }
  sit(s: Seat) { if (!this.built || this.sim) return; const e = new THREE.Vector3(...this.eye), at = e.clone().add(new THREE.Vector3(...s.at)), d = e.add(new THREE.Vector3(...s.eye)).sub(at), far = d.length(); /* As for the cube: one saved from underneath has to be let down there. */ this.controls.maxPolarAngle = d.z < 0 || this.camera.position.z < this.controls.target.z ? Math.PI : Math.PI / 2 - 0.02; this.near = true; this.own = true; this.fly(at, d.normalize(), far); }
  /** A small picture of it as it's seen just now, cut close round it. */
  thumb(w = 144, h = 108): string | undefined {
    if (!this.built || this.sim) return; const from = this.renderer.domElement, k = document.createElement("canvas"), g = k.getContext("2d"); if (!g) return;
    const seen = this.corners(null).map((p) => p.clone().project(this.camera)), xs = seen.map((p) => (p.x + 1) / 2 * from.width), ys = seen.map((p) => (1 - p.y) / 2 * from.height), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys), wide = Math.max(r - l, (b - t) * w / h) * 1.08 || from.width, high = wide * h / w;
    k.width = w; k.height = h; g.drawImage(from, (l + r - wide) / 2, (t + b - high) / 2, wide, high, 0, 0, w, h); return k.toDataURL("image/webp", 0.85);
  }
  /** Fades everything but some pieces for as long as it's asked to, so it's plain which ones are meant. They go by the names their colours are saved under. */
  hint(keys: string[] | null) { if (!this.built || this.sim) return; this.pointed = !!keys; if (keys) { this.meant = new Set(keys); this.under_ = keysOf(this.built.m.items); } this.wake(800); }
  private pointed = false; private meant?: Set<string>; private under_: (string | null)[][] = []; private faint = 0;
  private fade(real: number) {
    const on = this.pointed && !this.faded, to = on ? 1 : 0; if (!this.meant || (this.faint === to && !on)) return; const k = (this.faint = Math.abs(to - this.faint) < 0.012 ? to : this.faint + (to - this.faint) * (1 - Math.exp(-real * 13))), set = this.meant; if (this.faded) { this.faint = 0; return; }
    this.built!.m.items.forEach((item, i) => this.parts.get(item.key)?.mats.forEach((m, n) => { const { clear, thin } = m.userData as { clear: boolean; thin: number }, off = k > 0 && !set.has(this.under_[i]?.[n] ?? ""), through = off || thin < 1; if (m.transparent !== through || (clear && m.transmission > 0 === off)) { m.transparent = through; if (clear) m.transmission = off ? 0 : 1; m.needsUpdate = true; } m.opacity = off ? thin * (1 - 0.965 * k) : thin; /* What's meant goes over the faint ones, or it'd take on their colour. */ m.depthWrite = !off || k < 0.4; const c = this.parts.get(item.key)!.group.children[n]; if (c) c.renderOrder = !k ? 0 : off ? 1 : 2; })); if (k !== to) this.wake(100);
  }
  /** Drops the machine into a running test. */
  enter(sim: Sim) {
    this.tidy();
    this.unpose(); this.blow(null); this.sawOpen(null); this.own = false; this.sim = sim; this.was = undefined; this.leaveSet(); const p = sim.place; this.under(p.sky === "day" && (p.rain || (p.fog ?? 1e3) < 300) ? "grey" : p.sky); this.build(p); this.restyle(); this.controls.maxPolarAngle = Math.PI / 2 - 0.02; this.ground.visible = false; this.spread(0); this.open = this.openNow = 0; this.whirl ??= new Whirl(sim.b.m.rotors, sim.b.m.items, this.parts, this.all);
    for (const s of sim.specks) { const g = s.tall ? new THREE.ConeGeometry(s.size * 0.35, s.size, 4).rotateX(Math.PI / 2).translate(0, 0, s.size / 2) : new THREE.BoxGeometry(s.size, s.size * 0.7, s.size * 0.3), mesh = new THREE.InstancedMesh(g, underLight(new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.9 }), this.all), s.at.length / 3); this.set.add(mesh); this.specks.push({ mesh, seen: -1 }); }
    const v = sim.b.m.play.view, at = this.middle(sim); this.eye = at; this.yaw = sim.yaw; /* Low enough that the place shows behind it, and not just the floor. */ const from = v?.follow ? [-1, -0.3, 0.2] as Vec : v?.from ?? [-1, -0.5, 0.36], c = Math.cos(sim.yaw), n = Math.sin(sim.yaw); this.aim(v?.follow || !v?.from ? [from[0] * c - from[1] * n, from[0] * n + from[1] * c, from[2]] : from, (v?.far ?? 1.5) * (this.camera.aspect < 0.8 ? 0.7 : 1) * (p.sky === "indoors" ? 1 : 1.12), at); this.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ff501d", transparent: true, opacity: 0.7 })); this.trail.frustumCulled = false; this.set.add(this.trail);
  }
  /** Its propellers going round, while it's being tried out. */ private whirl?: Whirl;
  leave() { if (this.built) this.show(this.built); }
  private land?: Scenery; private sock?: Sock;
  private build(p: Place) { const land = (this.land = new Scenery(this.all, p, { much: graphics.now.plants, bits: graphics.now.bits })); this.set.add(land.group); this.scene.fog = land.fog; for (const th of p.things) this.add(th); land.settled(); this.walls.push(...land.stands); if (this.sim) this.fx = new Effects(this.set, this.all, this.sim, this.parts, graphics.now); }
  private add(th: Thing) {
    const land = this.land!, { left, group: grown, person } = land.takes(th), own = land.paint(), /* A wind sock's cloth is drawn by itself, because it moves. */ cloth = th.id === "windsock" ? th.bits.find((x) => x.shine === "cloth") : undefined, list = left.map((i) => th.bits[i]).filter((x) => x !== cloth), { group, mats } = this.bits(list, list.map((b) => shapeOf(this.kernel, b.s))), hold = new THREE.Group(), still = !th.kg && !th.moves, all: THREE.Material[] = [...mats];
    if (own && group.children[0]) { const m = group.children[0] as THREE.Mesh; mats[0]?.dispose(); m.material = all[0] = own; if (own.transparent) { m.castShadow = false; m.userData.unseen = true; m.renderOrder = 6; } } if (!th.hits.length && !th.kg) all.forEach((m, i) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2 - i * 2, polygonOffsetUnits: -8 - i * 8 }));
    if (cloth) { this.sock = new Sock([th.at[0], th.at[1], th.at[2] + 3.85], [cloth.c, "#f2efe6"], underLight(new THREE.MeshStandardMaterial({ roughness: 0.85 }), this.all)); this.set.add(this.sock.mesh); }
    group.scale.setScalar(0.001); hold.add(group); const y = th.yaw ?? 0; pose(hold, th.at, [Math.cos(y), -Math.sin(y), 0, Math.sin(y), Math.cos(y), 0, 0, 0, 1]); this.set.add(hold); this.things.set(th.id, hold); /* The plain shape of somebody stays hidden, unless the real one can't be fetched. */ if (person) { hold.add(person.group); group.visible = false; person.ready.then((m) => { all.push(...m); this.wake(); }, () => { group.visible = true; this.wake(); }); } if (still && th.as !== "tree") { land.covers(hold); land.shades(hold); if (grown) land.covers(grown); }
    if (grown) { this.set.add(grown); grown.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) all.push(...[m].flat()); }); } if (still && th.hits.length) { const box = new THREE.Box3(); for (const o of [hold, grown]) if (o) { o.updateMatrixWorld(true); box.expandByObject(o); } this.walls.push({ box, mats: all, hid: false }); }
  }
  /** Keeps the camera out of the ground, and on the same side of the water as the machine: it goes under when a submarine does. */
  private keepDry(p: Place, at: Vec, k: number) { const c = this.camera.position, low = (this.land?.floor(c.x, c.y) ?? 0) + 0.03; if (p.water !== undefined) { const under = at[2] < p.water - this.size * 0.6 - 0.12, to = under ? Math.min(c.z, p.water - 0.1) : Math.max(c.z, p.water + 0.06); c.z += (to - c.z) * k; } if (c.z < low) c.z = low; }
  private walls: Stand[] = []; private ray = new THREE.Ray();
  /** Anything big and still between the camera and the machine isn't drawn. It goes on throwing its shadow, so the light in the room stays as it was. */
  private seeThrough(at: Vec) { const c = this.camera.position, to = new THREE.Vector3(...at), far = c.distanceTo(to), hit = new THREE.Vector3(); this.ray.set(c, to.clone().sub(c).normalize()); for (const w of this.walls) { const hide = (w.face !== undefined && w.face.distanceToPoint(c) < 0) || w.box.containsPoint(c) || (this.ray.intersectBox(w.box, hit) !== null && hit.distanceTo(c) < far - this.size * 0.8 && !w.box.containsPoint(to)); if (hide !== w.hid) { w.hid = hide; for (const m of w.mats) m.colorWrite = m.depthWrite = m.allowOverride = !hide; } } }
  /** Draws one frame. */
  draw(dt = 0, /** The same, when it doesn't matter that a slow frame makes a bigger step. */ real = dt) {
    const s = this.sim;
    if (s) {
      s.b.m.links.forEach((_, i) => pose(this.links[i], s.w.place(i), s.w.turn(i))); for (const [id, i] of Object.entries(s.things)) { const g = this.things.get(id); if (g && !s.moved[id]) pose(g, s.w.place(i), s.w.turn(i)); } for (const [id, m] of Object.entries(s.moved)) { const g = this.things.get(id); if (g) pose(g, m.at, [Math.cos(m.yaw), -Math.sin(m.yaw), 0, Math.sin(m.yaw), Math.cos(m.yaw), 0, 0, 0, 1]); } this.whirl?.update(s); for (const x of s.eyes) { const g = x.gimbal, p = g && this.parts.get(x.item.key); if (!g || !p) continue; const { arm, head } = x.turns; for (const [l, m] of [[g.arm, arm], [g.head, head]] as const) for (const i of l) { const o = p.group.children[i]; if (o) pose(o, m.at, m.R); } }
      s.specks.forEach((k, i) => { const v = this.specks[i]; if (!v || v.seen === k.changed) return; v.seen = k.changed; const m = new THREE.Matrix4(); for (let j = 0; j < k.on.length; j++) { if (k.on[j]) m.makeRotationZ(j * 1.7).setPosition(k.at[j * 3], k.at[j * 3 + 1], k.at[j * 3 + 2]); else m.makeScale(0, 0, 0); v.mesh.setMatrixAt(j, m); } v.mesh.instanceMatrix.needsUpdate = true; v.mesh.computeBoundingSphere(); });
      const at = this.middle(s), yaw = s.yaw, k = dt ? 1 - Math.exp(-dt * 7) : 1, was = this.was ?? at, move = [0, 1, 2].map((i) => { const go = (at[i] - was[i]) * 0.95; return go + (at[i] - this.eye[i] - go) * k; }) as Vec; this.was = at; this.eye = [this.eye[0] + move[0], this.eye[1] + move[1], this.eye[2] + move[2]]; this.controls.target.set(...this.eye); this.camera.position.add(new THREE.Vector3(...move));
      if (s.b.m.play.view?.follow && performance.now() - this.hands > 2500) { let d = yaw - this.yaw; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); const t = d * (dt ? 1 - Math.exp(-dt * 2.2) : 1); this.yaw += t; this.camera.position.sub(this.controls.target).applyAxisAngle(UP, t).add(this.controls.target); } else this.yaw = yaw;
      this.keepDry(s.place, at, k); this.seeThrough(at); { const own = this.you && s.you ? s.you.at : undefined, /* From where they stand, there has to be shade round them as well as round the machine. */ far = own ? Math.max(5, Math.hypot(own[0] - at[0], own[1] - at[1]) * 1.3) : this.camera.position.distanceTo(this.controls.target); this.light(Math.max(this.size * 2.4, s.place.size[0] > 60 ? far * (graphics.now.shadow > 2048 ? 1.5 : 0.8) : Math.min(3.2, s.place.size[0] / 3, Math.max(1.2, far * 1.1))), own ? [(own[0] + at[0]) / 2, (own[1] + at[1]) / 2, Math.min(at[2], 3)] : this.eye); }
      { const m = s.b.m, inside = this.inside(s), low = at[2] < this.size * 1.6 + 0.1, up = m.rotors.length > 0 && at[2] > this.size * 0.6 + 0.08 && at[2] < 4; this.sock?.step(s.w.airAt(this.sock.top), s.w.t); this.land?.update({ t: s.w.t, cam: inside ?? this.camera, look: inside ? inside.getWorldDirection(new THREE.Vector3()).setZ(0).multiplyScalar(this.size * 3).add(inside.position) : this.controls.target, dots: this.renderer.getDrawingBufferSize(new THREE.Vector2()).y, shadow: this.lamp, foot: [at[0], at[1], low || m.wheels.length || up ? this.size * 0.72 : 0, up ? 1.1 * (1 - at[2] / 4) : 0], at, real, you: this.you && s.you ? { at: s.you.at, way: s.you.way, going: s.you.going } : undefined, feed: this.peek && this.through < 0 && s.eyes[this.peek.eye]?.sees.kind === "camera" ? this.peek.canvas : undefined }); this.fx?.update(this.lit.sky.shine ?? 0, (x, y) => this.land?.floor(x, y) ?? 0); }
      if (this.trail && s.trail.length > 1) { this.trail.geometry.dispose(); this.trail.geometry = new THREE.BufferGeometry().setFromPoints(s.trail.map((p) => new THREE.Vector3(...p))); } while (this.dots.children.length < s.marks.length) this.dots.add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial())); this.dots.children.forEach((d, i) => { const m = s.marks[i]; d.visible = !!m; if (m) { d.position.set(...m.at); d.scale.setScalar(m.r ?? 0.02); ((d as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(m.c); } });
      for (const [name, mats] of this.lamps) { const c = s.lamps[name]; for (const m of mats) { m.emissiveIntensity = c ? 1.6 : 0; if (c) m.emissive.set(c); } } this.paintDue -= dt; if (this.paintDue <= 0) { this.paintDue = 0.12; for (const p of this.screens) this.fillIn(p, s.brain.paint?.[p.name]); }
    } else if (this.open !== this.openNow) { const was = this.openNow, step = (this.open - was) * (dt ? 1 - Math.exp(-real * 9) : 1); this.openNow = Math.abs(this.open - was - step) < 2e-3 ? this.open : was + step; this.spread(this.openNow); this.follow(was, this.openNow); }
    const g = this.glide; if (g && !s) { g.t = Math.min(1, g.t + real / 0.6); const k = g.t * g.t * (3 - 2 * g.t); this.controls.target.lerpVectors(g.at0, g.at1, k); /* Round it and not through it, however far apart the two sides are. */ const a = g.from.clone().sub(g.at0), z = g.to.clone().sub(g.at1), bend = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), z.clone().normalize()); this.camera.position.copy(a).normalize().applyQuaternion(new THREE.Quaternion().slerp(bend, k)).multiplyScalar(a.length() + (z.length() - a.length()) * k).add(this.controls.target); if (g.t >= 1) { this.glide = undefined; if (this.camera.position.z >= this.controls.target.z) this.controls.maxPolarAngle = Math.PI / 2 - 0.02; } }
    if (!s) { const blown = this.over?.tick(real), slid = this.outing?.step(real, this.open > 0); if (slid) this.stale = true; if (blown || slid) this.wake(100); }
    if (this.breeze?.tick(real)) this.wake(100); if (!s) this.fade(real || 1); if (this.controls.update() || (s && !this.asleep) || this.glide) this.wake(100); if (s && !this.asleep && !document.hidden) graphics.tick(real); if (performance.now() < this.until) { this.expose(); if (s) this.peep(s, real); } else if (!this.o.still) this.dwell(real);
  }
  /** Which of its eyes fills the window, or none, when it's seen from outside. */ through = -1;
  /** The small picture beside the big one: from one of its eyes, or from outside while an eye has the window. */ peek?: { eye: number; canvas: HTMLCanvasElement };
  private lens = new THREE.PerspectiveCamera(60, 1, 0.02, 3000); private small?: { room: Darkroom; to: THREE.WebGLRenderTarget; busy: boolean; due: number; dots: Uint8Array };
  /** Puts the spare camera where one of the eyes is. A window that's a different shape from its picture keeps the whole width of it, so there may be more or less above and below. */
  private stood(x: Eye, s: Sim, aspect: number): THREE.PerspectiveCamera { const c = this.lens, { from, R } = x.stand(s); c.aspect = aspect; c.fov = (2 * Math.atan(Math.tan((x.sees.wide * Math.PI) / 360) / x.zoom / aspect) * 180) / Math.PI; c.position.set(...from); c.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(-R[1], R[2], -R[0], 0, -R[4], R[5], -R[3], 0, -R[7], R[8], -R[6], 0, 0, 0, 0, 1)); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  private inside(s: Sim) { const x = s.eyes[this.through], own = this.through < 0 && this.you ? this.stoodUp(s) : undefined; if (!own && x?.sees.kind !== "camera") return undefined; const c = own ?? this.stood(x, s, this.camera.aspect), [l, r, t, b] = this.kept, w = this.host.clientWidth, h = this.host.clientHeight; if (l || r || t || b) c.setViewOffset(w, h, (r - l) / 2, (b - t) / 2, w, h); else c.clearViewOffset(); return c; }
  /** Looking out of the eyes of whoever has the controller, unless one of the machine's own cameras has the window. */ get you() { return this.own_; } set you(on: boolean) { if (on === this.own_) return; this.own_ = on; if (!this.hears) { this.hears = true; this.looks(); } /* A drag looks round instead of going round. */ this.controls.enabled = !on; } private own_ = false; private hears = false; private head = new THREE.PerspectiveCamera(62, 1, 0.13, 3000);
  private stoodUp(s: Sim): THREE.PerspectiveCamera | undefined { const y = s.you; if (!y) return undefined; const c = this.head, h = this.land?.pilot?.head ?? new THREE.Vector3(...y.eyes).setZ(y.eyes[2] - 0.08), { way, up } = y.look, w = Math.cos(up); c.aspect = this.camera.aspect; c.up.set(0, 0, 1); /* Eyes are in the front of the head, a little above where it turns. */ c.position.set(h.x + Math.cos(way) * 0.09, h.y + Math.sin(way) * 0.09, h.z + 0.08); c.lookAt(c.position.x + Math.cos(way) * w, c.position.y + Math.sin(way) * w, c.position.z + Math.sin(up)); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  /** Draws something from where they stand, without the inside of their own head. */
  private asYou(f: () => void) { const p = this.land?.pilot, hid = this.walls.filter((w) => w.hid).flatMap((w) => w.mats), all = (on: boolean) => { for (const m of hid) m.colorWrite = m.depthWrite = m.allowOverride = on; if (p) p.headless = on; }; all(true); try { f(); } finally { all(false); } }
  /** Dragging looks round, and the picture follows the finger. */
  private looks() { let was: [number, number] | undefined; const d = this.renderer.domElement, off = () => { was = undefined; }; d.addEventListener("pointerdown", (e) => { if (this.you && this.through < 0) { was = [e.clientX, e.clientY]; d.setPointerCapture(e.pointerId); } }); d.addEventListener("pointermove", (e) => { const y = this.sim?.you; if (!was || !y || !this.you) return; const k = (this.head.fov * Math.PI) / 180 / Math.max(1, d.clientHeight); y.turn((e.clientX - was[0]) * k, (e.clientY - was[1]) * k); was = [e.clientX, e.clientY]; }); d.addEventListener("pointerup", off); d.addEventListener("pointercancel", off); }
  /** Draws something as one of its eyes would see it: not its own case, nor the marks that are only there for whoever's watching, and with the walls put back that were in the way from outside. */
  private asEye(x: Eye, f: () => void) { const own = this.parts.get(x.item.key)?.group, off = [own, this.trail, this.dots, ...this.panes(x)].filter((o): o is THREE.Group => !!o?.visible), hid = this.walls.filter((w) => w.hid).flatMap((w) => w.mats); for (const o of off) o.visible = false; for (const m of hid) m.colorWrite = m.depthWrite = m.allowOverride = true; try { f(); } finally { for (const o of off) o.visible = true; for (const m of hid) m.colorWrite = m.depthWrite = m.allowOverride = false; } }
  /** Clear things it looks out through, such as a submarine's dome. From inside they'd only be a bright haze. */
  private panes(x: Eye): THREE.Object3D[] { let l = this.clears.get(x); if (l || !this.sim) return l ?? []; const at = new THREE.Vector3(...x.stand(this.sim).from), box = new THREE.Box3(); l = []; for (const p of this.parts.values()) for (const o of p.group.children) { const m = o as THREE.Mesh; const q = m.material as THREE.Material; if (!m.isMesh || !(q.userData?.clear || (q.userData?.thin ?? 1) < 1)) continue; m.updateWorldMatrix(true, false); if (box.setFromObject(m).expandByScalar(0.003).containsPoint(at)) l.push(m); } this.clears.set(x, l); return l; }
  private clears = new WeakMap<Eye, THREE.Object3D[]>();
  /** Keeps the small picture up to date, a dozen times a second. It comes back from the graphics chip when it's ready, so nothing waits for it. */
  private peep(s: Sim, real: number) {
    const p = this.peek, x = p && s.eyes[p.eye]; if (!p || !x || !p.canvas.width) return; const W = p.canvas.width, H = p.canvas.height, k = (this.small ??= { room: new Darkroom(this.renderer, this.all), to: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), busy: false, due: 0, dots: new Uint8Array(0) }); k.due -= real; if (k.due > 0 || k.busy) return; /* Less often when frames are coming slowly, as the big picture matters more. */ k.due = real > 0.03 ? 0.2 : 1 / graphics.now.small; k.room.how = { smooth: Math.min(2, graphics.now.smooth), shade: Math.min(0.6, graphics.now.shade), rays: false }; const swap = this.through >= 0, g = p.canvas.getContext("2d")!;
    if (!swap && x.item.type === "cam-heat" && x.heat) { k.due = 0.2; thermal(g, W, H, x, s); return; } if (!swap && x.sees.kind !== "camera") { plot(g, W, H, x, s); return; } if (k.to.width !== W || k.to.height !== H) k.to.setSize(W, H); const c = swap ? this.camera : this.stood(x, s, W / H), show = () => this.room2(k.room, c, k.to); let was: [number, number, number, number] | undefined;
    if (swap) { was = this.kept; this.kept = [0, 0, 0, 0]; c.clearViewOffset(); c.aspect = W / H; c.updateProjectionMatrix(); show(); this.kept = was; c.aspect = this.host.clientWidth / Math.max(1, this.host.clientHeight); this.centre(); } else { c.clearViewOffset(); this.asEye(x, show); }
    k.busy = true; if (k.dots.length !== W * H * 4) k.dots = new Uint8Array(W * H * 4); void this.renderer.readRenderTargetPixelsAsync(k.to, 0, 0, W, H, k.dots).then(() => { if (p.canvas.width !== W || p.canvas.height !== H) return; const im = g.createImageData(W, H), row = W * 4; for (let y = 0; y < H; y++) im.data.set(k.dots.subarray((H - 1 - y) * row, (H - y) * row), y * row); g.putImageData(im, 0, 0); }).catch(() => {}).finally(() => { k.busy = false; });
  }
  /** What the window is drawn on, for filming it. */ get canvas() { return this.renderer.domElement; }
  /** A proper photograph from one of its eyes, this many dots wide. */
  async snap(n: number, W = 1920): Promise<HTMLCanvasElement | null> {
    const s = this.sim, x = s?.eyes[n]; if (!s || !x) return null; const H = Math.round((W * Math.tan((x.sees.tall * Math.PI) / 360)) / Math.tan((x.sees.wide * Math.PI) / 360) / 2) * 2, out = document.createElement("canvas"); out.width = W; out.height = H; const g = out.getContext("2d"); if (!g) return null; if (x.item.type === "cam-heat" && x.heat) { thermal(g, W, H, x, s); return out; }
    const to = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), room = new Darkroom(this.renderer, this.all); room.how = { smooth: 4, shade: 1, rays: false };
    try { const c = this.stood(x, s, W / H); c.clearViewOffset(); this.asEye(x, () => this.room2(room, c, to)); const px = new Uint8Array(W * H * 4); await this.renderer.readRenderTargetPixelsAsync(to, 0, 0, W, H, px); const im = g.createImageData(W, H), row = W * 4; for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * row, (H - y) * row), y * row); g.putImageData(im, 0, 0); return out; } finally { to.dispose(); room.dispose(); }
  }
  private room2(room: Darkroom, cam: THREE.PerspectiveCamera, into: THREE.WebGLRenderTarget) { room.show(this.scene, cam, this.sun, { behind: NOTHING, soft: this.soft, hidden: this.unseen(), wide: Math.min(0.25, this.size * 0.5), bright: BRIGHT[this.lit.sky.id] ?? 1, edge: 0.3, slack: 0.4, into, shaded: true, wet: this.wet(cam) }); }
  /** Rain gets on the front of its camera, though not on the eye of whoever's watching. */
  private wet(cam: THREE.Camera): [number, number] | undefined { const s = this.sim; return s?.place.rain && cam === this.lens ? [Math.min(1, s.place.rain / 25), s.w.t] : undefined; }
  private expose(o: { photo?: THREE.Texture; mix?: number; again?: boolean } = {}) { const s = this.sim, cam = s && this.inside(s); if (cam && cam === this.head) this.asYou(() => this.develop(cam, o)); else if (cam) this.asEye(s!.eyes[this.through], () => this.develop(cam, o)); else this.develop(this.camera, o); }
  private develop(cam: THREE.PerspectiveCamera, o: { photo?: THREE.Texture; mix?: number; again?: boolean }) { const n = this.numbers || !!this.cutaway; this.room.show(this.scene, cam, this.sun, { behind: NOTHING, soft: this.soft, hidden: this.unseen(), cut: this.share === null ? undefined : this.plane, whole: this.share === null ? undefined : [this.ground, ...this.sawn.map((s) => s.mesh)], wide: this.sim ? Math.min(0.25, this.size * 0.5) : this.size * 0.22, bright: n ? FLAT : BRIGHT[this.lit.sky.id] ?? 1, faithful: n, ...(this.sim ? { glow: graphics.now.glow ? 0.55 : 0, edge: 0.3, slack: 0.4, beams: BEAMS[this.lit.sky.id] ?? 0, wet: this.wet(cam) } : {}), ...o });
    if (this.halo?.key && !this.sim && !this.plate) this.halo.draw(this.parts.get(this.halo.key)?.group, cam, this.share === null ? null : this.plane); }

  /** Nothing you look straight through, and no wall that's been hidden, throws shade on what's behind it. */
  private unseen(): THREE.Object3D[] { const l: THREE.Object3D[] = [this.dots]; if (this.trail) l.push(this.trail); if (this.cutaway) l.push(this.cutaway); this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (o.userData.unseen || (o as THREE.LineSegments).isLine || (m && ((m.transparent && m.opacity < 0.6) || m.userData.clear))) l.push(o); }); return l; }

  // ---- the photograph that builds up while nothing moves ----
  private shots?: Photo; private stale = true; private aimed = false; private mix = 0; private faded = false; private numbers = false; private hush = false; private plate = false; private sorter?: Worker; private asked = 0; private waiting = new Map<number, (t: Tree | null) => void>(); private sorting = false; private atlas?: THREE.Texture; /** Rays through each dot before it's good enough to stop. */ private enough = 320;
  /** While a model or a long sum has the graphics chip to itself, the live picture has to do. */
  quiet(on: boolean) { this.hush = on || this.given; }
  private sort(lumps: Lump[]): Promise<Tree | null> { if (!this.sorter) { this.sorter = new Worker(new URL("../look/planter.ts", import.meta.url), { type: "module" }); this.sorter.onmessage = ({ data: d }: MessageEvent<{ id: number; tree?: Tree }>) => { this.waiting.get(d.id)?.(d.tree ?? null); this.waiting.delete(d.id); }; } const id = ++this.asked; return new Promise((go) => { this.waiting.set(id, go); this.sorter!.postMessage({ id, lumps }); }); }
  /** Everything there is to photograph, as it stands. */
  private gather(): { lumps: Lump[]; coats: Coat[]; shows?: THREE.Texture } {
    this.root.updateMatrixWorld(true); const lumps: Lump[] = [], coats: Coat[] = [], put = (o: THREE.Mesh, paint: Paint, more: Partial<Coat> = {}) => {
      const e = o.matrixWorld.elements, k = Math.hypot(e[0], e[1], e[2]) || 1, m = [0, 1, 2].flatMap((r) => [e[r], e[4 + r], e[8 + r], e[12 + r]].map((v) => v * 1000)), t = [e[12] * 1000, e[13] * 1000, e[14] * 1000], from = [0, 1, 2].flatMap((c) => { const v = [e[c * 4] / k, e[c * 4 + 1] / k, e[c * 4 + 2] / k]; return [...v, -(v[0] * t[0] + v[1] * t[1] + v[2] * t[2]) - paint.mid[c]]; });
      const s = o.userData.shape as Shape | undefined, d = s && dress(s), g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; lumps.push({ pos: d?.pos ?? (g.attributes.position.array as Float32Array), nor: d?.nor ?? (g.attributes.normal.array as Float32Array), rim: d?.rim, past: d?.past, m, paint: coats.length, clear: paint.s.kind === KIND.glass }); coats.push({ paint, from, ease: easeOf(paint.s, paint.size), ...more }); };
    for (const p of this.parts.values()) if (p.group.visible) for (const c of p.group.children) { const o = c as THREE.Mesh, paint = o.userData.paint as Paint | undefined; if (o.isMesh && o.visible && paint) put(o, paint, { glow: GLOW * 2 }); }
    if (!this.screens.length) return { lumps, coats }; const W = Math.max(...this.screens.map((s) => s.canvas.width)), H = this.screens.reduce((a, s) => a + s.canvas.height, 0), c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = W; c.height = H; let y = 0;
    for (const s of this.screens) { const { width: w, height: h } = s.canvas; g.drawImage(s.canvas, 0, y); const q = s.mesh.geometry as THREE.PlaneGeometry; put(s.mesh, { color: [0, 0, 0], s: SCREEN, size: [q.parameters.width * 1000, q.parameters.height * 1000, 1], mid: [0, 0, 0], seed: 0 }, { show: [0, 1 - (y + h) / H, w / W, h / H] }); y += h; }
    const shows = new THREE.CanvasTexture(c); shows.minFilter = shows.magFilter = THREE.LinearFilter; shows.generateMipmaps = false; return { lumps, coats, shows };
  }
  private brief(tree: Tree, coats: Coat[], shows?: THREE.Texture) { const a = this.all, n = this.plane.normal, g = a.uGround.value, h = a.uHub.value; return { tree, coats, shows, sky: this.lit.sky, floor: this.ground.position.z * 1000, line: a.uLine.value, reach: a.uReach.value, hub: [h.x, h.y, 0] as Vec, ground: [g.x, g.y, g.z] as Vec, cut: this.share === null ? undefined : ([-n.x, -n.y, -n.z, this.plane.constant * 1000 + 0.01] as [number, number, number, number]) }; }
  /** Nothing has moved, so the time goes into the picture instead. */
  private dwell(real: number) {
    if (this.hush || this.renderer.getContext().isContextLost() || this.sim || this.glide || this.faded || this.faint || this.numbers || this.cutaway || this.styled || this.camera.position.z < this.ground.position.z || !this.style.grid || this.plate || !this.built || !this.parts.size) return; if (!this.shots) { if (!Photo.can(this.renderer)) { this.hush = this.given = true; return; } this.shots = new Photo(this.renderer); if (this.losses) this.shots.most = 0.2; void this.shots.warm(); } const p = this.shots; if (!p.ready) return;
    if (this.stale) { if (this.sorting) return; this.stale = false; this.sorting = true; const { lumps, coats, shows } = this.gather(); void this.sort(lumps).then((tree) => { this.sorting = false; if (!tree || this.stale) { shows?.dispose(); return; } this.atlas?.dispose(); this.atlas = shows; p.load(this.brief(tree, coats, shows)); this.aimed = false; }); return; }
    if (this.sorting || !p.loaded) return; if (!this.aimed) { const z = this.renderer.getDrawingBufferSize(new THREE.Vector2()); p.aim(this.camera, z.x, z.y); this.aimed = true; this.mix = 0; }
    const busy = p.count < this.enough, full = busy && p.step(real * 1000), n = p.count; if (n < 2 || (!full && this.mix >= 1)) return; const before = this.mix; this.mix = Math.min(1, this.mix + real / 0.5); if (before < 1 || n < 12 || n % (n < 64 ? 8 : 24) === 0 || n >= this.enough) this.expose({ photo: before < 1 && !full && n < 2 ? undefined : p.develop(), mix: this.mix, again: true });
  }
  /** Colours some parts by the numbers inside them, such as stress: one for each corner of a block of little cubes. The colours end at `top`. */
  shade(keys: string[], r: Room, v: ArrayLike<number>, top: number) { this.dress(PLAIN); this.untint(); this.numbers = true; const t = (this.inner = cloud(r, v, top)); for (const key of keys) { const p = this.parts.get(key); if (!p) continue; const mesh = p.group.children[0] as THREE.Mesh; p.plain = mesh.material; mesh.material = clouded(t, r, this.all); p.group.children.slice(1).forEach((o) => (o.visible = false)); } }
  private inner?: THREE.Data3DTexture;
  /** Takes the colours off again. */
  untint() { this.peel(); this.wake(); this.numbers = false; for (const p of this.parts.values()) { if (!p.plain) continue; const mesh = p.group.children[0] as THREE.Mesh; (mesh.material as THREE.Material).dispose(); mesh.material = p.plain; p.plain = undefined; p.group.children.forEach((o) => (o.visible = true)); } this.inner?.dispose(); this.inner = undefined; }
  /** Does something with the whole of it, put together and seen from its usual side, whatever's going on in the window, then puts everything back. `paper` stands it on white. */
  private whole<T>(w: number, h: number, paper: boolean, f: () => T): T {
    if (this.over || this.outing) return this.asMade(() => this.whole(w, h, paper, f));
    const { glide, near: close, open, openNow, share, kept, faded, style, out } = this, held = this.sim ? null : this.qs; if (held) this.stand(null); this.dress(PLAIN); this.hide(new Set()); const dark = this.o.dark, look = this.all.uGround.value.clone(), line = this.all.uLine.value; if (share !== null) this.sawOpen(null); if (!this.sim) { this.open = 0; this.spread(0); } if (paper && !this.sim) { this.all.uGround.value.set(...PAPER); this.all.uLine.value = 1e7; } const old = new THREE.Vector2(); this.renderer.getSize(old); const at = this.camera.position.clone(), to = this.controls.target.clone(), { near, far } = this.camera, { minDistance, maxDistance } = this.controls; this.kept = [0, 0, 0, 0]; this.plate = true; this.resize(w, h); this.camera.clearViewOffset(); if (this.points.length && !this.sim) this.aim(this.usual(), 0.92);
    try { return f(); } finally { this.plate = false; this.o.dark = dark; this.all.uGround.value.copy(look); this.all.uLine.value = line; this.kept = kept; this.camera.position.copy(at); this.controls.target.copy(to); Object.assign(this.camera, { near, far }); Object.assign(this.controls, { minDistance, maxDistance }); if (old.x) this.resize(old.x, old.y); this.controls.update(); if (share !== null) this.sawOpen(share); Object.assign(this, { glide, near: close, open, faded }); if (!this.sim) this.spread(openNow); if (held) this.stand(held); this.dress(style); this.hide(out); this.wake(); }
  }
  /** A quick picture of it. */
  picture(w = 1200, h = 850, type = "image/png", paper = type === "image/png"): string { return this.whole(w, h, paper, () => { this.expose(); return this.saved(type, paper, 0.9); }); }
  /** What's on the canvas as a picture. One for paper gets white behind it, or its edges would show the page it's put on. */
  private saved(type: string, paper: boolean, q: number): string { const c = this.renderer.domElement; if (!paper) return c.toDataURL(type, q); const k = document.createElement("canvas"), g = k.getContext("2d"); if (!g) return c.toDataURL(type, q); k.width = c.width; k.height = c.height; g.fillStyle = "#ffffff"; g.fillRect(0, 0, k.width, k.height); g.drawImage(c, 0, 0); return k.toDataURL(type, q); }
  /** The same, taken properly: light followed round the scene until the picture is clean. It takes a few seconds and doesn't hold anything up. */
  async photo(w = 1600, h = 1130, o: { samples?: number; type?: string; paper?: boolean } = {}): Promise<string> {
    const { samples = 220, type = "image/png" } = o, paper = o.paper ?? type === "image/png"; if (this.sim || !this.built || !Photo.can(this.renderer)) return this.picture(w, h, type, paper); const cam = new THREE.PerspectiveCamera(), set = this.whole(w, h, paper, () => { const g = this.gather(); cam.copy(this.camera); cam.updateMatrixWorld(true); return { ...g, brief: this.brief({} as Tree, g.coats, g.shows) }; }), tree = await this.sort(set.lumps); if (!tree) return this.picture(w, h, type, paper);
    const p = new Photo(this.renderer), was = this.hush; this.hush = true; try { await p.warm(); p.load({ ...set.brief, tree, cut: undefined }); p.aim(cam, w, h); const end = performance.now() + 60000; while (p.count < samples && performance.now() < end) { p.step(16); await new Promise<void>((go) => (document.hidden || this.o.still ? setTimeout(go, 0) : requestAnimationFrame(() => go()))); }
      return this.whole(w, h, paper, () => { this.room.print(p.develop(), BRIGHT[this.lit.sky.id] ?? 1); return this.saved(type, paper, 0.92); }); } finally { this.hush = was; p.dispose(); set.shows?.dispose(); }
  }
  private leaveSet() { this.fx?.dispose(); this.fx = undefined; this.land?.dispose(); this.land = undefined; this.sock?.mesh.geometry.dispose(); this.sock = undefined; this.scene.fog = null; this.set.traverse((o) => { const m = o as THREE.Mesh; if (m.material) for (const x of [m.material].flat()) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); } if (o instanceof THREE.InstancedMesh) o.geometry.dispose(); }); this.set.clear(); this.things.clear(); this.walls = []; this.specks = []; this.dots.clear(); this.trail = undefined; }
  private clear() { for (const [mesh, { was, to }] of this.swapped) { mesh.material = was; to.dispose(); } this.swapped.clear(); this.drop(); this.whirl?.dispose(); this.whirl = undefined; this.blow(null); this.untint(); this.leaveSet(); this.slice(null); this.sawOpen(null); this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of [m.material].flat()) x.dispose(); }); this.root.clear(); this.links = []; for (const s of this.screens) s.texture.dispose(); this.screens = []; }
  dispose() { this.unhear?.(); cancelAnimationFrame(this.frame); cancelAnimationFrame(this.due); this.host.removeEventListener("pointerdown", this.press, true); removeEventListener("pointermove", this.drag); removeEventListener("pointerup", this.letGo); removeEventListener("pointercancel", this.letGo); this.watch?.disconnect(); this.clear(); this.controls.dispose(); this.sorter?.terminate(); this.shots?.dispose(); this.atlas?.dispose(); this.room.dispose(); this.small?.room.dispose(); this.small?.to.dispose(); for (const l of this.lits.values()) { l.room.dispose(); l.view.dispose(); } (this.ground.material as THREE.Material).dispose(); this.ground.geometry.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
/** The mat for a dark screen, and for printing on paper. */ const DARK: Vec = [0.027, 0.0275, 0.0298], PAPER: Vec = [0.8, 0.795, 0.78];
/** How far the shutter opens under each sky, and when colours stand for numbers. */ const BRIGHT: Record<string, number> = { grey: 1.02, studio: 0.72, opened: 0.72, day: 0.86, indoors: 0.95, dusk: 1.05, night: 2.6 }, /** How bright the sunbeams are under each. */ BEAMS: Record<string, number> = { day: 0.9, dusk: 1.6, night: 0.03 }, FLAT = 0.42, GLOW = 1.5;
/** What shows when something with a grain is sawn through is more of the grain. Everything else shows its inside. */ const GRAINED = new Set<number>([KIND.wood, KIND.ply, KIND.speck, KIND.ridge, KIND.foam, KIND.carbon, KIND.stone, KIND.food, KIND.wax]), CUT: Surface = { kind: KIND.plain, rough: 0.82 }, SCREEN: Surface = { kind: 20, rough: 0.1, coat: 1 };
const heaven = (all: ReturnType<typeof shared>) => { const s = new THREE.Scene(), d = dome(all); (d.material as THREE.ShaderMaterial).uniforms.uBake.value = 1; s.add(d); return s; };
const NOTHING = new THREE.Color(0, 0, 0), UP = new THREE.Vector3(0, 0, 1), RIM = new THREE.LineBasicMaterial({ color: "#0b0c0a", transparent: true, opacity: 0.7 });
/** A spot on a part, from its own millimetres to the machine's as it stands at rest. */
const restSpot = (b: Built, key: string, on: Vec): Vec => { const m = homeOf(b, b.m.items.findIndex((i) => i.key === key)), v = new THREE.Vector3(...on).applyMatrix4(m); return [v.x, v.y, v.z]; };
/** Blue is easy, red is the limit. */
export function heat(c: THREE.Color, v: number) { const t = Math.min(1, Math.max(0, v)); c.setHSL(0.62 * (1 - t), 0.86, 0.5, THREE.SRGBColorSpace); return c; }
