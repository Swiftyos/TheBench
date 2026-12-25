// Reads a STEP file into a closed triangle skin, the kind of Solid the Bench draws, cuts and weighs.
// The STEP reader is large, so it is only fetched the first time a real part is loaded.
import type { Vec } from "../sim/engine";
import wasmUrl from "occt-import-js/dist/occt-import-js.wasm?url";
import type { Occt } from "occt-import-js";

export type StepMesh = {
  /** x, y, z of every corner, mm, with the middle of its box at nought. */
  positions: number[];
  /** Three places in `positions` to each triangle, anticlockwise seen from outside. */
  triangles: number[];
  /** Deep (front to back), wide (left to right) and tall (up), mm, of the box it fills. */
  size: Vec;
  /** Cubic millimetres of material. */
  mm3: number;
};

let reader: Promise<Occt> | undefined;

/** The STEP reader, started once and kept. In a browser it fetches its WebAssembly beside this code. */
function occt(): Promise<Occt> {
  if (!reader) {
    const inApp = typeof window !== "undefined" || (typeof self !== "undefined" && typeof importScripts === "function");
    reader = import("occt-import-js").then((m) => (m.default ?? m)(inApp ? { locateFile: (p) => (p.endsWith(".wasm") ? wasmUrl : p) } : {}));
  }
  return reader;
}

/** True when the bytes start the way every STEP file does. */
export function isStep(bytes: Uint8Array): boolean {
  return /^\s*ISO-10303-21\b/.test(new TextDecoder().decode(bytes.subarray(0, 64)));
}

/** Turns one STEP file into triangles. Throws when the file can't be read or holds no solid. */
export async function readStep(bytes: Uint8Array): Promise<StepMesh> {
  if (!isStep(bytes)) throw new Error("That file isn't a STEP file.");
  const r = (await occt()).ReadStepFile(bytes, null);
  if (!r?.success || !r.meshes?.length) throw new Error("That STEP file holds no shape the Bench can read.");
  const positions: number[] = [],
    triangles: number[] = [];
  let base = 0;
  for (const m of r.meshes) {
    const at = m.attributes?.position?.array,
      ix = m.index?.array;
    if (!at || !ix || !at.length || !ix.length) continue;
    const n = Math.floor(at.length / 3);
    for (let i = 0; i < n * 3; i++) positions.push(at[i]);
    for (let i = 0; i < ix.length; i++) triangles.push(base + ix[i]);
    base += n;
  }
  if (!triangles.length) throw new Error("That STEP file holds no triangles the Bench can draw.");

  // Move it so the middle of its box sits at nought, the way every other piece is drawn.
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k];
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
  }
  const mid = lo.map((v, k) => (v + hi[k]) / 2);
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) positions[i + k] -= mid[k];

  // Volume from the signed sum of tetrahedra: robust for any closed skin, whatever way it is turned.
  let six = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i] * 3,
      b = triangles[i + 1] * 3,
      c = triangles[i + 2] * 3;
    const ax = positions[a],
      ay = positions[a + 1],
      az = positions[a + 2];
    const bx = positions[b],
      by = positions[b + 1],
      bz = positions[b + 2];
    const cx = positions[c],
      cy = positions[c + 1],
      cz = positions[c + 2];
    six += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  const ext = hi.map((v, k) => Math.round((v - lo[k]) * 100) / 100);
  return {
    positions,
    triangles,
    // STEP files run x left to right, y front to back and z up; a piece's size runs front to back, left to right and up.
    size: [ext[1], ext[0], ext[2]],
    mm3: Math.round(Math.abs(six) / 6),
  };
}
