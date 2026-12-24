// A small photo studio for what isn't a machine: a gadget, or a chip on its board. The same lamps, floor and plastics as the machines' own view. Metres, with z up. Pieces are drawn in millimetres.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Shape } from "./geometry";
import { Darkroom } from "./look/develop";
import { dress, type Dressed } from "./look/dress";
import { SKIES } from "./look/light";
import { Photo, type Coat } from "./look/photo";
import { easeOf, floored, geometryOf, lighten, painted, paintOf, shared, underLight, type Lit } from "./look/skin";
import { KIND, surfaceOf, type Paint, type Surface } from "./look/surface";
import type { Lump, Tree } from "./look/tree";
import type { Shine } from "./machine/model";

/** The floor on a dark page and on paper, and how far the shutter opens. The machines' view uses the same numbers. */
const DARK: [number, number, number] = [0.027, 0.0275, 0.0298], PAPER: [number, number, number] = [0.8, 0.795, 0.78], BRIGHT = 0.72, NOTHING = new THREE.Color(0, 0, 0);
/** A switched-on lamp and a lit screen, as the photograph knows them, and how many rays through each dot are enough. */
const LIT: Surface = { kind: KIND.glow, rough: 0.4 }, SCREEN: Surface = { kind: 20, rough: 0.1, coat: 1 }, ENOUGH = 320;
/** What a piece looks like it's made of: a shine, a plastic print, or something that can light up. */
export type Stuff = Shine | "print" | "lamp";
export type Piece = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
/** Three's own shapes have a corner for every face. Sharing them is what tells the paint where the edges are. */
const welded = (g: THREE.BufferGeometry): Shape => { g.deleteAttribute("normal"); g.deleteAttribute("uv"); const m = mergeVertices(g, 1e-3); g.dispose(); return { positions: m.attributes.position.array as Float32Array, triangles: Uint32Array.from(m.index!.array) }; };

