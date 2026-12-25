// Designs as files in the person's own folder, one each, with a picture beside it. The page, the top-bar panel and every connected model read the same ones.
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import type { ToolId } from "../materials/tools";
import { readTools } from "../materials/workshop";
import { isShop, type ShopPlan } from "../shop/plan";
import { sanitizeChip, sanitizePlan, sanitizeRadio } from "../studio/keep";
import type { Store } from "../studio/tools";
import { home } from "./links";

const NAME = /^[a-z0-9][a-z0-9-]{0,40}$/, /** The longest a design's file may be, the same as in desktop/src/desk.rs. One that was worked out from its jobs carries every printed part's shape with it. */ LONGEST = 3 << 20;
export function disk(dir = join(home(), "designs")): Store {
  const at = (id: string, end = "json") => join(dir, `${id}.${end}`), put = (path: string, d: string | Uint8Array) => { const part = `${path}.${randomBytes(4).toString("hex")}`; writeFileSync(part, d, { mode: 0o600, flag: "wx" }); renameSync(part, path); };
  const read = (id: string) => { if (!NAME.test(id)) return null; try { const raw = readFileSync(at(id), "utf8"); if (raw.length > LONGEST) return null; const { plan } = JSON.parse(raw) as { plan?: { chip?: unknown; radio?: unknown } | ShopPlan }; if (isShop(plan)) return plan; const other = plan as { chip?: unknown; radio?: unknown } | null | undefined; return other?.radio ? sanitizeRadio(other) : other?.chip ? sanitizeChip(other) : sanitizePlan(plan); } catch { return null; } };
  return {
    read, list() { let names: string[]; try { names = readdirSync(dir).filter((n) => n.endsWith(".json") && NAME.test(n.slice(0, -5))); } catch { return []; } return names.map((n) => ({ id: n.slice(0, -5), at: statSync(join(dir, n)).mtime.toISOString() })).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200).flatMap((x) => { const p = read(x.id); return p ? [{ ...x, name: p.name, says: p.ask }] : []; }); },
    write(id, plan, picture) { if (!NAME.test(id)) throw new Error(`"${id}" can't be a file name.`); mkdirSync(dir, { recursive: true, mode: 0o700 }); put(at(id), JSON.stringify({ v: 1, id, at: new Date().toISOString(), plan }, null, 1)); if (picture) try { put(at(id, "png"), picture()); } catch { /* a design without its picture is still a design */ } },
  };
}
/** The tools the person has ticked in the app, so that an AI model designs what they can really make. The app keeps them in a file beside the designs. Undefined if they haven't ticked any. */
export function shed(dir = home()): ToolId[] | undefined { try { return readTools(readFileSync(join(dir, "workshop.json"), "utf8")); } catch { return undefined; } }
/** Puts a design's files in a folder of its own, inside the person's home and never over something that's already there. */
export function save(name: string, files: Record<string, Uint8Array>, folder = join(homedir(), "Documents", "Bench")): string {
  const root = resolve(folder.replace(/^~(?=\/|$)/, homedir())), inside = relative(homedir(), root); if (!inside || inside.startsWith("..") || isAbsolute(inside) || inside.split(/[\\/]/).some((x) => x.startsWith(".") || x === "Library")) throw new Error("Files can only go in a normal folder inside your home folder.");
  const base = name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 40) || "Design"; mkdirSync(root, { recursive: true }); let to = ""; for (let n = 1; n < 1000; n++) { to = join(root, n > 1 ? `${base} ${n}` : base); try { mkdirSync(to); break; } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; } }
  for (const [path, d] of Object.entries(files)) { const full = resolve(to, path), where = relative(to, full); if (!where || where.startsWith("..") || isAbsolute(where)) throw new Error(`"${path}" can't be a file name.`); mkdirSync(join(full, ".."), { recursive: true }); writeFileSync(full, d, { flag: "wx" }); } return to;
}
