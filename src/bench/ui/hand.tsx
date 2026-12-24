// Handing over a finished kit. A browser saves it as one zip. The Mac app asks for a folder, unpacks it there and can show it in Finder.
import { desk, saveKit, showKit } from "../desk/desk";
import { save } from "../kit";
import { slug } from "../spec";
import { say } from "../studio/plan";

export type Handed = { ok: boolean; says: string; /** The folder it went into, in the Mac app. */ at?: string };
/** What the button says, before anything's packed. */
export const taking = (): string => (desk() ? "Save to a folder" : "Download the kit");
/** Null if they were asked for a folder and changed their mind. `first` is the file to open first. */
export async function handOver(name: string, zip: Uint8Array, first: string): Promise<Handed | null> {
  if (desk()) { const at = await saveKit(name, zip); return at ? { ok: true, says: `Saved in ${at.split("/").slice(-2).join("/")}. Open ${first} first.`, at } : null; }
  const file = `${slug(name)}-kit.zip`; save(new Blob([zip as BlobPart], { type: "application/zip" }), file); return { ok: true, says: `Saved ${file}, ${say(zip.length / 1e6, "MB")}. Open ${first} first.` };
}
/** The same for an aircraft folder, which goes straight into X-Plane. */
export async function handCraft(name: string, zip: Uint8Array): Promise<Handed | null> {
  if (desk()) { const at = await saveKit(`${name} for X-Plane`, zip); return at ? { ok: true, says: `Saved in ${at.split("/").slice(-2).join("/")}.`, at } : null; }
  const file = `${slug(name)}-xplane.zip`; save(new Blob([zip as BlobPart], { type: "application/zip" }), file); return { ok: true, says: `Saved ${file}, ${say(zip.length / 1e6, "MB")}. Unzip it first.` };
}
export const unpacked = (x: unknown): Handed => ({ ok: false, says: `The kit couldn't be packed. ${x instanceof Error ? x.message : ""}` });
export function Said({ it }: { it: Handed | null }) { return it && <p className={it.ok ? "u-said" : "u-note"} role="status">{it.says}{it.at && <button className="u-quiet" onClick={() => void showKit(it.at!)}>Show in Finder</button>}</p>; }
