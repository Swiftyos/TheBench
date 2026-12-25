// The build in 3D: the design's own parts fly in one at a time, in the guide's order, each along a straight rail to where it fits.
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { apart, gone } from "../machine/apart";
import { restPoint } from "../machine/model";
import type { Fitting } from "../machine/papers/assembly";
import { holdsOn } from "../machine/papers/order";
import { euler, times } from "../sim/engine";
import type { Made } from "../studio/plan";

type Piece = {
  i: number;
  name: string;
  step: number /** Where it comes in its step: parts first, then screws. */;
  order: number /** Whether this one carries the label for its kind in its step. */;
  label: boolean /** A screw, nut, insert or tie rather than a part. */;
  fastener: boolean;
  R: number[];
  at: number[];
  centre: [number, number, number];
  rail: [number, number, number];
};
type Shape3D = { pieces: Piece[]; steps: number[][]; centre: [number, number, number]; diag: number };
type Rec = { g: THREE.Group; piece: Piece };

/** Which step each item goes on in, where its middle is, and the line it comes in along. */
function shapeOf(b: Made, steps: Fitting[]): Shape3D {
  const { m } = b,
    n = m.items.length,
    place = new Map<number, number>(),
    slots = Math.max(1, steps.length),
    adds = Array.from({ length: slots }, (): number[] => []);
  steps.forEach((s, k) =>
    s.adds.forEach((i) => {
      if (i < n && !place.has(i)) place.set(i, k);
    }),
  );
  // A bolt the bench fits shows once everything it holds is there. Anything else goes on with the last step.
  for (let pass = 0; pass < 3; pass++)
    m.items.forEach((x, i) => {
      if (x.own || place.has(i)) return;
      const held = (x.through ?? []).filter((j) => place.has(j));
      if (held.length) place.set(i, Math.max(...held.map((j) => place.get(j)!)));
    });
  const direction = new Map<number, [number, number, number]>();
  for (const l of apart(b).loose) {
    if (l.poured) continue;
    const v = gone(l.moves, 1),
      had = direction.get(l.item);
    direction.set(l.item, had ? [had[0] + v[0], had[1] + v[1], had[2] + v[2]] : [v[0], v[1], v[2]]);
  }
  const centre = [0, 1, 2].map((k) => (b.lo[k] + b.hi[k]) / 2000) as [number, number, number],
    diag = Math.hypot(b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]) / 1000;
  // Parts come in first and screws after, in the order the guide fits them.
  const rank = new Map<number, number>();
  steps.forEach((s) => s.adds.forEach((i, r) => rank.set(i, r)));
  const pieces: Piece[] = [],
    named = new Set<string>();
  m.items.forEach((x, i) => {
    if (x.own) return;
    const r = b.rest[x.link],
      R = times(r.turn, euler(x.turn)),
      at = restPoint(b, x.link, x.at),
      { lo, hi } = b.bulk[i],
      mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const c = [0, 1, 2].map((k) => (at[k] + R[k * 3] * mid[0] + R[k * 3 + 1] * mid[1] + R[k * 3 + 2] * mid[2]) / 1000) as [number, number, number];
    // It comes off along a line, so it goes on from the far end of that line, held straight.
    const g = direction.get(i) ?? [0, 0, 0],
      away = [c[0] - centre[0], c[1] - centre[1], c[2] - centre[2]],
      gl = Math.hypot(g[0], g[1], g[2]) / 1000,
      al = Math.hypot(away[0], away[1], away[2]);
    const dir: [number, number, number] = gl > 1e-6 ? [g[0] / (gl * 1000), g[1] / (gl * 1000), g[2] / (gl * 1000)] : al > 1e-6 ? [away[0] / al, away[1] / al, away[2] / al] : [0, 0, 1];
    const far = Math.min(diag * 1.1, Math.max(diag * 0.38, gl)),
      step = Math.max(0, Math.min(slots - 1, place.get(i) ?? slots - 1));
    const name = x.name.replace(/, .*$/, ""),
      key = `${step}|${name}`,
      label = !named.has(key);
    named.add(key);
    pieces.push({ i, name, step, order: 0, label, fastener: holdsOn(x) || !!x.through?.length, R, at, centre: c, rail: [dir[0] * far, dir[1] * far, dir[2] * far] });
    adds[step].push(i);
  });
  for (const l of adds) l.sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity));
  for (const p of pieces) p.order = adds[p.step].indexOf(p.i);
  return { pieces, steps: adds, centre, diag: Math.max(0.05, diag) };
}

