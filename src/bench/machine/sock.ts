// A wind sock that shows the wind that's really there. It asks the simulator for the air at its own mouth, so a gust that lifts it is one the machine can feel too. Metres, z up.
import * as THREE from "three";
import type { Vec } from "../sim/engine";

/** How many lengths of cloth it bends in, its length, and how wide it is at each end across half of it. */
export const RINGS = 10,
  LONG = 1.4,
  WIDE = [0.22, 0.11] as const,
  ROUND = 24;
/** Wind that lifts it halfway to level, m/s. The FAA asks that a sock like this is straight out by 15 knots, 7.7 m/s (AC 150/5345-27): with this it's within ten degrees of level there. */
const HALF = 3.2,
  TAU = Math.PI * 2,
  clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Which way each length of the cloth points, from the mouth to the tail. */
export class Swing {
  /** Turned from east, and down from level, both radians. */ readonly turn: number[];
  readonly droop: number[];
  private last = -1;
  constructor(turn = 0) {
    this.turn = Array.from({ length: RINGS }, () => turn);
    this.droop = this.turn.map(() => Math.PI / 2);
  }
  /** How far below level the wind leaves it hanging: its weight against a push that grows with the square of the wind. */
  static hangs(speed: number) {
    return Math.atan2(HALF * HALF, speed * speed);
  }
  /** The mouth follows the wind, and each length follows the one before it a little later, so a gust runs down the cloth. */
  step(air: Vec, t: number) {
    const first = this.last < 0 || t < this.last,
      dt = first ? 0 : Math.min(0.1, t - this.last);
    this.last = t;
    const v = Math.hypot(air[0], air[1]),
      way = Math.atan2(air[1], air[0]),
      low = Swing.hangs(v);
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1),
        /* It flaps faster and further the harder it blows, most at the tail. */ flap = Math.sin(TAU * ((0.2 * v) / 0.33) * t - i * 0.7) * 0.09 * u * clamp(v / 8, 0, 1),
        k = first ? 1 : 1 - Math.exp(-dt / (0.18 + 0.05 * i)),
        firm = first ? 1 : k * clamp(v / 1.5, 0, 1) /* with no wind to turn it, it stays the way it was */;
      const to = (i && !first ? this.turn[i - 1] : way) + flap,
        off = Math.atan2(Math.sin(to - this.turn[i]), Math.cos(to - this.turn[i]));
      this.turn[i] += off * firm;
      this.droop[i] += (clamp(low * (0.85 + 0.3 * u) + flap * 0.5, -0.2, Math.PI / 2) - this.droop[i]) * k;
    }
  }
}
/** The cloth itself, in orange and white bands. */
export class Sock {
  readonly swing = new Swing();
  readonly mesh: THREE.Mesh;
  private at: THREE.BufferAttribute;
  constructor(
    /** The top of the pole, where it swivels. */ readonly top: Vec,
    colors: [string, string],
    mat: THREE.MeshStandardMaterial,
  ) {
    const bands = 5,
      per = RINGS / bands,
      n = RINGS * 2 * (ROUND + 1),
      g = new THREE.BufferGeometry(),
      c = new Float32Array(n * 3),
      idx: number[] = [],
      two = colors.map((x) => new THREE.Color(x));
    // Each length has its own two rings, so the bands meet in a clean edge.
    for (let i = 0; i < RINGS; i++) for (let e = 0; e < 2; e++) for (let j = 0; j <= ROUND; j++) two[Math.floor(i / per) % 2].toArray(c, ((i * 2 + e) * (ROUND + 1) + j) * 3);
    for (let i = 0; i < RINGS; i++)
      for (let j = 0; j < ROUND; j++) {
        const a = i * 2 * (ROUND + 1) + j,
          b = a + ROUND + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    this.at = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute("position", this.at);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.setIndex(idx);
    mat.vertexColors = true;
    mat.side = THREE.DoubleSide;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.drape();
  }
  step(air: Vec, t: number) {
    this.swing.step(air, t);
    this.drape();
  }
  private drape() {
    const { turn, droop } = this.swing,
      dir = (i: number) => new THREE.Vector3(Math.cos(droop[i]) * Math.cos(turn[i]), Math.cos(droop[i]) * Math.sin(turn[i]), -Math.sin(droop[i])),
      p = new THREE.Vector3(...this.top).addScaledVector(new THREE.Vector3(Math.cos(turn[0]), Math.sin(turn[0]), 0), 0.06),
      v = new THREE.Vector3(),
      rings: { at: THREE.Vector3; d: THREE.Vector3 }[] = [];
    // A ring between two lengths is square to the middle of the way they point.
    for (let i = 0; i <= RINGS; i++) {
      rings.push({
        at: p.clone(),
        d: dir(Math.max(0, i - 1))
          .add(dir(Math.min(RINGS - 1, i)))
          .normalize(),
      });
      if (i < RINGS) p.addScaledVector(dir(i), LONG / RINGS);
    }
    for (let i = 0; i < RINGS; i++)
      for (let e = 0; e < 2; e++) {
        const { at, d } = rings[i + e],
          u = (i + e) / RINGS,
          r = WIDE[0] + (WIDE[1] - WIDE[0]) * u,
          side = new THREE.Vector3(-Math.sin(turn[i]), Math.cos(turn[i]), 0),
          up = d.clone().cross(side).normalize();
        side.crossVectors(up, d);
        for (let j = 0; j <= ROUND; j++) {
          const a = (j / ROUND) * TAU;
          v.copy(at)
            .addScaledVector(side, Math.cos(a) * r)
            .addScaledVector(up, Math.sin(a) * r);
          this.at.setXYZ((i * 2 + e) * (ROUND + 1) + j, v.x, v.y, v.z);
        }
      }
    this.at.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
