// A small photo studio for what isn't a machine: a gadget, or a chip on its board. The same lamps, floor and plastics as the machines' own view. Metres, with z up. Pieces are drawn in millimetres.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Shape } from "./geometry";
import { Darkroom } from "./look/develop";
import { dress } from "./look/dress";
import { SKIES } from "./look/light";
import { floored, geometryOf, lighten, painted, paintOf, shared, underLight, type Lit } from "./look/skin";
import { surfaceOf } from "./look/surface";
import type { Shine } from "./machine/model";

/** The floor on a dark page and on paper, and how far the shutter opens. The machines' view uses the same numbers. */
const DARK: [number, number, number] = [0.027, 0.0275, 0.0298], PAPER: [number, number, number] = [0.8, 0.795, 0.78], BRIGHT = 0.72, NOTHING = new THREE.Color(0, 0, 0);
/** What a piece looks like it's made of: a shine, a plastic print, or something that can light up. */
export type Stuff = Shine | "print" | "lamp";
export type Piece = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
/** Three's own shapes have a corner for every face. Sharing them is what tells the paint where the edges are. */
const welded = (g: THREE.BufferGeometry): Shape => { g.deleteAttribute("normal"); g.deleteAttribute("uv"); const m = mergeVertices(g, 1e-3); g.dispose(); return { positions: m.attributes.position.array as Float32Array, triangles: Uint32Array.from(m.index!.array) }; };

export class Lightbox {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); /** What everything painted shares: the light, and the floor. */ private all = shared(); private room?: Darkroom; private lit!: Lit; private sun = new THREE.DirectionalLight(); private ground: THREE.Mesh; private soft = 1; private wide = 0.01; private gap = 10; private count = 0;
  /** `again` is called when it all has to be drawn afresh. */
  constructor(host: HTMLElement, private dark: boolean, private again: () => void) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.toneMapping = THREE.NoToneMapping; host.append(r.domElement);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.ground = floored(this.all); this.scene.add(this.sun, this.sun.target, this.ground); this.under(); r.domElement.addEventListener("webglcontextrestored", () => { this.under(); again(); });
  }
  /** The lamps and what they reflect in. Made again if the system takes the graphics chip away and gives it back. */
  private under() { this.room?.dispose(); this.room = new Darkroom(this.renderer, this.all); const l = (this.lit = lighten(this.renderer, SKIES.studio)), [r, g, b] = l.key.c, k = Math.max(r, g, b); this.scene.environment = l.room; this.all.uSh.value = l.sh; this.sun.color.setRGB(r / k, g / k, b / k); this.sun.intensity = k; this.sun.shadow.map = null; }
  private mat() { this.all.uGround.value.set(...(this.dark ? DARK : PAPER)); this.all.uLine.value = this.dark ? this.gap : 1e7; }
  /** Rules the floor and aims the big lamp round a spot on it. `r` is how far everything reaches from there, and `own` how far when it's put together, metres. */
  stand(r: number, x: number, y: number, own = r) {
    const far = r * 8, s = this.sun, k = Math.max(r * 2.2, 0.05), { d, wide } = this.lit.key; this.gap = ([0.01, 0.05, 0.1].find((g) => own / g < 9) ?? 0.5) * 1000; this.wide = own * 0.22; this.mat(); this.all.uReach.value = far * 1000; this.all.uHub.value.set(x * 1000, y * 1000, 0); this.ground.scale.setScalar(far); this.ground.position.set(x, y, 0);
    s.position.set(x + d[0] * k * 2.6, y + d[1] * k * 2.6, d[2] * k * 2.6); s.target.position.set(x, y, 0); Object.assign(s.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 0, far: k * 5 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.normalBias = k * 0.0022; s.shadow.bias = -0.0002; this.soft = wide * 2.5;
  }
  /** A big sharp screen has more dots than anybody can see, and each one costs. */
  fit(w: number, h: number) { this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(4.4e6 / (w * h))))); this.renderer.setSize(w, h); }
  /** Draws it. Things that are faded back throw no shade. */
  show(cam: THREE.PerspectiveCamera, faded: THREE.Object3D[] = []) { this.room!.show(this.scene, cam, this.sun, { behind: NOTHING, soft: this.soft, hidden: faded, wide: this.wide, bright: BRIGHT }); }
  /** A still at a fixed size. A PNG is for paper, so it stands on white. Whoever asks puts the size back. */
  still(w: number, h: number, type: string, cam: THREE.PerspectiveCamera): string {
    const r = this.renderer, paper = type === "image/png", was = this.dark; try {
      this.dark = was && !paper; this.mat(); r.setPixelRatio(1); r.setSize(w, h, false); this.show(cam); if (!paper) return r.domElement.toDataURL(type, 0.9); const k = document.createElement("canvas"), g = k.getContext("2d")!; k.width = w; k.height = h; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(r.domElement, 0, 0); return k.toDataURL(type);
    } finally { this.dark = was; this.mat(); }
  }
  /** One piece, looking like what it's made of. Millimetres. */
  piece(s: Shape | THREE.BufferGeometry, color: string, as: Stuff = "plain"): Piece { const d = dress(s instanceof THREE.BufferGeometry ? welded(s) : s), look = as === "print" ? surfaceOf("pla", undefined, true, color) : surfaceOf(undefined, as === "lamp" ? undefined : as, false, color, as === "lamp"); return new THREE.Mesh(geometryOf(d), painted(paintOf(color, look, d, `${this.count++}`), this.all, true)); }
  /** An ordinary finish under the same lamps, for a label or a row of pins. */
  plain(o: THREE.MeshStandardMaterialParameters) { return underLight(new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), this.all); }
  /** A screen that's switched on. */
  lighted(map: THREE.Texture) { return underLight(new THREE.MeshPhysicalMaterial({ color: "#060607", emissive: "#fff", emissiveMap: map, emissiveIntensity: 1.5, roughness: 0.12 }), this.all); }
  /** Everything casts a shadow and takes one, unless it's flat. */
  shade(o: THREE.Object3D) { o.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = !m.userData.flat; }); return o; }
  /** Gives back what a set of pieces took from the graphics chip. `keep` is a picture somebody still needs. */
  drop(o: THREE.Object3D, keep?: THREE.Texture) { o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; m.geometry.dispose(); for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { for (const t of [x.map, x.emissiveMap]) if (t && t !== keep) t.dispose(); x.dispose(); } if (m instanceof THREE.InstancedMesh) m.dispose(); }); this.count = 0; }
  dispose() { this.room?.dispose(); this.lit.room.dispose(); this.lit.view.dispose(); (this.ground.material as THREE.Material).dispose(); this.ground.geometry.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
