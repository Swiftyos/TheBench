// The list of things you're making. It lives in this browser and nowhere else. A gadget is kept as a recipe, a machine as a plan, a chip or a radio as its settings.
import { STARTERS } from "./design";
import type { RadioPlan } from "./radio/plan";
import { isShop, type ShopPlan } from "./shop/plan";
import { sameShop, sanitizeShop } from "./shop/sanitize";
import type { ChipPlan } from "./studio/chips";
import { sameChip, samePlan, sameRadio, sanitizeChip, sanitizePlan, sanitizeRadio } from "./studio/keep";
import { labelled } from "./studio/names";
import type { Plan } from "./studio/plan";
import { encodeSpec, sanitize, slug, type Spec } from "./spec";

/** `pic` is a small picture of exactly this design. It's dropped when the design changes and drawn again when it's next needed. */
export type Project = { id: string; at: number; pic?: string } & ({ spec: Spec; plan?: undefined; chip?: undefined; radio?: undefined; shop?: undefined } | { plan: Plan; spec?: undefined; chip?: undefined; radio?: undefined; shop?: undefined } | { chip: ChipPlan; spec?: undefined; plan?: undefined; radio?: undefined; shop?: undefined } | { radio: RadioPlan; spec?: undefined; plan?: undefined; chip?: undefined; shop?: undefined } | { shop: ShopPlan; spec?: undefined; plan?: undefined; chip?: undefined; radio?: undefined });
export type Ready = { id: string; ask: string; spec: Spec };
type Store = Pick<Storage, "getItem" | "setItem">;
/** Where the list is kept. */
export const KEY = "palware.bench.2";
const OLD = "palware.bench.1", MOST = 200;

/** Designs that come with the Bench. Open one and it stays as it is until you change something; then it's yours. */
export const READY: Ready[] = STARTERS.map((s) => ({ id: "ready:" + slug(s.spec.name), ask: s.ask, spec: s.spec }));
export const isReady = (id: string | null) => !!id?.startsWith("ready:");
export const same = (a: Spec, b: Spec) => encodeSpec(a) === encodeSpec(b);
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export const project = (spec: Spec, at = Date.now()): Project & { spec: Spec } => ({ id: uid(), spec, at });
export const machine = (plan: Plan, at = Date.now()): Project & { plan: Plan } => ({ id: uid(), plan, at });
export const chip = (c: ChipPlan, at = Date.now()): Project & { chip: ChipPlan } => ({ id: uid(), chip: c, at });
export const radio = (r: RadioPlan, at = Date.now()): Project & { radio: RadioPlan } => ({ id: uid(), radio: r, at });
export const shopPlan = (plan: ShopPlan, at = Date.now()): Project & { shop: ShopPlan } => ({ id: uid(), shop: plan, at });
export const nameOf = (p: Project) => (p.spec ?? p.plan ?? p.chip ?? p.radio ?? p.shop).name;
/** The same design under another name. What's written on the front goes with it, if that was the name. */
export function renamed<T extends { name: string; look: { label: string } }>(x: T, to: string): T { const name = to.replace(/\s+/g, " ").trim().slice(0, 40), was = x.name.toUpperCase(); return !name ? x : { ...x, name, look: { ...x.look, label: x.look.label && was.startsWith(x.look.label) ? labelled(name) : x.look.label } }; }
export const rename = (p: Project, to: string): Project => (p.spec ? { ...p, spec: sanitize(renamed(p.spec, to)) } : p.plan ? { ...p, plan: renamed(p.plan, to) } : p.chip ? { ...p, chip: renamed(p.chip, to) } : p.shop ? { ...p, shop: { ...p.shop, name: to.replace(/\s+/g, " ").trim().slice(0, 80) || p.shop.name } } : { ...p, radio: renamed(p.radio, to) });
/** Another one like it, to try something on without losing the first. */
export function copy(p: Project, all: Project[], at = Date.now()): Project { const base = nameOf(p).replace(/ copy( \d+)?$/, "").slice(0, 32), taken = new Set(all.map(nameOf)); let name = `${base} copy`; for (let n = 2; taken.has(name); n++) name = `${base} copy ${n}`; return { ...rename(p, name), id: uid(), at }; }

