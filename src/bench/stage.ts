// The 3D view: real printed geometry plus stand-ins for the bought parts, driven by the simulator.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PART, SIGNAL, type PartId } from "./catalogue";
import type { Outputs, Readings } from "./engine";
import { AA, AXLE, PICO, TILT, WHEEL, type Build, type Shape } from "./geometry";
import type { Spec } from "./spec";

const mat = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const LIGHT: Record<string, string> = { red: "#ff2a12", green: "#3dff6a", blue: "#3d7bff", amber: "#ffa51f" };

function solid(shape: Shape, color: string) {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(shape.positions, 3));
  indexed.setIndex(new THREE.BufferAttribute(shape.triangles, 1));
  const flat = indexed.toNonIndexed(); // crisp edges, like a real print
  indexed.dispose();
  flat.computeVertexNormals();
  return new THREE.Mesh(flat, mat(color, 0.72));
}

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  private controls: OrbitControls;
  private root = new THREE.Group();
  private lid = new THREE.Group();
  private sun = new THREE.DirectionalLight("#fff", 2.6);
  private frame = 0;
  private last = performance.now();
  private watch: ResizeObserver;
  private lidHome = 0; private centre = new THREE.Vector3(); private goal: { eye: THREE.Vector3; at: THREE.Vector3 } | null = null;
  private explode = 0; private explodeNow = 0;
  private outputs: Outputs = {}; private readings: Readings = {};
  private spec?: Spec; private size = 0;
  private servo?: THREE.Object3D; private knob?: THREE.Object3D; private cap?: THREE.Object3D;
  private leds: THREE.MeshStandardMaterial[] = []; private lamp?: THREE.MeshStandardMaterial; private glow = new THREE.PointLight("#fff", 0, 400, 1.2);
  private wheels: THREE.Object3D[] = [];
  private screen?: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; shown: string };

  constructor(private host: HTMLElement, o: { dark?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    host.append(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight("#fffdf0", "#8a8470", 2.1));
    const sun = this.sun;
    sun.position.set(-160, 320, 260); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, far: 900 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.6;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: o.dark ? 0.42 : 0.22 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(sun, floor, this.root);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, enablePan: false, maxPolarAngle: Math.PI / 2 - 0.03 });
    this.controls.addEventListener("start", () => (this.goal = null)); // their hand wins
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(host);
    this.resize();
    const tick = () => { this.frame = requestAnimationFrame(tick); if (this.host.clientWidth) this.animate(); };
    tick();
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return; // hidden
    this.renderer.setSize(w, h); this.until = performance.now() + 300;
    this.camera.aspect = w / h; this.offset();
    if (this.size) this.aim(this.controls.object.position.clone().sub(this.controls.target).normalize());
  }
  private kept: [number, number, number, number] = [0, 0, 0, 0];
  /** Pixels that panels cover at the left, right, top and bottom, so the build sits in the middle of what's left. */
  keep(l: number, r: number, t: number, b: number) { this.kept = [l, r, t, b]; this.offset(); }
  private offset() { this.until = performance.now() + 300; const [l, r, t, b] = this.kept, w = this.host.clientWidth, h = this.host.clientHeight; if (l || r || t || b) this.camera.setViewOffset(w, h, (r - l) / 2, (b - t) / 2, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); }
  private aim(dir: THREE.Vector3) {
    // Opened up, the lid floats 70 mm forward, so look at the middle of the pair and stand further back.
    this.goal = null;
    this.controls.target.copy(this.centre).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion), this.explode * 35);
    const fit = (this.size + this.explode * 32) / Math.tan((this.camera.fov * Math.PI) / 360) / Math.min(1, this.camera.aspect) / Math.max(0.4, Math.min((this.host.clientHeight - this.kept[2] - this.kept[3]) / Math.max(1, this.host.clientHeight), (this.host.clientWidth - this.kept[0] - this.kept[1]) / Math.max(1, this.host.clientWidth)));
    this.camera.position.copy(this.controls.target).addScaledVector(dir, fit * 1.15);
    this.controls.minDistance = fit * 0.35; this.controls.maxDistance = fit * 3;
  }

  setExplode(v: number) {
    if (v === this.explode) return;
    this.explode = v;
    if (!this.size) return;
    const from = { eye: this.camera.position.clone(), at: this.controls.target.clone() };
    this.aim(v ? new THREE.Vector3(...(this.spec?.form === "rover" ? [1, 0.35, -0.45] : [1, 0.4, 0.75])).normalize() : this.home());
    this.goal = { eye: this.camera.position.clone(), at: this.controls.target.clone() };
    this.camera.position.copy(from.eye); this.controls.target.copy(from.at);
  }
  private home() { return new THREE.Vector3(...(this.spec?.form === "rover" ? [0.75, 0.62, -0.8] : [0.5, 0.32, 1])).normalize(); }
  setState(readings: Readings, outputs: Outputs) { this.readings = readings; this.outputs = outputs; }

  show(build: Build, spec: Spec) {
    this.until = performance.now() + 400;
    const reform = !this.spec || this.spec.form !== spec.form || this.spec.name !== spec.name;
    this.spec = spec;
    this.clear();
    const L = build.layout, { root, lid } = this;
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0);
    const piece = (n: string) => build.pieces.find((p) => p.name === n);
    const body = solid(piece("body")!.shape, spec.look.color), panel = solid(piece("panel")!.shape, spec.look.color);
    root.add(body, lid);
    lid.add(panel);
    lid.position.set(0, -L.tan * L.d, L.d); this.lidHome = L.d;
    // The engraving reads as a two-colour print in the accent colour.
    if (L.label) lid.add(place(new THREE.Mesh(new THREE.PlaneGeometry(L.label.w, L.label.h + 1), mat(spec.look.accent, 0.8)), 0, L.label.y, L.panel - 0.66));

    const pico = new THREE.Group();
    pico.add(box(PICO.w, PICO.h, 1, "#1f7a4d"), place(box(7.5, 6, 2.6, "#c9c9c9", 0.8), PICO.w / 2 - 2.5, 0, 1.8), place(box(7, 7, 1, "#161616"), 0, 0, 1));
    root.add(place(pico, L.pico.x, L.pico.y, L.wall + PICO.lift + 0.5));
    if (L.battery) {
      const pack = new THREE.Group();
      pack.add(box(AA.w, AA.h, 3, "#1b1b1b"));
      for (const i of [-1, 0, 1]) pack.add(place(turn(cylinder(7, 50, "#d8a441", 0.5), 0, 0, Math.PI / 2), 0, i * 15, 8));
      root.add(place(pack, L.battery.x, L.battery.y, L.wall + 1.6));
    }
    for (const e of L.extras) { const s = PART[e.id].inside!; root.add(place(box(s.w, s.h, 1.6, "#2a4fa8"), e.x, e.y, L.wall + 1)); }
    for (const s of L.spots) {
      const proxy = this.proxy(s.id, spec);
      if (s.wall === "panel") lid.add(place(proxy, s.x, s.y, 0));
      else { proxy.rotation.x = -Math.PI / 2; root.add(place(proxy, s.x, L.h / 2 - L.wall, L.wall + s.y)); }
    }
    if (L.cableY != null) {
      const ids = spec.parts.filter((id) => PART[id].cable);
      ids.forEach((id, i) => {
        const x = -L.w / 2 - 34 - i * 30, y = -L.h / 2 + 24;
        const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-L.w / 2 + 4, L.cableY!, L.wall + 18), new THREE.Vector3(-L.w / 2 - 14, L.cableY! + 2, L.wall + 18), new THREE.Vector3(x, y + 60, 20), new THREE.Vector3(x, y + 24, 18)]);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, 1.5, 8), mat("#23221f")));
        root.add(place(id === "soil" ? box(20, 56, 1.6, "#22201c") : cylinder(12, 32, "#f4f2ea"), x, y, 18));
      });
    }
    if (L.axleY != null) {
      for (const side of [-1, 1]) {
        root.add(place(box(24, 12, 10, "#b9b9b9", 0.6), side * (L.inner.w / 2 - 12.5), L.axleY, L.wall + AXLE));
        const w = new THREE.Group();
        w.add(turn(cylinder(WHEEL.d / 2, WHEEL.w, "#1d1d1b", 0.95), 0, 0, Math.PI / 2), turn(cylinder(WHEEL.d / 2 - 7, WHEEL.w + 0.6, spec.look.accent, 0.6), 0, 0, Math.PI / 2));
        for (const a of [0, 1, 2]) { const spoke = box(WHEEL.w + 1.2, 25, 3, "#1d1d1b"); spoke.rotation.x = (a * Math.PI) / 3; w.add(spoke); }
        this.wheels.push(w);
        root.add(place(w, side * (L.w / 2 + WHEEL.w / 2 + 1.5), L.axleY, L.wall + AXLE));
      }
      const skid = solid(piece("skid")!.shape, spec.look.accent);
      skid.rotation.x = Math.PI;
      root.add(place(skid, 0, -L.h / 2 + 14, 0));
    }
    this.glow = new THREE.PointLight("#fff", 0, 400, 1.2);
    lid.add(place(this.glow, 0, 0, 40));

    if (spec.form === "desk") root.rotation.x = (-TILT * Math.PI) / 180;
    if (spec.form === "rover") root.rotation.x = -Math.PI / 2;
    root.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; } });
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    root.position.y = -bounds.min.y;
    this.sun.position.z = spec.form === "rover" ? -260 : 260; // light the side people look at
    this.size = bounds.getSize(new THREE.Vector3()).length() / 2;
    this.centre.set((bounds.min.x + bounds.max.x) / 2, (bounds.max.y - bounds.min.y) / 2, (bounds.min.z + bounds.max.z) / 2);
    this.aim(reform || !this.camera.position.lengthSq() ? this.home() : this.camera.position.clone().sub(this.controls.target).normalize());
  }

  /** A stand-in for a bought part, with z = 0 at the back of the panel. */
  private proxy(id: PartId, spec: Spec): THREE.Object3D {
    const g = new THREE.Group();
    if (id === "distance") for (const x of [-13, 13]) g.add(place(turn(cylinder(8, 13, "#cfcfcf", 0.35, 0.7), Math.PI / 2, 0, 0), x, 0, 1), place(turn(cylinder(6.6, 0.6, "#2a2a28"), Math.PI / 2, 0, 0), x, 0, 7.6));
    if (id === "climate") g.add(place(box(14, 13, 2, "#3a2a6b"), 0, 0, -2));
    if (id === "light") g.add(place(turn(cylinder(2.5, 3, "#d9542b"), Math.PI / 2, 0, 0), 0, 0, 1.5));
    if (id === "motion") g.add(place(new THREE.Mesh(new THREE.SphereGeometry(5.2, 24, 16), mat("#f6f4ea", 0.4)), 0, 0, 2.4));
    if (id === "button") { this.cap = turn(cylinder(5.2, 6, spec.look.accent, 0.4), Math.PI / 2, 0, 0); g.add(place(turn(cylinder(7.5, 2, "#1d1d1b"), Math.PI / 2, 0, 0), 0, 0, 3.4), place(this.cap, 0, 0, 5)); }
    if (id === "knob") { this.knob = new THREE.Group(); this.knob.add(turn(cylinder(8, 12, "#1d1d1b", 0.5), Math.PI / 2, 0, 0), place(box(1.6, 7, 0.6, spec.look.accent), 0, 4, 6.1)); g.add(place(this.knob, 0, 0, 9)); }
    if (id === "screen") {
      const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 128;
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      this.screen = { canvas, texture, shown: "" };
      g.add(place(new THREE.Mesh(new THREE.PlaneGeometry(25, 14.4), new THREE.MeshBasicMaterial({ map: texture })), 0, 1.5, 0.4), place(box(27, 27, 1.4, "#173a7a"), 0, 0, -1));
    }
    if (id === "lamp") { this.lamp = mat("#ff6a4a", 0.3); const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 20, 14), this.lamp); g.add(place(dome, 0, 0, 4), place(turn(cylinder(2.5, 5, "#ff6a4a", 0.3), Math.PI / 2, 0, 0), 0, 0, 1.5)); }
    if (id === "lights") for (let i = 0; i < 8; i++) { const m = mat("#f4f4ee", 0.35); this.leds.push(m); g.add(place(new THREE.Mesh(new THREE.BoxGeometry(5, 5, 1.6), m), -22.4 + i * 6.4, 0, 1)); }
    if (id === "buzzer") g.add(place(turn(cylinder(6, 8, "#1d1d1b"), Math.PI / 2, 0, 0), 0, 0, -4.2));
    if (id === "servo") {
      this.servo = new THREE.Group();
      this.servo.add(place(box(5, 34, 1.8, "#fbfaf3"), 0, 14, 0), place(new THREE.Mesh(new THREE.BoxGeometry(17, 11, 1), mat(spec.look.accent)), 8, 27, 0));
      g.add(place(box(22.6, 12.2, 26, "#2f62d9"), 0, 0, -6), place(turn(cylinder(5.8, 5, "#2f62d9"), Math.PI / 2, 0, 0), 5.5, 0, 9), place(this.servo, 5.5, 0, 13));
    }
    return g;
  }

  private animate() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { outputs: o, spec } = this, ease = 1 - Math.exp(-dt * 9);
    this.explodeNow += (this.explode - this.explodeNow) * ease;
    if (this.goal) { this.camera.position.lerp(this.goal.eye, ease * 0.6); this.controls.target.lerp(this.goal.at, ease * 0.6); if (this.camera.position.distanceTo(this.goal.eye) < 0.5) this.goal = null; }
    this.lid.position.z = this.lidHome + this.explodeNow * 70;
    if (this.servo) this.servo.rotation.z += (((90 - (o.servo?.value ?? 0)) * Math.PI) / 180 - this.servo.rotation.z) * ease;
    if (this.knob) this.knob.rotation.z = ((135 - (this.readings["knob.level"] ?? 0) * 2.7) * Math.PI) / 180;
    if (this.cap) this.cap.position.z = this.readings["button.pressed"] ? 3.4 : 5;
    const drive = o.wheels;
    if (drive) this.wheels.forEach((w, i) => { w.rotation.x -= dt * 0.1 * drive.value * (drive.verb === "back" || (drive.verb === "turn" && i === 1) ? -1 : 1); });
    if (this.lamp) { this.lamp.emissive.set("#ff3a14"); this.lamp.emissiveIntensity = ((o.lamp?.value ?? 0) / 100) * 2.4; }
    const color = LIGHT[o.lights?.verb ?? "red"], bright = (o.lights?.value ?? 0) / 100;
    for (const m of this.leds) { m.color.set(bright ? color : "#f4f4ee"); m.emissive.set(color); m.emissiveIntensity = bright * 0.9; }
    this.glow.color.set(this.leds.length ? color : "#ff5a2a");
    this.glow.intensity = this.leds.length ? bright * 1500 : (o.lamp?.value ?? 0) * 4;
    if (this.screen && spec) this.paint(this.screen, spec);
    // Drawn again only when something has moved or lit up. Otherwise the last picture stands, and it costs the Mac nothing.
    const state = [this.explodeNow.toFixed(3), this.servo?.rotation.z.toFixed(3), this.knob?.rotation.z, this.cap?.position.z, drive?.value ? now : 0, this.lamp?.emissiveIntensity, color, bright, this.screen?.shown, this.readings["knob.level"], this.root.children.length].join();
    if (this.controls.update() || this.goal || state !== this.drawn) this.until = now + 300; this.drawn = state; if (now < this.until) this.renderer.render(this.scene, this.camera);
  }
  private drawn = ""; private until = 0;

  private paint(s: NonNullable<Stage["screen"]>, spec: Spec) {
    const sig = spec.screen ? SIGNAL[spec.screen] : undefined, v = sig ? this.readings[sig.id] : null, alert = !!this.outputs.screen;
    const title = sig?.label ?? spec.look.label, value = !sig ? (alert ? "!!" : "OK") : v == null ? "--" : sig.toggle ? (v ? "YES" : "NO") : Math.round(v) + sig.unit.replace("°", "");
    const key = [title, value, alert].join("|");
    if (key === s.shown) return;
    s.shown = key;
    const c = s.canvas.getContext("2d")!;
    c.fillStyle = alert ? "#d9f4ff" : "#05070a"; c.fillRect(0, 0, 256, 128);
    c.fillStyle = alert ? "#05070a" : "#d9f4ff"; c.textAlign = "center";
    c.font = "700 21px type, monospace"; c.fillText(title.slice(0, 16), 128, 28);
    c.font = "700 58px type, monospace"; c.fillText(value.slice(0, 5), 128, 96);
    s.texture.needsUpdate = true;
  }

  /** A still at a fixed size, whatever the view is doing right now. */
  picture(w = 1200, h = 800, type = "image/png"): string {
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; const kept = this.kept; this.kept = [0, 0, 0, 0]; this.camera.clearViewOffset(); this.camera.updateProjectionMatrix();
    if (this.size) this.aim(this.home());
    this.controls.update(); this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL(type, 0.85);
    this.kept = kept; this.renderer.setPixelRatio(ratio); this.resize(); return url;
  }

  private clear() {
    for (const g of [this.root, this.lid]) g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose();
    });
    this.lid.clear(); this.root.clear();
    this.leds = []; this.wheels = [];
    this.servo = this.knob = this.cap = this.lamp = this.screen = undefined;
  }
  dispose() { cancelAnimationFrame(this.frame); this.watch.disconnect(); this.clear(); this.controls.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
function place<T extends THREE.Object3D>(o: T, x: number, y: number, z: number) { o.position.set(x, y, z); return o; }
function turn<T extends THREE.Object3D>(o: T, x: number, y: number, z: number) { o.rotation.set(x, y, z); return o; }
const box = (w: number, h: number, d: number, color: string, metal = 0) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, 0.55, metal));
const cylinder = (r: number, h: number, color: string, rough = 0.6, metal = 0) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), mat(color, rough, metal));
