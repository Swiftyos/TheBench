// What the Mac app can do that a page in a browser can't. `desk()` gives it, or null in an ordinary browser, and a page that asks should work the same without it.
// Only the app's own two pages can reach any of this. The app answers these addresses itself, for its own views, so they aren't on the network. desktop/src/desk.rs is the other side.
import { sanitize, type Spec } from "../spec";
import type { RadioPlan } from "../radio/plan";
import type { ChipPlan } from "../studio/chips";
import { sanitizeChip, sanitizePlan, sanitizeRadio } from "../studio/keep";
import type { Plan } from "../studio/plan";
import { ask } from "./ask";
import type { Mind } from "./news";

/** A machine, a chip, a radio or a gadget, put the way the page's own list puts it. */
export type Design = { plan: Plan; chip?: undefined; spec?: undefined; radio?: undefined } | { chip: ChipPlan; plan?: undefined; spec?: undefined; radio?: undefined } | { radio: RadioPlan; plan?: undefined; spec?: undefined; chip?: undefined } | { spec: Spec; plan?: undefined; chip?: undefined; radio?: undefined };
/** What was designed, whichever of the four it is. */
export const inside = (d: Design): Plan | ChipPlan | RadioPlan | Spec => (d.plan ?? d.chip ?? d.radio ?? d.spec)!;
/** A design in the person's own folder. Machines and chips are the same files the AI tools use. */
export type Filed = { id: string; /** When it last changed, in milliseconds. */ at: number; /** A small picture, as a data: address. */ pic?: string } & Design;
/** What goes in a folder, by name. Names may have folders in them. */
export type Files = Record<string, Uint8Array | string>;
export type Desk = {
  about(): Promise<{ version: string; /** Where files go unless somebody chose otherwise. */ folder: string }>;
  /** Asks the person for a folder. Null if they'd rather not. */ choose(): Promise<string | null>;
  /** Puts files in a new folder of their own, never over anything, and gives its path. Names may have folders in them. `folder` is one that `choose` gave. */ save(name: string, files: Files, folder?: string): Promise<string>;
  /** Shows something the app saved, in Finder. */ reveal(path: string): Promise<void>;
  /** Opens the panel in the top bar where it says how to connect an AI app. */ connect(): Promise<void>;
  /** A newer version of the app. It's fetched and checked by itself; `offer` asks the person whether to put it in now. */
  update: { /** The version that's waiting, or nothing. */ now(): Promise<string>; offer(): Promise<void>; changed(f: () => void): () => void };
  /** The tools they've ticked, as the page keeps them, in a file beside the designs. The AI tools read the same one. */ tools: { read(): Promise<string>; write(text: string): Promise<void> };
  /** The model on this Mac. src/bench/desk/model.tsx shows all of this, so a page only has to put that somewhere. */
  model: { now(): Promise<Mind>; /** Looks again at what's running and what could be started. */ look(): Promise<Mind>; /** Starts the best one there is, or the one that's named, and answers at once. */ start(id?: string): Promise<Mind>; stop(): Promise<Mind>; /** Shows the folder a file can go in, in Finder. */ folder(): Promise<void>; /** Calls this whenever something about it changes. Gives back a way to stop. */ changed(f: () => void): () => void };
  designs: {
    /** Newest first. Whatever isn't a design is left out. */ list(most?: number): Promise<Filed[]>;
    /** `fresh` says that nothing should be there yet. If something is, and it can't be read, it's moved aside instead of being written over. */ write(id: string, d: Design, fresh?: boolean): Promise<void>; /** Keeps its picture, which has to be a PNG. */ picture(id: string, png: Uint8Array): Promise<void>; /** Puts it in the Trash. */ remove(id: string): Promise<void>;
    /** Calls this when a connected AI, or anything else, has changed the files, with the ids of the page's own designs that were changed or taken away. Whoever listens should read the list again, with `load(localStorage)`. Gives back a way to stop. */ changed(f: (ids: string[]) => void): () => void;
  };
};
const said = async (r: Promise<Response>) => (await r).text(), done = async (r: Promise<Response>) => void (await r);
export const watching = new Set<(ids: string[]) => void>(), minding = new Set<() => void>(), updating = new Set<() => void>();
const mind = async (verb: string, body = {}): Promise<Mind> => { const r = await (await ask(`panel/mind/${verb}`, {}, JSON.stringify(body))).json(); if (r.error) throw new Error(r.error); return r; };
/** Reads one file. The tools keep a chip or a radio where a machine's plan goes. */
export function read(text: string): Design | null { const o = JSON.parse(text); if (o?.plan?.radio) { const radio = sanitizeRadio(o.plan); return radio && { radio }; } const plan = o?.plan?.chip ? null : sanitizePlan(o?.plan), chip = o?.plan?.chip ? sanitizeChip(o.plan) : null; return plan ? { plan } : chip ? { chip } : o?.spec?.v === 1 ? { spec: sanitize(o.spec) } : null; }
/** A name for a new design's file: short, plain, and not taken. The tools name theirs the same way. */
export function fresh(name: string, taken: (id: string) => boolean): string { const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "") || "design"; let id = base; for (let n = 2; taken(id); n++) id = `${base}-${n}`; return id; }
const bridge: Desk = {
  about: async () => (await ask("about")).json(), choose: async () => (await said(ask("choose"))) || null, reveal: (path) => done(ask("reveal", { path })), connect: () => done(ask("connect")),
  update: { now: () => said(ask("update")), offer: () => done(ask("update/offer")), changed: (f) => { updating.add(f); return () => void updating.delete(f); } },
  model: { now: () => mind("now"), look: () => mind("look"), start: (id) => mind("start", { id }), stop: () => mind("stop"), folder: () => done(ask("mind/folder")), changed: (f) => { minding.add(f); return () => void minding.delete(f); } },
  tools: { read: () => said(ask("tools")), write: (text) => done(ask("tools/put", {}, text)) },
  async save(name, files, folder = "") { const to = await said(ask("save/new", { name, in: folder })); for (const [file, d] of Object.entries(files)) await ask("save/file", { in: to, name: file }, d); return to; },
  designs: {
    list: async (most = 200) => (await said(ask("designs", { most: String(most) }))).split("\x1e").flatMap((r): Filed[] => { const [id, at, pic, text] = r.split("\x1f"); if (!text) return []; try { const d = read(text); return d ? [{ id, at: Number(at), ...d, ...(pic ? { pic: `data:image/jpeg;base64,${pic}` } : {}) }] : []; } catch { return []; } }),
    write: (id, d, fresh) => done(ask("design/put", { id, ...(fresh ? { fresh: "1" } : {}) }, JSON.stringify({ v: 1, id, at: new Date().toISOString(), ...(d.spec ? { spec: d.spec } : { plan: inside(d) }) }, null, 1))), picture: (id, png) => done(ask("design/pic", { id }, png)), remove: (id) => done(ask("design/gone", { id })),
    changed: (f) => { watching.add(f); return () => void watching.delete(f); },
  },
};
export const desk = (): Desk | null => (globalThis.location?.protocol === "app:" ? bridge : null);
/** For a "Save to a folder" button on a finished kit. Asks where, unpacks the kit there into a new folder of its own, and gives that folder's path, or null if the person changed their mind. `kit` is the zip as it is, or files by name. A browser can't do this, so the button only makes sense when `desk()` isn't null. */
export async function saveKit(name: string, kit: Uint8Array | Files): Promise<string | null> { const d = desk(), to = d && (await d.choose()); if (!to) return null; const files = kit instanceof Uint8Array ? (await import("fflate")).unzipSync(kit, { filter: (f) => !f.name.endsWith("/") }) : kit; return d.save(name, files, to); }
/** For a "Show in Finder" button after that, with the path it gave. */
export const showKit = async (path: string): Promise<void> => desk()?.reveal(path);
