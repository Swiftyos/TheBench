// The people who stand about in the places things are tested in. Their bodies and clothes were made with MakeHuman and are free for anybody to use (CC0): see scripts/make-people.py. How they move is in pose.ts. Metres, z up, facing +x.
import * as THREE from "three";
import leeUrl from "./people/lee.glb?url";
import robinUrl from "./people/robin.glb?url";
import samUrl from "./people/sam.glb?url";
import { Kit } from "./built";
import { Pose, type Doing } from "./pose";
import { madeOf, underLight, type Shared } from "./skin";

export const WHO = { sam: samUrl, robin: robinUrl, lee: leeUrl };
export type Who = keyof typeof WHO;
/** Where somebody who's being walked about has got to, in the world, which way they face and how fast they're going. */
export type Stand = { at: [number, number, number]; way: number; going: [number, number] };

const kept = new Map<Who, Promise<THREE.Object3D>>();
/** Fetched the first time somebody's needed, and then kept. */
function fetched(who: Who): Promise<THREE.Object3D> {
  let p = kept.get(who);
  if (!p) {
    p = import("three/examples/jsm/loaders/GLTFLoader.js").then(async ({ GLTFLoader }) => (await new GLTFLoader().loadAsync(WHO[who])).scene);
    p.catch(() => kept.delete(who));
    kept.set(who, p);
  }
  return p;
}

/** Light goes a little way into skin and comes out redder, which shows most along the edge of the shade. */
const BLUSH = "{ vec3 n_ = inverseTransformDirection(normal, viewMatrix); float w = dot(n_, uSunTo), edge_ = smoothstep(-.3, .08, w) * (1. - smoothstep(.08, .5, w)); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .42, .3) * uKey * .3183 * .1 * edge_ * mix(.5, 1., lit); }";
function painted(m: THREE.MeshStandardMaterial, top: string, all: Shared): THREE.MeshStandardMaterial {
  const n = m.name,
    own = new THREE.MeshStandardMaterial({ name: n, map: m.map, normalMap: m.normalMap, roughness: n === "skin" ? 0.55 : n === "eyes" ? 0.12 : n === "shoes" ? 0.5 : n === "hair" ? 0.6 : 0.92, color: n === "top" ? top : n === "eyes" ? "#dcd8d4" : "#ffffff" });
  if (own.map) own.map.anisotropy = 8;
  if (n === "brow" || n === "lash") Object.assign(own, { transparent: true, depthWrite: false });
  else if (m.alphaTest) Object.assign(own, { alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide });
  return n === "skin" ? madeOf(own, all, { key: "flesh", vars2: "uniform vec3 uKey;", own: { uKey: all.uKey }, after: BLUSH }) : underLight(own, all);
}

/** Two sticks, a screen and two aerials. Its middle is where the hands meet. */
function handset(all: Shared) {
  const k = new Kit(),
    body = "#3a3d41";
  k.box([0.074, 0.136, 0.026], [0, 0, 0], body, { rough: 0.55 });
  for (const s of [-1, 1])
    k.box([0.052, 0.022, 0.026], [-0.016, s * 0.068, -0.004], "#26282b", { rough: 0.75 })
      .post(0.012, 0.003, [-0.01, s * 0.046, 0.013], "#1b1c1e", { rough: 0.5, sides: 20 })
      .post(0.003, 0.012, [-0.01, s * 0.046, 0.015], "#b9bdc0", { rough: 0.3, sides: 10 })
      .post(0.0056, 0.003, [-0.01, s * 0.046, 0.026], "#1b1c1e", { rough: 0.6, sides: 14 });
  k.box([0.006, 0.14, 0.086], [0.044, 0, 0.05], "#1b1c1e", { rough: 0.35, yaw: 0 });
  const m = k.mesh(all);
  m.castShadow = true;
  m.rotation.y = 0.32;
  return m;
}

