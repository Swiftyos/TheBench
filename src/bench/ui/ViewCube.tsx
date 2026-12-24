// The cube in the corner of a CAD tool. It turns as the design does, and each face, edge and corner is a button that looks from there.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { MachineView } from "../machine/view";

type V = [number, number, number];
/** Each face: its name, the way it faces, and which ways are right and down across it, seen from outside. z is up and the front is +x. */
const FACES: [string, V, V, V][] = [["Front", [1, 0, 0], [0, 1, 0], [0, 0, -1]], ["Back", [-1, 0, 0], [0, -1, 0], [0, 0, -1]], ["Left", [0, 1, 0], [-1, 0, 0], [0, 0, -1]], ["Right", [0, -1, 0], [1, 0, 0], [0, 0, -1]], ["Top", [0, 0, 1], [1, 0, 0], [0, -1, 0]], ["Bottom", [0, 0, -1], [1, 0, 0], [0, 1, 0]]];
const AXES: [string, V, string][] = [["X", [1, 0, 0], "#c97b60"], ["Y", [0, 1, 0], "#7a9c62"], ["Z", [0, 0, 1], "#6a92c9"]];
/** Where to look from for one of the nine squares on a face: the middle is the face, a side is an edge, and a corner of it is a corner of the cube. */
const dir = (n: V, u: V, v: V, i: number, j: number) => [0, 1, 2].map((k) => n[k] + i * u[k] + j * v[k]) as V;
const named = (d: V) => { const l = [d[2] > 0 ? "top" : d[2] < 0 ? "bottom" : "", d[0] > 0 ? "front" : d[0] < 0 ? "back" : "", d[1] > 0 ? "left" : d[1] < 0 ? "right" : ""].filter(Boolean); return l.join(" ") + (l.length === 1 ? "" : l.length === 2 ? " edge" : " corner"); };

/** Half the cube's width, and how far each axis runs from the corner they start at. */
const H = 36, LONG = 96, MID = 75;
/** A lit patch is rounded on the sides that aren't at the cube's own edge, so the pieces on neighbouring faces join into one shape. */
const round = (i: number, j: number) => [i !== -1 && j !== -1, i !== 1 && j !== -1, i !== 1 && j !== 1, i !== -1 && j !== 1].map((r) => (r ? "7px" : "0")).join(" ");

export function ViewCube({ view }: { view: { current: MachineView | null } }) {
  const faces = useRef<(HTMLDivElement | null)[]>([]), under = useRef<SVGSVGElement>(null), above = useRef<SVGSVGElement>(null), [over, setOver] = useState("");
  // Follows the camera for as long as it's on show.
  useEffect(() => { let frame = 0, was = ""; const m = new THREE.Matrix4(), turn = () => { frame = requestAnimationFrame(turn); const cam = view.current?.camera; if (!cam) return; const now = cam.quaternion.toArray().map((x) => x.toFixed(4)).join(); if (now === was) return; was = now;
    m.makeRotationFromQuaternion(cam.quaternion).invert(); /* The page counts downwards and the camera upwards. */ const on = (v: V) => { const p = new THREE.Vector3(...v).applyMatrix4(m); return [p.x, -p.y, p.z]; };
    FACES.forEach(([, n, u, v], i) => { const el = faces.current[i]; if (!el) return; const way = on(n), lit = Math.max(0, way[0] * -0.35 + way[1] * -0.6 + way[2] * 0.72); el.style.transform = `matrix3d(${[on(u), on(v), way].map((c) => [...c.map((x) => x.toFixed(5)), 0].join()).join()},0,0,0,1) translateZ(${H}px)`; el.style.backgroundColor = `hsl(70 7% ${(80 + 14 * lit).toFixed(1)}%)`; });
    // The three ways run from the back bottom corner. One that's round the back goes under the cube.
    const from = on([-1, -1, -1]); AXES.forEach(([, a], i) => { const to = on(a), x = MID + from[0] * H, y = MID + from[1] * H, x1 = x + to[0] * LONG, y1 = y + to[1] * LONG, seen = [0, 1, 2].some((k) => k !== i && on(AXES[k][1])[2] < -0.001);
      for (const [svg, shows] of [[under.current, !seen], [above.current, seen]] as const) { const g = svg?.children[i] as SVGGElement | undefined; if (!g) continue; g.style.display = shows ? "" : "none"; const [line, dot, word] = g.children; for (const [k, val] of [["x1", x], ["y1", y], ["x2", x1], ["y2", y1]] as const) line.setAttribute(k, val.toFixed(1)); dot.setAttribute("cx", x1.toFixed(1)); dot.setAttribute("cy", y1.toFixed(1)); word.setAttribute("x", x1.toFixed(1)); word.setAttribute("y", y1.toFixed(1)); } }); };
    turn(); return () => cancelAnimationFrame(frame); }, [view]);
  const look = (d: V) => view.current?.turnTo(d[0] || d[1] ? d : [0, -0.001, d[2]]); /* Dead overhead has no way up, so it leans a hair to one side. */
  const lines = (ref: typeof under) => <svg ref={ref} viewBox="0 0 150 150" aria-hidden="true">{AXES.map(([name, , color]) => <g key={name}><line stroke={color} strokeWidth="3" strokeLinecap="round" /><circle r="9.500" fill={color} /><text fill="#fff" fontSize="11" fontWeight="600" textAnchor="middle" dominantBaseline="central">{name}</text></g>)}</svg>;
  return <div className="v-cube">
    {lines(under)}
    <div>{FACES.map(([name, n, u, v], f) => <div key={name} className="v-face" ref={(el) => { faces.current[f] = el; }}>{[-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => { const d = dir(n, u, v, i, j), key = d.join(), says = `Look from the ${named(d)}`; return <button key={`${i},${j}`} className={over === key ? "on" : undefined} style={{ borderRadius: round(i, j) }} tabIndex={i || j ? -1 : 0} aria-label={says} title={says} onPointerEnter={() => setOver(key)} onPointerLeave={() => setOver("")} onClick={() => look(d)} />; }))}<span>{name}</span></div>)}</div>
    {lines(above)}
  </div>;
}
