// What can go to X-Plane, and what its folder is called. Kept apart from the exporter so a page can ask without loading it.
import type { Machine } from "../model";

const WORKS = ["drone", "plane", "jet", "vtol", "heli", "craft"],
  MOST = 8;
/** How X-Plane should treat it. An aircraft worked out from its job can come out as any of these. */
export function flies(m: Machine): "drone" | "plane" | "jet" | "vtol" | "heli" {
  if (m.family !== "craft") return m.family as "plane";
  const p = m.powered,
    up = p ? p.spinners.filter((d) => d.use === "lift").length : m.rotors.filter((r) => Math.abs(r.axis[2]) > 0.8).length,
    wing = !!m.surfaces?.some(({ s }) => !s.tail && !s.fin);
  if (up > 2) return wing ? "vtol" : "drone";
  if (up || m.rotors.some((r) => r.coll !== undefined)) return "heli";
  return p?.kind === "jet" ? "jet" : "plane";
}
/** Why this one can't go to X-Plane, or nothing if it can. */
export function grounded(m: Machine): string | null {
  if (m.family === "rocket" || m.family === "launcher") return "X-Plane flies aircraft, and this is a rocket.";
  if (m.family === "jetpack") return "X-Plane has no way to fly a jetpack.";
  if (!WORKS.includes(m.family)) return "Only drones, planes, jets and helicopters can go to X-Plane.";
  const p = m.powered;
  if (p?.spinners.some((d) => d.use === "both")) return "The Bench can't set up rotors that tilt for X-Plane yet.";
  if (p?.layout === "tandem" || p?.layout === "coaxial") return "The Bench can't set up a helicopter with two lifting rotors for X-Plane yet.";
  const n = Math.max(m.rotors.length, p?.spinners.length ?? 0, p?.n ?? 0);
  if (n > MOST) return `X-Plane takes ${MOST} engines at most, and this has ${n}.`;
  return null;
}
/** A name that's safe as a folder on any computer, and in a kit, where no file has a space in its name. */
export const folderOf = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w .-]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 40)
    .trim()
    .replace(/ /g, "-") || "Aircraft";
/** Every file that goes in the folder, known before any of them is made. */
export const filesOf = (folder: string) => [`${folder}.acf`, `${folder}_cockpit.obj`, "cockpit.png", "cockpit_LIT.png", "cockpit/-PANELS-/Panel_General.png", `${folder}_icon11.png`, `${folder}_icon11_thumb.png`, "objects/aircraft.obj", "objects/aircraft.png", "README.txt"];