/** Toolbar icons: a few plain strokes, drawn in the button's own colour. */
const glyphs: Record<string, string[]> = {
  replay: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
  play: ["M7 4.5v15l12-7.5z"],
  pause: ["M7 4h3.5v16H7z", "M13.5 4H17v16h-3.5z"],
  labels: ["M3 3h8l10 10-8 8L3 11z", "M7 7.5h1.2"],
  screw: ["M8 3.5h8v2.8H8z", "M10.5 4.9h3", "M10.6 6.3 11.6 20.5", "M13.4 6.3 12.4 20.5", "M9.6 10.4l4.8-1.4", "M10 13.8l4-1.2", "M10.4 17.2l3.2-1"],
  flip: ["m17 3-5 5-5-5h10Z", "m17 21-5-5-5 5h10Z", "M4 12h16"],
  view: ["M3 8V5a2 2 0 0 1 2-2h3", "M16 3h3a2 2 0 0 1 2 2v3", "M21 16v3a2 2 0 0 1-2 2h-3", "M8 21H5a2 2 0 0 1-2-2v-3", "M12 9v6", "M9 12h6"],
  back: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
};

const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {glyphs[d].map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A step of the build, drawn from the design's real parts. */
export function Build3D({ b, steps, at, go }: { b: Made; steps: Fitting[]; at: number; go: (i: number) => void }) {
  const host = useRef<HTMLDivElement>(null),
    strip = useRef<HTMLDivElement>(null),
    tags = useRef(new Map<number, HTMLButtonElement>()),
    api = useRef<{ begin: () => void; replay: (i: number) => void; fit: () => void; flip: () => void; putBack: () => void } | null>(null);
  const [bad, setBad] = useState(false),
    [playing, setPlaying] = useState(false),
    [nonce, setNonce] = useState(0),
    [labels, setLabels] = useState(true),
    [screwLabels, setScrewLabels] = useState(true),
    [flipped, setFlipped] = useState(false),
    [moved, setMoved] = useState(false);
  // Keep the step being shown in the middle of the strip along the bottom.
  useEffect(() => {
    const box = strip.current,
      cur = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !cur) return;
    box.scrollTo({ left: Math.max(0, cur.offsetLeft - (box.clientWidth - cur.offsetWidth) / 2), behavior: "smooth" });
  }, [at, steps.length]);
  const order = steps.map((s) => `${s.no}:${s.adds.join(",")}`).join("|");
  const shape = useMemo(() => shapeOf(b, steps), [b, order]);
  const live = useRef({ at, playing, steps, go, shape, labels, screwLabels });
  live.current = { at, playing, steps, go, shape, labels, screwLabels };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setBad(true);
      return;
    }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute("aria-label", "The design in 3D, coming together");
    el.append(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100),
      { centre, diag } = shape,
      mid = new THREE.Vector3(...centre);
    camera.up.set(0, 0, 1);
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    (room as { dispose?: () => void }).dispose?.();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x272a2e, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(centre[0] + diag * 1.4, centre[1] - diag * 1.8, centre[2] + diag * 2.4);
    sun.target.position.set(...centre);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(1024);
    Object.assign(sun.shadow.camera, { left: -diag, right: diag, top: diag, bottom: -diag, near: diag * 0.2, far: diag * 8 });
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xb8d0ff, 0.55);
    fill.position.set(centre[0] - diag * 2, centre[1] + diag * 1.4, centre[2] - diag * 0.6);
    scene.add(fill);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.enablePan = false;
    controls.target.copy(mid);
    controls.minDistance = diag * 0.12;
    controls.maxDistance = diag * 9;
    const fit = () => {
      const d = new THREE.Vector3(1, -1, 0.82).normalize(),
        wide = Math.max(0.05, el.clientWidth / Math.max(1, el.clientHeight)),
        dist = ((diag * 0.5) / Math.sin((camera.fov * Math.PI) / 360)) * (wide < 1 ? 1 / wide : 1) * 0.84;
      camera.position.copy(mid).addScaledVector(d, dist);
      controls.target.copy(mid);
      controls.update();
    };
    fit();

    // Every item is a group that slides along its rail, holding one mesh for each piece of it.
    const groups = new Map<number, Rec>(),
      geos: THREE.BufferGeometry[] = [],
      mats: THREE.Material[] = [];
    for (const piece of shape.pieces) {
      const item = b.m.items[piece.i],
        outer = new THREE.Group(),
        inner = new THREE.Group();
      outer.userData.piece = piece.i;
      new THREE.Matrix4().set(piece.R[0], piece.R[1], piece.R[2], piece.at[0] / 1000, piece.R[3], piece.R[4], piece.R[5], piece.at[1] / 1000, piece.R[6], piece.R[7], piece.R[8], piece.at[2] / 1000, 0, 0, 0, 1).decompose(inner.position, inner.quaternion, inner.scale);
      inner.scale.multiplyScalar(0.001);
      outer.add(inner);
      b.shapes[piece.i].forEach((s, k) => {
        if (!s || !s.triangles.length) return;
        const bit = item.bits[Math.min(k, item.bits.length - 1)],
          geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(s.positions, 3));
        geo.setIndex(new THREE.BufferAttribute(s.triangles, 1));
        geo.computeVertexNormals();
        geos.push(geo);
        const c = bit?.c ?? "#8a8f94",
          glassy = bit?.shine === "glass" || bit?.shine === "clear",
          col = new THREE.Color();
        try {
          col.set(/^transparent$/i.test(c) ? "#dfe9ee" : c);
        } catch {
          col.set("#8a8f94");
        }
        const metal = bit?.shine === "metal",
          mat = new THREE.MeshStandardMaterial({
            color: col,
            roughness: metal ? 0.3 : bit?.shine === "rubber" ? 0.95 : 0.55,
            metalness: metal ? 0.8 : 0.05,
            transparent: glassy,
            opacity: glassy ? 0.32 : 1,
            depthWrite: !glassy,
            side: glassy ? THREE.DoubleSide : THREE.FrontSide,
            emissive: bit?.lamp ? col : new THREE.Color(0),
            emissiveIntensity: bit?.lamp ? 0.7 : 0,
          });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = !glassy;
        mesh.receiveShadow = true;
        inner.add(mesh);
        mats.push(mat);
      });
      outer.visible = false;
      scene.add(outer);
      groups.set(piece.i, { g: outer, piece });
    }

    let queue: { i: number; start: number; dur: number }[] = [],
      solo: { i: number; start: number; dur: number } | null = null,
      moves: { i: number; from: number; to: number; start: number; dur: number }[] = [],
      camMove: { from: THREE.Vector3; to: THREE.Vector3; start: number; dur: number } | null = null,
      displaced = new Set<number>(),
      pan: { x: number; y: number; id: number } | null = null,
      drag: { i: number; rec: Rec; unit: THREE.Vector3; home: THREE.Vector3; full: number; stop: number; t: number; grab: number; x: number; y: number; id: number; moved: boolean } | null = null,
      railViz: THREE.Group | null = null,
      ended = 0,
      advance = 0,
      raf = 0;

    // A part rides one straight rail: from its seat out to a clear spot, and back again.
    const factorOf = (rec: Rec) => {
      const r = rec.piece.rail,
        d = r[0] * r[0] + r[1] * r[1] + r[2] * r[2];
      return d > 1e-12 ? (rec.g.position.x * r[0] + rec.g.position.y * r[1] + rec.g.position.z * r[2]) / d : 0;
    };
    const setFactor = (rec: Rec, k: number) => rec.g.position.set(rec.piece.rail[0] * k, rec.piece.rail[1] * k, rec.piece.rail[2] * k);
    const dotGeo = new THREE.SphereGeometry(Math.max(0.004, diag * 0.012), 12, 10),
      dotMat = new THREE.MeshBasicMaterial({ color: 0xceff35, transparent: true, opacity: 0.9, depthTest: false });
    const clearRail = () => {
      if (!railViz) return;
      scene.remove(railViz);
      const line = railViz.children[0] as THREE.Line;
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
      railViz = null;
    };
    // A faint guide line with a stop at each end, shown only while a part is in hand.
    const showRail = (home: THREE.Vector3, out: THREE.Vector3) => {
      clearRail();
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([home.clone(), out.clone()]), new THREE.LineBasicMaterial({ color: 0xceff35, transparent: true, opacity: 0.6, depthTest: false }));
      line.renderOrder = 20;
      const g = new THREE.Group(),
        a = new THREE.Mesh(dotGeo, dotMat),
        at = new THREE.Mesh(dotGeo, dotMat);
      a.position.copy(home);
      at.position.copy(out);
      a.renderOrder = at.renderOrder = 21;
      g.add(line, a, at);
      scene.add(g);
      railViz = g;
    };
    const cancelDrag = () => {
      if (!drag) return;
      drag = null;
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);
      clearRail();
      controls.enabled = true;
      renderer.domElement.style.cursor = "";
    };

    const begin = () => {
      const { at: step } = live.current;
      cancelDrag();
      displaced.clear();
      moves = [];
      setMoved(false);
      const p = live.current.shape,
        now = performance.now() / 1000,
        add = p.steps[Math.min(step, p.steps.length - 1)] ?? [];
      solo = null;
      advance = 0;
      for (const piece of p.pieces) {
        const { g } = groups.get(piece.i)!;
        if (piece.step < step) {
          g.visible = true;
          g.position.set(0, 0, 0);
        } else if (piece.step === step) {
          g.visible = false;
          g.position.set(...piece.rail);
        } else {
          g.visible = false;
          g.position.set(0, 0, 0);
        }
      }
      const slot = add.length > 8 ? 0.5 : 0.9,
        each = 0.85;
      queue = add.map((i, k) => ({ i, start: now + 0.3 + k * slot, dur: each }));
      ended = queue.length ? queue[queue.length - 1].start + each : now;
    };
    const replay = (i: number) => {
      const now = performance.now() / 1000,
        rec = groups.get(i);
      if (now < ended - 0.05 || !rec || solo || rec.piece.step > live.current.at) return;
      cancelDrag();
      rec.g.visible = false;
      rec.g.position.set(...rec.piece.rail);
      solo = { i, start: now + 0.05, dur: 0.95 };
      ended = solo.start + solo.dur;
    };
    const resetView = () => {
      camMove = null;
      setFlipped(false);
      fit();
    };
    // Turn the view over to see the underside, and back.
    const flip = () => {
      const t = controls.target.clone(),
        off = camera.position.clone().sub(t),
        len = off.length() || 1,
        sign = off.z < 0 ? 1 : -1,
        to = t.clone().add(new THREE.Vector3(off.x, off.y, sign * Math.max(Math.abs(off.z), len * 0.55)));
      camMove = { from: camera.position.clone(), to, start: performance.now() / 1000, dur: 0.55 };
      setFlipped(to.z < t.z);
    };
    const putBack = () => {
      const now = performance.now() / 1000;
      for (const i of displaced) {
        const rec = groups.get(i);
        if (!rec) continue;
        const k = factorOf(rec);
        if (k > 0.001) moves.push({ i, from: k, to: 0, start: now, dur: 0.34 });
        else setFactor(rec, 0);
      }
      displaced.clear();
      setMoved(false);
    };
    api.current = { begin, replay, fit: resetView, flip, putBack };
    begin();

    const size = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const ray = new THREE.Raycaster(),
      v = new THREE.Vector3();
    const setRay = (x: number, y: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
    };
    const pick = (x: number, y: number) => {
      setRay(x, y);
      let o: THREE.Object3D | null =
        ray.intersectObjects(
          [...groups.values()].map((q) => q.g),
          true,
        )[0]?.object ?? null;
      while (o && o.userData.piece === undefined) o = o.parent;
      if (!o) return null;
      const i = o.userData.piece as number,
        rec = groups.get(i);
      return rec && rec.g.visible && rec.piece.step <= live.current.at ? rec : null;
    };
    // How far along the rail the pointer is aiming: the point on the rail nearest to the pointer ray.
    const railT = (origin: THREE.Vector3, direction: THREE.Vector3, home: THREE.Vector3, dir: THREE.Vector3) => {
      const w = home.clone().sub(origin),
        b = dir.dot(direction),
        denom = 1 - b * b;
      if (denom < 0.02) return null;
      return (b * direction.dot(w) - dir.dot(w)) / denom;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) return;
      const now = performance.now() / 1000;
      if (now < ended - 0.02) return;
      const rec = pick(e.clientX, e.clientY);
      if (!rec) return;
      const dir = new THREE.Vector3(...rec.piece.rail),
        full = dir.length();
      if (full < 1e-6) return;
      const unit = dir.clone().divideScalar(full),
        // The stop sits far enough out to see past it, and still inside the view.
        stop = Math.min(full, diag * 0.85),
        home = new THREE.Vector3(...rec.piece.centre),
        startT = factorOf(rec);
      setRay(e.clientX, e.clientY);
      const aim = railT(ray.ray.origin, ray.ray.direction, home, unit);
      // A press on a part takes it out on its rail; a press anywhere else turns the view.
      controls.enabled = false;
      solo = null;
      drag = { i: rec.piece.i, rec, unit, home, full, stop, t: startT, grab: aim == null ? startT * full : aim - startT * full, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
      showRail(home, home.clone().addScaledVector(unit, stop));
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
    };
    const onDragMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
        drag.moved = true;
        queue = queue.filter((q) => q.i !== drag!.i);
        renderer.domElement.style.cursor = "grabbing";
      }
      setRay(e.clientX, e.clientY);
      const aim = railT(ray.ray.origin, ray.ray.direction, drag.home, drag.unit);
      if (aim == null) return;
      // It cannot be pushed past its seat into the build, or past the stop at the far end.
      const top = drag.stop / drag.full;
      let t = Math.max(0, Math.min(top, (aim - drag.grab) / drag.full));
      // Coming back along the rail, it locks into its seat as soon as it is close.
      const zone = top * 0.14;
      if (t < zone) t = 0;
      else if (t > top - zone) t = top;
      drag.t = t;
      setFactor(drag.rec, t);
      drag.rec.g.updateMatrixWorld(true);
    };
    const onDragEnd = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      cancelDrag();
      if (!d.moved) {
        replay(d.i);
        return;
      }
      // It stays where it was let go, so you can look round it. Slide it back to its seat and it snaps home.
      const t = d.t;
      setFactor(d.rec, t);
      if (t === 0) displaced.delete(d.i);
      else displaced.add(d.i);
      setMoved(displaced.size > 0);
    };
    // Hold Shift and drag to slide the whole view: the model moves with the pointer, left, right, up and down.
    const onPanDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.shiftKey || drag || pan) return;
      e.preventDefault();
      e.stopPropagation();
      pan = { x: e.clientX, y: e.clientY, id: e.pointerId };
      renderer.domElement.style.cursor = "move";
      window.addEventListener("pointermove", onPanMove);
      window.addEventListener("pointerup", onPanEnd);
      window.addEventListener("pointercancel", onPanEnd);
    };
    const onPanMove = (e: PointerEvent) => {
      if (!pan || e.pointerId !== pan.id) return;
      const dx = e.clientX - pan.x,
        dy = e.clientY - pan.y;
      pan.x = e.clientX;
      pan.y = e.clientY;
      // The pace follows how far the camera is from what it looks at, so the model stays under the pointer.
      const k = (2 * camera.position.distanceTo(controls.target) * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, el.clientHeight),
        right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0),
        up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1),
        shift = right.multiplyScalar(-dx * k).add(up.multiplyScalar(dy * k));
      camera.position.add(shift);
      controls.target.add(shift);
      camera.updateMatrixWorld();
    };
    const onPanEnd = (e: PointerEvent) => {
      if (!pan || e.pointerId !== pan.id) return;
      pan = null;
      window.removeEventListener("pointermove", onPanMove);
      window.removeEventListener("pointerup", onPanEnd);
      window.removeEventListener("pointercancel", onPanEnd);
      renderer.domElement.style.cursor = "";
    };
    el.addEventListener("pointerdown", onPanDown, true);
    renderer.domElement.addEventListener("pointerdown", onDown);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000,
        w = el.clientWidth,
        h = el.clientHeight;
      for (const s of queue) {
        if (now < s.start) continue;
        const rec = groups.get(s.i)!;
        if (!rec) continue;
        const t = Math.min(1, (now - s.start) / s.dur),
          k = 1 - ease(t);
        rec.g.visible = true;
        setFactor(rec, k);
      }
      queue = queue.filter((s) => now < s.start + s.dur);
      if (solo) {
        const rec = groups.get(solo.i);
        if (rec && now >= solo.start) {
          const t = Math.min(1, (now - solo.start) / solo.dur),
            k = 1 - ease(t);
          rec.g.visible = true;
          setFactor(rec, k);
        }
        if (now >= solo.start + solo.dur) solo = null;
      }
      for (const m of moves) {
        const rec = groups.get(m.i);
        if (!rec) continue;
        const t = Math.min(1, (now - m.start) / m.dur);
        setFactor(rec, m.from + (m.to - m.from) * ease(t));
      }
      moves = moves.filter((m) => now < m.start + m.dur);
      if (camMove) {
        const t = Math.min(1, (now - camMove.start) / camMove.dur);
        camera.position.lerpVectors(camMove.from, camMove.to, ease(t));
        if (t >= 1) camMove = null;
      }
      const { at: step, playing: on, steps: list, go: move, labels: tagsOn, screwLabels: tagsOnScrews } = live.current;
      const up: { node: HTMLButtonElement; x: number; y: number }[] = [];
      tags.current.forEach((node, i) => {
        const rec = groups.get(i);
        if (!rec) return;
        // While one part is put on again its label shows; otherwise screws can be left unlabelled on their own.
        const show = tagsOn && rec.g.visible && (solo ? solo.i === i : rec.piece.step === step && (tagsOnScrews || !rec.piece.fastener));
        if (!show) {
          node.style.opacity = "0";
          node.style.pointerEvents = "none";
          return;
        }
        v.set(rec.piece.centre[0], rec.piece.centre[1], rec.piece.centre[2]).add(rec.g.position).project(camera);
        const x = (v.x * 0.5 + 0.5) * w,
          y = (-v.y * 0.5 + 0.5) * h,
          seen = v.z < 1 && x > -40 && x < w + 40 && y > -40 && y < h + 40;
        if (!seen) {
          node.style.opacity = "0";
          node.style.pointerEvents = "none";
          return;
        }
        up.push({ node, x, y });
      });
      // Two labels that would land on each other: the lower one steps down, its dot staying on the part.
      up.sort((a, b) => a.y - b.y);
      const took: { x: number; y: number }[] = [];
      for (const t of up) {
        let shift = 0;
        for (let n = 0; n < 4; n++)
          if (took.some((q) => Math.abs(q.x - t.x) < 170 && Math.abs(q.y - (t.y + shift)) < 22)) shift += 22;
          else break;
        took.push({ x: t.x, y: t.y + shift });
        // The whole label moves, so its click area goes with it; the dot moves back to stay on the part.
        const dot = t.node.firstElementChild as HTMLElement | null;
        if (dot) dot.style.transform = shift ? `translateY(${-shift}px)` : "";
        t.node.style.opacity = "1";
        t.node.style.pointerEvents = "auto";
        t.node.style.transform = `translate(${t.x.toFixed(1)}px,${(t.y + shift).toFixed(1)}px) translateY(-50%)`;
      }
      if (on && !solo && !queue.length && now > ended + 0.6) {
        if (step < list.length - 1) {
          if (!advance) {
            advance = 1;
            move(step + 1);
          }
        } else if (!advance) {
          advance = 1;
          setPlaying(false);
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      cancelDrag();
      ro.disconnect();
      el.removeEventListener("pointerdown", onPanDown, true);
      window.removeEventListener("pointermove", onPanMove);
      window.removeEventListener("pointerup", onPanEnd);
      window.removeEventListener("pointercancel", onPanEnd);
      pan = null;
      renderer.domElement.removeEventListener("pointerdown", onDown);
      controls.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      scene.environment?.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [b, shape]);

  useEffect(() => {
    api.current?.begin();
  }, [at, nonce, shape]);

  const fit = steps[at],
    last = at >= steps.length - 1,
    shown = shape.pieces.filter((p) => p.step <= at).sort((p, q) => p.step - q.step || p.order - q.order),
    listed: { name: string; count: number }[] = [];
  for (const p of shown) if (p.step === at && p.label) listed.push({ name: p.name, count: shape.pieces.filter((q) => q.step === at && q.name === p.name).length });
  const play = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (last) go(0);
    setNonce((n) => n + 1);
    setPlaying(true);
  };
  const playWord = playing ? "Pause" : last ? "Play it again" : "Play the build";

  return (
    <div className="u-b3d">
      <div className="u-b3d-main">
        <div className="u-b3d-view">
          <div className="u-b3d-canvas" ref={host} aria-hidden={bad || undefined} />
          {bad && <p className="u-b3d-bad">3D needs WebGL, which this browser has turned off. The pictures under Put it together show every step.</p>}
          {!bad &&
            shown
              .filter((p) => p.label)
              .map((p) => (
                <button
                  key={p.i}
                  type="button"
                  tabIndex={-1}
                  className="u-b3d-tag"
                  ref={(el) => {
                    if (el) tags.current.set(p.i, el);
                    else tags.current.delete(p.i);
                  }}
                  onClick={() => api.current?.replay(p.i)}
                >
                  <i />
                  <span>{p.name}</span>
                </button>
              ))}
          <div className="u-b3d-tools">
            <button type="button" aria-label="Replay this step" data-tip="Replay this step" onClick={() => setNonce((n) => n + 1)}>
              <Glyph d="replay" />
            </button>
            <button type="button" aria-label={playWord} data-tip={playWord} onClick={play}>
              <Glyph d={playing ? "pause" : "play"} />
            </button>
            <button type="button" aria-label="Labels" aria-pressed={labels} data-tip={labels ? "Hide labels" : "Show labels"} onClick={() => setLabels((v) => !v)}>
              <Glyph d="labels" />
            </button>
            <button type="button" aria-label="Screw labels" aria-pressed={screwLabels} data-tip={screwLabels ? "Hide screw labels" : "Show screw labels"} disabled={!labels} onClick={() => setScrewLabels((v) => !v)}>
              <Glyph d="screw" />
            </button>
            <button type="button" aria-label="Flip view" aria-pressed={flipped} data-tip={flipped ? "Turn it back the right way up" : "Flip it over to look underneath"} onClick={() => api.current?.flip()}>
              <Glyph d="flip" />
            </button>
            <button type="button" aria-label="Reset view" data-tip="Reset view" onClick={() => api.current?.fit()}>
              <Glyph d="view" />
            </button>
            {moved && (
              <button type="button" aria-label="Put parts back" data-tip="Put parts back" onClick={() => api.current?.putBack()}>
                <Glyph d="back" />
              </button>
            )}
          </div>
        </div>
        <aside className="u-b3d-side">
          <p className="r-count">
            Step {at + 1} of {steps.length}
          </p>
          <h1>{fit.title}</h1>
          {fit.text && <p>{fit.text}</p>}
          <section className="u-b3d-parts">
            <h2>Fitted in this step</h2>
            <ul>
              {listed.map((q) => (
                <li key={q.name}>
                  <strong>{q.name}</strong>
                  {q.count > 1 ? ` × ${q.count}` : ""}
                </li>
              ))}
            </ul>
          </section>
          <div className="r-turn">
            <button type="button" disabled={!at} onClick={() => go(at - 1)}>
              ← Back
            </button>
            {!last && (
              <button type="button" className="b-go" onClick={() => go(at + 1)}>
                Done. Next
              </button>
            )}
          </div>
        </aside>
      </div>
      <div className="u-b3d-steps" ref={strip} role="group" aria-label="Build steps">
        {steps.map((q, i) => (
          <button key={q.no} type="button" aria-current={i === at ? "step" : undefined} data-done={i < at || undefined} onClick={() => go(i)}>
            <small>{i + 1}</small>
            <span>{q.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