export class Lightbox {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); /** What everything painted shares: the light, and the floor. */ private all = shared(); private room?: Darkroom; private lit!: Lit; private sun = new THREE.DirectionalLight(); private ground: THREE.Mesh; private soft = 1; private wide = 0.01; private gap = 10; private count = 0; /** What old pieces still hold. */ private bin: (() => void)[] = [];
  /** `again` is called when it all has to be drawn afresh. */
  constructor(host: HTMLElement, private dark: boolean, private again: () => void) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.toneMapping = THREE.NoToneMapping; host.append(r.domElement);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.ground = floored(this.all); this.scene.add(this.sun, this.sun.target, this.ground); this.under(); r.domElement.addEventListener("webglcontextrestored", () => { this.never = true; this.under(); again(); });
  }
  /** The lamps and what they reflect in. Made again if the system takes the graphics chip away and gives it back. */
  private under() { this.room?.dispose(); this.shots = this.glass = undefined; this.sorting = false; this.changed(); this.room = new Darkroom(this.renderer, this.all); const l = (this.lit = lighten(this.renderer, SKIES.studio)), [r, g, b] = l.key.c, k = Math.max(r, g, b); this.scene.environment = l.room; this.all.uSh.value = l.sh; this.sun.color.setRGB(r / k, g / k, b / k); this.sun.intensity = k; this.sun.shadow.map = null; }
  private mat() { this.all.uGround.value.set(...(this.dark ? DARK : PAPER)); this.all.uLine.value = this.dark ? this.gap : 1e7; }
  /** Rules the floor and aims the big lamp round a spot on it. `r` is how far everything reaches from there, and `own` how far when it's put together, metres. */
  stand(r: number, x: number, y: number, own = r) {
    const far = r * 8, s = this.sun, k = Math.max(r * 2.2, 0.05), { d, wide } = this.lit.key; this.gap = ([0.01, 0.05, 0.1].find((g) => own / g < 9) ?? 0.5) * 1000; this.wide = own * 0.22; this.mat(); this.all.uReach.value = far * 1000; this.all.uHub.value.set(x * 1000, y * 1000, 0); this.ground.scale.setScalar(far); this.ground.position.set(x, y, 0);
    s.position.set(x + d[0] * k * 2.6, y + d[1] * k * 2.6, d[2] * k * 2.6); s.target.position.set(x, y, 0); Object.assign(s.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 0, far: k * 5 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.normalBias = k * 0.0022; s.shadow.bias = -0.0002; this.soft = wide * 2.5;
  }
  /** A big sharp screen has more dots than anybody can see, and each one costs. */
  fit(w: number, h: number) { this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(4.4e6 / (w * h))))); this.renderer.setSize(w, h); }
  /** Draws it. Things that are faded back throw no shade. */
  show(cam: THREE.PerspectiveCamera, faded: THREE.Object3D[] = []) { this.aimed = false; this.mix = 0; this.room!.show(this.scene, cam, this.sun, { behind: NOTHING, soft: this.soft, hidden: faded, wide: this.wide, bright: BRIGHT }); this.empty(); }
  /** A still at a fixed size. A PNG is for paper, so it stands on white. Whoever asks puts the size back. */
  still(w: number, h: number, type: string, cam: THREE.PerspectiveCamera): string {
    const r = this.renderer, paper = type === "image/png", was = this.dark; try {
      this.dark = was && !paper; this.mat(); r.setPixelRatio(1); r.setSize(w, h, false); this.show(cam); if (!paper) return r.domElement.toDataURL(type, 0.9); const k = document.createElement("canvas"), g = k.getContext("2d")!; k.width = w; k.height = h; g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(r.domElement, 0, 0); return k.toDataURL(type);
    } finally { this.dark = was; this.mat(); }
  }
  /** One piece, looking like what it's made of. Millimetres. */
  piece(s: Shape | THREE.BufferGeometry, color: string, as: Stuff = "plain"): Piece { const d = dress(s instanceof THREE.BufferGeometry ? welded(s) : s), look = as === "print" ? surfaceOf("pla", undefined, true, color) : surfaceOf(undefined, as === "lamp" ? undefined : as, false, color, as === "lamp"), paint = paintOf(color, look, d, `${this.count++}`), m = new THREE.Mesh(geometryOf(d), painted(paint, this.all, true)); m.userData = { dress: d, paint }; return m; }
  /** An ordinary finish under the same lamps, for a label or a row of pins. */
  plain(o: THREE.MeshStandardMaterialParameters) { return underLight(new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), this.all); }
  /** A screen that's switched on. */
  lighted(map: THREE.Texture) { return underLight(new THREE.MeshPhysicalMaterial({ color: "#060607", emissive: "#fff", emissiveMap: map, emissiveIntensity: 1.5, roughness: 0.12 }), this.all); }
  /** Everything casts a shadow and takes one, unless it's flat. */
  shade(o: THREE.Object3D) { o.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = !m.userData.flat; }); return o; }
  /** Gives back what a set of pieces took from the graphics chip, once whatever takes their place has been drawn: let go of too soon, the same shaders would all be made again. `keep` is a picture somebody still needs. */
  drop(o: THREE.Object3D, keep?: THREE.Texture) { o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; const { geometry, material } = m; this.bin.push(() => { geometry.dispose(); for (const x of [material].flat() as THREE.MeshStandardMaterial[]) { for (const t of [x.map, x.emissiveMap]) if (t && t !== keep) t.dispose(); x.dispose(); } if (m instanceof THREE.InstancedMesh) m.dispose(); }); }); this.count = 0; }
  private empty() { for (const f of this.bin.splice(0)) f(); }

  // ---- the photograph that builds up while nothing moves, the same kind the machines get ----
  private shots?: Photo; private sorter?: Worker; private stale = true; private sorting = false; private aimed = false; private mix = 0; private glass?: THREE.Texture; private hush = false; /** It can't, or it was too much for the graphics chip once. */ private never = false;
  /** Something has moved, lit up or changed colour, so the next one starts from scratch. */
  changed() { this.stale = true; this.aimed = false; this.mix = 0; }
  /** While a model has the graphics chip to itself, the quick picture has to do. */
  quiet(on: boolean) { this.hush = on; }
  private sort(lumps: Lump[]) { const w = (this.sorter ??= new Worker(new URL("./look/planter.ts", import.meta.url), { type: "module" })); return new Promise<Tree | null>((go) => { w.onmessage = ({ data }: MessageEvent<{ tree?: Tree }>) => go(data.tree ?? null); w.postMessage({ id: 0, lumps }); }); }
  /** Every painted piece as it stands, and the picture on its screen if it has one. */
  private gather(root: THREE.Object3D): { lumps: Lump[]; coats: Coat[]; shows?: THREE.Texture } {
    root.updateMatrixWorld(true); const lumps: Lump[] = [], coats: Coat[] = []; let shows: THREE.Texture | undefined; const put = (o: THREE.Mesh, paint: Paint, more: Partial<Coat>) => {
      const e = o.matrixWorld.elements, k = Math.hypot(e[0], e[1], e[2]) || 1, at = [e[12] * 1000, e[13] * 1000, e[14] * 1000], m = [0, 1, 2].flatMap((r) => [e[r] * 1000, e[4 + r] * 1000, e[8 + r] * 1000, at[r]]), from = [0, 1, 2].flatMap((c) => { const v = [e[c * 4] / k, e[c * 4 + 1] / k, e[c * 4 + 2] / k]; return [...v, -(v[0] * at[0] + v[1] * at[1] + v[2] * at[2]) - paint.mid[c]]; });
      const d = o.userData.dress as Dressed | undefined, g = d || !o.geometry.index ? o.geometry : o.geometry.toNonIndexed(); lumps.push({ pos: d?.pos ?? (g.attributes.position.array as Float32Array), nor: d?.nor ?? (g.attributes.normal.array as Float32Array), rim: d?.rim, past: d?.past, m, paint: coats.length }); coats.push({ paint, from, ease: easeOf(paint.s, paint.size), ...more }); };
    root.traverseVisible((o) => { if (!(o instanceof THREE.Mesh)) return; const paint = o.userData.paint as Paint | undefined, m = o.material as THREE.MeshStandardMaterial, { r, g, b } = m.emissive; if (paint) return put(o, m.emissiveIntensity * (r + g + b) > 0 ? { ...paint, color: [r, g, b], s: LIT } : paint, { glow: m.emissiveIntensity * 1.9 }); if (!m.emissiveMap || shows) return;
      const { width, height } = (o.geometry as THREE.PlaneGeometry).parameters; shows = new THREE.CanvasTexture(m.emissiveMap.image as HTMLCanvasElement); shows.minFilter = shows.magFilter = THREE.LinearFilter; shows.generateMipmaps = false; put(o, { color: [0, 0, 0], s: SCREEN, size: [width, height, 1], mid: [0, 0, 0], seed: 0 }, { show: [0, 0, 1, 1] }); }); return { lumps, coats, shows };
  }
  /** Nothing has moved, so the time goes into the picture instead. `real` is how long the last frame took, seconds. */
  dwell(root: THREE.Object3D, cam: THREE.PerspectiveCamera, real: number) {
    if (this.hush || this.never || this.renderer.getContext().isContextLost()) return; if (!this.shots) { if (!Photo.can(this.renderer)) { this.never = true; return; } this.shots = new Photo(this.renderer); void this.shots.warm(); } const p = this.shots, a = this.all, g = a.uGround.value; if (!p.ready) return;
    if (this.stale) { if (this.sorting) return; this.stale = false; this.sorting = true; const { lumps, coats, shows } = this.gather(root); void this.sort(lumps).then((tree) => { this.sorting = false; if (!tree || this.stale || p !== this.shots) return shows?.dispose(); this.glass?.dispose(); this.glass = shows; p.load({ tree, coats, shows, sky: this.lit.sky, floor: 0, line: a.uLine.value, reach: a.uReach.value, hub: [a.uHub.value.x, a.uHub.value.y, 0], ground: [g.x, g.y, g.z] }); this.aimed = false; }); return; }
    if (this.sorting || !p.loaded) return; if (!this.aimed) { const z = this.renderer.getDrawingBufferSize(new THREE.Vector2()); p.aim(cam, z.x, z.y); this.aimed = true; this.mix = 0; }
    const full = p.count < ENOUGH && p.step(real * 1000), n = p.count; if (n < 2 || (!full && this.mix >= 1)) return; const was = this.mix; this.mix = Math.min(1, was + real / 0.5); if (was < 1 || n < 12 || n % (n < 64 ? 8 : 24) === 0 || n >= ENOUGH) this.room!.show(this.scene, cam, this.sun, { behind: NOTHING, soft: this.soft, hidden: [], wide: this.wide, bright: BRIGHT, photo: p.develop(), mix: this.mix, again: true });
  }
  dispose() { this.empty(); this.sorter?.terminate(); this.shots?.dispose(); this.glass?.dispose(); this.room?.dispose(); this.lit.room.dispose(); this.lit.view.dispose(); (this.ground.material as THREE.Material).dispose(); this.ground.geometry.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