export function load(store: Store): Project[] {
  try {
    const raw = JSON.parse(store.getItem(KEY) || "null");
    if (raw) return (Array.isArray(raw.projects) ? raw.projects : []).slice(0, MOST).flatMap((p: any): Project[] => { if (!p || (!p.spec && !p.plan && !p.chip && !p.radio && !p.shop)) return []; const plan = p.plan ? sanitizePlan(p.plan) : null, c = p.chip ? sanitizeChip(p.chip) : null, r = p.radio ? sanitizeRadio(p.radio) : null, s = p.shop && isShop(p.shop) ? sanitizeShop(p.shop) : p.shop ? null : undefined; if ((p.plan && !plan) || (p.chip && !c) || (p.radio && !r) || (p.shop && !s)) return []; return [{ id: typeof p.id === "string" && !isReady(p.id) ? p.id : uid(), ...(plan ? { plan } : c ? { chip: c } : r ? { radio: r } : s ? { shop: s } : { spec: sanitize(p.spec) }), at: Number(p.at) || 0, ...(typeof p.pic === "string" && p.pic.startsWith("data:image/") ? { pic: p.pic } : {}) }]; });
    // Builds from before there was a list. The old copy is left where it was.
    const old = JSON.parse(store.getItem(OLD) || "null");
    if (!old) return [];
    const out: (Project & { spec: Spec })[] = [];
    for (const s of [old.current, ...(Array.isArray(old.saved) ? old.saved : [])].filter(Boolean).slice(0, MOST).map(sanitize)) if (!READY.some((r) => same(r.spec, s)) && !out.some((p) => same(p.spec, s))) out.push(project(s, Date.now() - out.length));
    return out;
  } catch { return []; /* first visit, private window, or a file someone edited */ }
}
/** False if this browser won't keep them. Pictures go first when space runs out: they can be drawn again. */
export function store(projects: Project[], to: Store): boolean {
  for (const list of [projects, projects.map(({ pic: _, ...p }) => p)]) try { to.setItem(KEY, JSON.stringify({ projects: list.slice(0, MOST) })); return true; } catch { /* try smaller */ }
  return false;
}
/** The same for a chip. */
export function rechip(projects: Project[], open: string, next: ChipPlan, pic?: string): { projects: Project[]; open: string } {
  const was = projects.find((p) => p.id === open); if (!was?.chip) { if (!isReady(open)) return { projects, open }; const mine = { ...chip(next), pic }; return { projects: [mine, ...projects], open: mine.id }; }
  if (sameChip(was.chip, next)) return was.chip === next && (was.pic || !pic) ? { projects, open } : { open, projects: projects.map((p) => (p === was ? { ...was, chip: next, pic: pic ?? was.pic } : p)) };
  return { open, projects: [{ id: was.id, chip: next, at: Date.now(), pic }, ...projects.filter((p) => p !== was)] };
}
/** The same for an antenna or a transmitter. */
export function reradio(projects: Project[], open: string, next: RadioPlan, pic?: string): { projects: Project[]; open: string } {
  const was = projects.find((p) => p.id === open); if (!was?.radio) { if (!isReady(open)) return { projects, open }; const mine = { ...radio(next), pic }; return { projects: [mine, ...projects], open: mine.id }; }
  if (sameRadio(was.radio, next)) return was.radio === next && (was.pic || !pic) ? { projects, open } : { open, projects: projects.map((p) => (p === was ? { ...was, radio: next, pic: pic ?? was.pic } : p)) };
  return { open, projects: [{ id: was.id, radio: next, at: Date.now(), pic }, ...projects.filter((p) => p !== was)] };
}
/** The same for a workshop plan: it keeps its place in the list when its settings change. */
export function reshop(projects: Project[], open: string, next: ShopPlan, pic?: string): { projects: Project[]; open: string } {
  const was = projects.find((p) => p.id === open); if (!was?.shop) { if (!isReady(open)) return { projects, open }; const mine = { ...shopPlan(next), pic }; return { projects: [mine, ...projects], open: mine.id }; }
  if (sameShop(was.shop, next)) return was.shop === next && (was.pic || !pic) ? { projects, open } : { open, projects: projects.map((p) => (p === was ? { ...was, pic: pic ?? was.pic } : p)) };
  return { open, projects: [{ id: was.id, shop: next, at: Date.now(), pic }, ...projects.filter((p) => p !== was)] };
}
/** A change to the open project. A ready-made one turns into a project of your own the first time it changes, which the screen that opened it has to notice. */
export function update(projects: Project[], open: string, next: Spec | { plan: Plan; pic?: string }): { projects: Project[]; open: string } {
  const was = projects.find((p) => p.id === open);
  if ("plan" in next) {
    if (!was?.plan) { if (!isReady(open)) return { projects, open }; const mine = { ...machine(next.plan), pic: next.pic }; return { projects: [mine, ...projects], open: mine.id }; }
    // Looking at it again isn't changing it, so it stays where it is in the list and only gets the picture it didn't have.
    if (samePlan(was.plan, next.plan)) return was.plan === next.plan && (was.pic || !next.pic) ? { projects, open } : { open, projects: projects.map((p) => (p === was ? { ...was, plan: next.plan, pic: next.pic ?? was.pic } : p)) };
    return { open, projects: [{ id: was.id, plan: next.plan, at: Date.now(), pic: next.pic }, ...projects.filter((p) => p !== was)] };
  }
  if (isReady(open)) { if (READY.some((r) => r.id === open && same(r.spec, next))) return { projects, open }; const mine = project(next); return { projects: [mine, ...projects], open: mine.id }; }
  if (!was?.spec || was.spec === next) return { projects, open };
  return { open, projects: [{ id: was.id, spec: next, at: Date.now(), pic: same(was.spec, next) ? was.pic : undefined }, ...projects.filter((p) => p !== was)] };
}
export function ago(at: number, now = Date.now()): string {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return !at ? "" : days <= 0 ? "today" : days === 1 ? "yesterday" : days < 14 ? `${days} days ago` : new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