export class Person {
  readonly group = new THREE.Group();
  /** What they're painted with, once they're here. Fails if they can't be fetched. */ readonly ready: Promise<THREE.Material[]>;
  pose?: Pose;
  private held?: THREE.Mesh;
  private screen?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private shown?: THREE.CanvasTexture;
  private face: THREE.Object3D[] = [];
  readonly doing: Doing;
  private gone = false;
  constructor(all: Shared, o: { who: Who /** Colour of their shirt. */; top: string; doing: Doing; beat?: number; seat?: number }) {
    this.group.visible = false;
    this.doing = o.doing;
    this.ready = Promise.all([fetched(o.who), import("three/examples/jsm/utils/SkeletonUtils.js")]).then(([from, { clone }]) => {
      if (this.gone) return [];
      const body = clone(from),
        bones = new Map<string, THREE.Object3D>(),
        mats: THREE.Material[] = [];
      body.traverse((x) => {
        if ((x as THREE.Bone).isBone) bones.set(x.name, x);
        const m = x as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        m.material = painted(m.material as THREE.MeshStandardMaterial, o.top, all);
        mats.push(m.material);
        m.castShadow = m.receiveShadow = true;
        // Arms go up over the head, so the room they take is more than where they start from.
        m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1.1), 1.4);
        if (["hair", "brow", "lash", "eyes"].includes(m.name)) this.face.push(m);
        // Thin cards of hair with see-through edges would throw square shade.
        if (m.name === "lash" || m.name === "brow") {
          m.userData.unseen = true;
          m.castShadow = false;
        }
      });
      this.pose = new Pose(bones, o.doing, o.beat, o.seat);
      if (o.doing === "flies") {
        this.held = handset(all);
        mats.push(this.held.material as THREE.Material);
        this.group.add(this.held);
        this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.076), underLight(new THREE.MeshStandardMaterial({ color: "#05070a", roughness: 0.25, emissive: "#ffffff", emissiveIntensity: 0 }), all));
        this.screen.position.set(0.0405, 0, 0.05);
        this.screen.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
        this.held.add(this.screen);
        mats.push(this.screen.material);
      }
      this.group.add(body);
      this.step(0, 0);
      this.group.visible = true;
      return mats;
    });
  }
  /** `look` is what they're watching, in the world. */
  step(t: number, dt: number, look?: THREE.Vector3, stand?: Stand) {
    if (!this.pose) return;
    const p = this.pose,
      to = look && this.group.parent ? this.group.parent.worldToLocal(look.clone()) : undefined;
    const base = this.group.parent,
      at = stand && base ? base.worldToLocal(new THREE.Vector3(...stand.at)) : undefined,
      turned = base ? new THREE.Euler().setFromQuaternion(base.quaternion).z : 0;
    if (stand && at) {
      const c = Math.cos(turned),
        s = Math.sin(turned),
        [x, y] = stand.going;
      p.step(t, dt, to, { x: at.x, y: at.y, way: stand.way - turned, vx: x * c + y * s, vy: -x * s + y * c });
    } else p.step(t, dt, to);
    this.group.position.set(p.gone.x, p.gone.y, at?.z ?? this.group.position.z);
    this.group.rotation.z = p.way;
    this.held?.position.copy(p.held);
  }
  /** Where the middle of their head is, in the world, once they're here. */
  get head(): THREE.Vector3 | undefined {
    return this.pose && this.group.localToWorld(this.pose.mine("head").clone());
  }
  /** Whether to leave their head out, for a picture from their own eyes. */
  set headless(on: boolean) {
    for (const m of this.face) m.visible = !on;
  }
  /** Puts a live picture on the controller's screen. */
  feed(from?: HTMLCanvasElement) {
    const s = this.screen;
    if (!s) return;
    if (from && this.shown?.image !== from) {
      this.shown?.dispose();
      this.shown = new THREE.CanvasTexture(from);
      this.shown.colorSpace = THREE.SRGBColorSpace;
      s.material.emissiveMap = this.shown;
      s.material.emissiveIntensity = 0.9;
      s.material.needsUpdate = true;
    } else if (!from && this.shown) {
      this.shown.dispose();
      this.shown = undefined;
      s.material.emissiveMap = null;
      s.material.emissiveIntensity = 0;
      s.material.needsUpdate = true;
    }
    if (this.shown) this.shown.needsUpdate = true;
  }
  dispose() {
    this.gone = true;
    this.held?.geometry.dispose();
    this.screen?.geometry.dispose();
    this.shown?.dispose();
  }
}
