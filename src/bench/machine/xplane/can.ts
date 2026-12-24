// What can go to X-Plane, and what its folder is called. Kept apart from the exporter so a page can ask without loading it.
import type { Machine } from "../model";

const WORKS = ["drone", "plane", "jet", "vtol", "heli"], MOST = 8;
/** Why this one can't go to X-Plane, or nothing if it can. */
export function grounded(m: Machine): string | null {
  if (m.family === "rocket" || m.family === "launcher") return "X-Plane flies aircraft, and this is a rocket."; if (m.family === "jetpack") return "X-Plane has no way to fly a jetpack.";
  if (!WORKS.includes(m.family)) return "Only drones, planes, jets and helicopters can go to X-Plane."; if (m.rotors.length > MOST) return `X-Plane takes ${MOST} engines at most, and this has ${m.rotors.length}.`; return null;
}
/** A name that's safe as a folder on any computer, and in a kit, where no file has a space in its name. */
export const folderOf = (name: string) => name.normalize("NFKD").replace(/[^\w .-]+/g, "").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 40).trim().replace(/ /g, "-") || "Aircraft";
/** Every file that goes in the folder, known before any of them is made. */
export const filesOf = (folder: string) => [`${folder}.acf`, `${folder}_cockpit.obj`, "cockpit.png", "cockpit_LIT.png", "cockpit/-PANELS-/Panel_General.png", `${folder}_icon11.png`, `${folder}_icon11_thumb.png`, "objects/aircraft.obj", "objects/aircraft.png", "README.txt"];
