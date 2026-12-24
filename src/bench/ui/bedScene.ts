// Everything laid out where it's made: printed parts on printer beds, cut parts on their boards and what's bought on a mat. Millimetres, z up.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Shape } from "../geometry";
import { Lightbox } from "../lightbox";
import type { Bed } from "../machine/papers/beds";
import type { Built } from "../machine/model";
import { euler } from "../sim/engine";

/** One thing to show: a bed, a board or the mat for what's bought, with its label. */
export type Tray = { kind: Bed["kind"] | "buy"; name: string; of: string; w: number; d: number; group: THREE.Group };

/** What's bought, set out in rows by size: each kind of thing together. */
export function bought(room: Lightbox, b: Built): Tray | null {
  const things = b.m.items.flatMap((item, i) => {
    if (item.how !== "buy" || item.own) return []; const g = new THREE.Group(), turn = new THREE.Matrix4(); const m = euler(item.turn); turn.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
    b.shapes[i].forEach((s, k) => g.add(room.piece(s, item.bits[k].c, item.bits[k].shine ?? "plain"))); g.applyMatrix4(turn); const box = new THREE.Box3().setFromObject(g); if (box.isEmpty()) return []; return [{ g, box, size: box.getSize(new THREE.Vector3()), type: item.type }];
  });
  if (!things.length) return null; const gap = 8, wide = Math.max(220, Math.sqrt(things.reduce((a, t) => a + (t.size.x + gap) * (t.size.y + gap), 0)) * 1.3, ...things.map((t) => t.size.x + gap * 2));
  things.sort((p, q) => q.size.y - p.size.y || p.type.localeCompare(q.type)); const group = new THREE.Group(); let x = gap, y = gap, row = 0;
  for (const t of things) { if (x + t.size.x + gap > wide) { x = gap; y += row + gap; row = 0; } t.g.position.set(x - t.box.min.x, y - t.box.min.y, -t.box.min.z); group.add(t.g); x += t.size.x + gap; row = Math.max(row, t.size.y); }
  return { kind: "buy", name: "To buy", of: `${things.length} ${things.length === 1 ? "thing" : "things"}`, w: wide, d: y + row + gap, group };
}
/** A bed or a board with its parts on it. */
export function laid(room: Lightbox, bed: Bed): Tray {
  const group = new THREE.Group();
  for (const p of bed.prints) group.add(room.piece(p.shape as Shape, p.color, "print"));
  for (const c of bed.cuts) { const shape = new THREE.Shape(c.loops[0].map(([x, y]) => new THREE.Vector2(x, y))); shape.holes.push(...c.loops.slice(1).map((l) => new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x, y))))); group.add(room.piece(new THREE.ExtrudeGeometry(shape, { depth: bed.t || 1, bevelEnabled: false }), c.color)); }
  return { kind: bed.kind, name: bed.name, of: bed.of, w: bed.w, d: bed.d, group };
}

export class BedView {
  private room: Lightbox; private camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200); private controls: OrbitControls; private watch: ResizeObserver; private frame = 0; private yard = new THREE.Group(); private trays: (Tray & { x: number; y: number })[] = []; private last = performance.now(); private until = 0; private kept = 0;
  constructor(private host: HTMLElement, /** Called with where each label goes on the page, in the trays' order. */ private labels: (at: [number, number][]) => void) {
    this.room = new Lightbox(host, true, () => this.wake()); this.camera.up.set(0, 0, 1); this.yard.scale.setScalar(0.001); /* The mats stand just proud of the floor, or the two would fight over which is in front. */ this.yard.position.z = 0.004; this.room.scene.add(this.yard);
    this.controls = new OrbitControls(this.camera, this.room.renderer.domElement); Object.assign(this.controls, { enableDamping: true, maxPolarAngle: Math.PI / 2 - 0.05 });
    this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(host); this.resize(); const tick = () => { this.frame = requestAnimationFrame(tick); const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (!this.host.clientWidth || !this.trays.length) return; if (this.controls.update()) { this.room.changed(); this.wake(); } if (now < this.until) { this.room.show(this.camera); this.mark(); } else this.room.dwell(this.yard, this.camera, dt); }; tick();
  }
  private wake(ms = 400) { this.until = Math.max(this.until, performance.now() + ms); }
  get gear(): Lightbox { return this.room; }
  private resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.room.fit(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.fit(); }
  /** Pixels the panel covers on the right. */
  keep(right: number) { this.kept = right; this.fit(); }
  /** Sets them out in rows, much as wide as they're deep. */
  show(trays: Tray[]) {
    this.room.drop(this.yard); this.yard.clear(); const gap = 40, wide = Math.max(...trays.map((t) => t.w), Math.sqrt(trays.reduce((a, t) => a + (t.w + gap) * (t.d + gap), 0)) * 1.25); let x = 0, y = 0, row = 0;
    this.trays = trays.map((t) => { if (x && x + t.w > wide) { x = 0; y -= row + gap; row = 0; } const at = { ...t, x, y: y - t.d }; x += t.w + gap; row = Math.max(row, t.d); const plate = this.room.piece(new THREE.BoxGeometry(t.w, t.d, 3), t.kind === "print" ? "#4a4d52" : t.kind === "cut" ? "#8d8f88" : "#5c5f63"); plate.position.set(at.x + t.w / 2, at.y + t.d / 2, -1.5); t.group.position.set(at.x, at.y, 0); this.yard.add(plate, t.group); return at; });
    this.room.shade(this.yard); this.fit();
  }
  /** All of it in the window, seen from in front and above. */
  fit() {
    if (!this.trays.length || !this.host.clientWidth) return; this.yard.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(this.yard), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), r = size.length() / 2, w = this.host.clientWidth, h = this.host.clientHeight;
    if (this.kept) this.camera.setViewOffset(w, h, this.kept / 2, 0, w, h); else this.camera.clearViewOffset(); const d = new THREE.Vector3(0.15, -0.75, 0.66).normalize(), t = Math.tan((this.camera.fov * Math.PI) / 360), side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), d).normalize(), up = new THREE.Vector3().crossVectors(d, side), tx = t * this.camera.aspect * Math.max(0.3, (w - this.kept) / w), ty = t * 0.8; let far = 0.05;
    for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); far = Math.max(far, Math.abs(v.dot(side)) / tx + v.dot(d), Math.abs(v.dot(up)) / ty + v.dot(d)); }
    this.controls.target.copy(c); this.camera.position.copy(c).addScaledVector(d, far * 1.05); this.camera.near = far / 40; this.camera.updateProjectionMatrix(); this.controls.minDistance = far * 0.15; this.controls.maxDistance = far * 3; this.controls.update(); this.room.stand(r, c.x, c.y); this.room.changed(); this.wake(800);
  }
  private mark() { const w = this.host.clientWidth, h = this.host.clientHeight; this.labels(this.trays.map((t) => { const p = new THREE.Vector3((t.x + t.w / 2) / 1000, t.y / 1000, this.yard.position.z).project(this.camera); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h]; })); }
  dispose() { cancelAnimationFrame(this.frame); this.watch.disconnect(); this.controls.dispose(); this.room.drop(this.yard); this.room.dispose(); }
}
