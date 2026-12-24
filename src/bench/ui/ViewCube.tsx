// The cube in the corner of a CAD tool. It turns as the design does, and each face, edge and corner is a button that looks from there.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { MachineView } from "../machine/view";

type V = [number, number, number];
/** Each face: its name, the way it faces, and which ways are right and down across it, seen from outside. z is up and the front is +x. */
const FACES: [string, V, V, V][] = [["Front", [1, 0, 0], [0, 1, 0], [0, 0, -1]], ["Back", [-1, 0, 0], [0, -1, 0], [0, 0, -1]], ["Left", [0, 1, 0], [-1, 0, 0], [0, 0, -1]], ["Right", [0, -1, 0], [1, 0, 0], [0, 0, -1]], ["Top", [0, 0, 1], [1, 0, 0], [0, -1, 0]], ["Bottom", [0, 0, -1], [1, 0, 0], [0, 1, 0]]];
const AXES: [string, V, string][] = [["X", [1, 0, 0], "#e0735a"], ["Y", [0, 1, 0], "#8fbf6a"], ["Z", [0, 0, 1], "#6a9fe0"]];
/** Where to look from for one of the nine squares on a face: the middle is the face, a side is an edge, and a corner of it is a corner of the cube. */
const dir = (n: V, u: V, v: V, i: number, j: number) => [0, 1, 2].map((k) => n[k] + i * u[k] + j * v[k]) as V;
const named = (d: V) => { const l = [d[2] > 0 ? "top" : d[2] < 0 ? "bottom" : "", d[0] > 0 ? "front" : d[0] < 0 ? "back" : "", d[1] > 0 ? "left" : d[1] < 0 ? "right" : ""].filter(Boolean); return l.join(" ") + (l.length === 1 ? "" : l.length === 2 ? " edge" : " corner"); };

export function ViewCube({ view }: { view: { current: MachineView | null } }) {
  const faces = useRef<(HTMLDivElement | null)[]>([]), axes = useRef<SVGSVGElement>(null), [over, setOver] = useState("");
  // Follows the camera for as long as it's on show.
  useEffect(() => { let frame = 0, was = ""; const m = new THREE.Matrix4(), turn = () => { frame = requestAnimationFrame(turn); const cam = view.current?.camera; if (!cam) return; const now = cam.quaternion.toArray().map((x) => x.toFixed(4)).join(); if (now === was) return; was = now;
    m.makeRotationFromQuaternion(cam.quaternion).invert(); /* The page counts downwards and the camera upwards. */ const on = (v: V) => { const p = new THREE.Vector3(...v).applyMatrix4(m); return [p.x, -p.y, p.z]; };
    FACES.forEach(([, n, u, v], i) => { const el = faces.current[i]; if (el) el.style.transform = `matrix3d(${[on(u), on(v), on(n)].map((c) => [...c.map((x) => x.toFixed(5)), 0].join()).join()},0,0,0,1) translateZ(38px)`; });
    // The three ways, from the back bottom corner, as a CAD tool draws them.
    const from = on([-1, -1, -1]); AXES.forEach(([, a], i) => { const g = axes.current?.children[i], to = on(a), x = 70 + from[0] * 40, y = 70 + from[1] * 40, x1 = x + to[0] * 90, y1 = y + to[1] * 90; if (!g) return; const [line, dot, word] = g.children; for (const [k, val] of [["x1", x], ["y1", y], ["x2", x1], ["y2", y1]] as const) line.setAttribute(k, val.toFixed(1)); dot.setAttribute("cx", x1.toFixed(1)); dot.setAttribute("cy", y1.toFixed(1)); word.setAttribute("x", x1.toFixed(1)); word.setAttribute("y", y1.toFixed(1)); }); };
    turn(); return () => cancelAnimationFrame(frame); }, [view]);
  const look = (d: V) => view.current?.turnTo(d[0] || d[1] ? d : [0, -0.001, d[2]]); /* Dead overhead has no way up, so it leans a hair to one side. */
  return <div className="v-cube">
    <svg ref={axes} viewBox="0 0 140 140" aria-hidden="true">{AXES.map(([name, , color]) => <g key={name}><line stroke={color} strokeWidth="2" /><circle r="7.500" fill={color} /><text fill="#14150f" fontSize="10" fontWeight="700" textAnchor="middle" dominantBaseline="central">{name}</text></g>)}</svg>
    <div>{FACES.map(([name, n, u, v], f) => <div key={name} className="v-face" ref={(el) => { faces.current[f] = el; }}>{[-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => { const d = dir(n, u, v, i, j), key = d.join(), says = `Look from the ${named(d)}`; return <button key={`${i},${j}`} className={over === key ? "on" : undefined} tabIndex={i || j ? -1 : 0} aria-label={says} title={says} onPointerEnter={() => setOver(key)} onPointerLeave={() => setOver("")} onClick={() => look(d)} />; }))}<span>{name}</span></div>)}</div>
  </div>;
}
