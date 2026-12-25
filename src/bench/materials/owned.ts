// The person's workshop: every tool they have, down to its make and model, and the odd tool that isn't on the list.
import { TOOLS, TOOL_IDS, type Tool, type ToolId } from "./tools";
import { loadTools } from "./workshop";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Where the workshop is kept, beside the ticks. The ticks are still the list the Bench designs with. */
export const INVENTORY = "palware.bench.workshop";

/** The group their own tools go in, when they aren't like any on the list. */
export const OWN = "Your own";

export type KindName = Tool["kind"] | typeof OWN;

/** A tool they have: one from the list, maybe with its make and model, or one of their own, maybe most like one on the list. */
export type Owned = { id: ToolId; model?: string } | { name: string; model?: string; like?: ToolId };

export type Inventory = { v: 1; items: Owned[] };

/** The tools most home workshops reach for first, in order. */
export const RECOMMENDED: readonly ToolId[] = ["drill", "tape", "handsaw", "clamps", "screwdrivers", "printer", "jigsaw", "sander", "grinder", "multimeter", "solderingiron", "hotglue"];

/** Recommended tools they don't already have covered. */
export const recommendedTools = (inventory: Inventory, most = 8): ToolId[] => {
  const have = new Set(roomTools(inventory));
  return RECOMMENDED.filter((id) => !have.has(id)).slice(0, most);
};

export const isListed = (x: Owned): x is { id: ToolId; model?: string } => "id" in x;

export const ownedName = (x: Owned) => (isListed(x) ? TOOLS[x.id].name : x.name);

export const ownedKind = (x: Owned): KindName => (isListed(x) ? TOOLS[x.id].kind : x.like ? TOOLS[x.like].kind : OWN);

/** What the Bench designs with: every listed tool they have, and their own ones that are most like one. */
export const roomTools = (inventory: Inventory): ToolId[] => {
  const have = new Set<ToolId>();
  for (const x of inventory.items) {
    if (isListed(x)) have.add(x.id);
    else if (x.like) have.add(x.like);
  }
  return TOOL_IDS.filter((t) => have.has(t));
};

/** Plain words only: no control characters, one space between them, and no longer than it needs to be. */
const clean = (x: unknown, most: number) => {
    if (typeof x !== "string") return "";
    let out = "";
    for (const c of x) {
      const n = c.codePointAt(0)!;
      out += n < 32 || n === 127 ? " " : c;
    }
    return out.replace(/\s+/g, " ").trim().slice(0, most);
  },
  listed = (x: unknown): x is ToolId => typeof x === "string" && Object.hasOwn(TOOLS, x);

/** Whatever came back from the browser, kept only if it reads as a workshop. */
export function cleanInventory(raw: unknown): Inventory | undefined {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.items)) return undefined;
  const items: Owned[] = [],
    seen = new Set<string>();
  for (const q of r.items.slice(0, 200)) {
    if (!q || typeof q !== "object") continue;
    const x = q as Record<string, unknown>,
      model = clean(x.model, 80);
    if (listed(x.id)) {
      if (seen.has(x.id)) continue;
      seen.add(x.id);
      items.push({ id: x.id, ...(model ? { model } : {}) });
      continue;
    }
    const name = clean(x.name, 60);
    if (!name) continue;
    const like = listed(x.like) ? x.like : undefined;
    items.push({ name, ...(model ? { model } : {}), ...(like ? { like } : {}) });
  }
  return { v: 1, items };
}

/** The workshop as it was kept. Without one, it's the tools they've ticked, each with no make or model. */
export function loadInventory(store: Pick<Storage, "getItem">, tools?: readonly ToolId[]): Inventory {
  try {
    const raw = store.getItem(INVENTORY);
    if (raw) {
      const r = cleanInventory(JSON.parse(raw));
      if (r) return r;
    }
  } catch {
    /* a private window, or something edited into nonsense */
  }
  return { v: 1, items: (tools ?? loadTools(store)).map((id) => ({ id })) };
}

/** False if this browser won't keep it. The ticks still go through storeTools(roomTools(inventory), store). */
export function storeInventory(inventory: Inventory, to: Store): boolean {
  try {
    to.setItem(INVENTORY, JSON.stringify(inventory));
    return true;
  } catch {
    return false;
  }
}

export const withTool = (inventory: Inventory, id: ToolId): Inventory => (inventory.items.some((x) => isListed(x) && x.id === id) ? inventory : { ...inventory, items: [...inventory.items, { id }] });

export const withoutTool = (inventory: Inventory, at: number): Inventory => ({ ...inventory, items: inventory.items.filter((_, i) => i !== at) });

/** Sets or clears a tool's make and model. */
export function withModel(inventory: Inventory, at: number, model: string): Inventory {
  const x = inventory.items[at],
    m = clean(model, 80);
  if (!x) return inventory;
  const next: Owned = isListed(x) ? { id: x.id, ...(m ? { model: m } : {}) } : { name: x.name, ...(m ? { model: m } : {}), ...(x.like ? { like: x.like } : {}) };
  return { ...inventory, items: inventory.items.map((q, i) => (i === at ? next : q)) };
}

/** Says what one of their own tools is most like, so the Bench can count it. */
export function withLike(inventory: Inventory, at: number, like: ToolId | undefined): Inventory {
  const x = inventory.items[at];
  if (!x || isListed(x)) return inventory;
  const next: Owned = { name: x.name, ...(x.model ? { model: x.model } : {}), ...(like ? { like } : {}) };
  return { ...inventory, items: inventory.items.map((q, i) => (i === at ? next : q)) };
}

/** A tool that isn't on the list, by its own name. */
export function addOwn(inventory: Inventory, name: string, model?: string, like?: ToolId): Inventory {
  const n = clean(name, 60),
    m = clean(model, 80);
  if (!n) return inventory;
  return { ...inventory, items: [...inventory.items, { name: n, ...(m ? { model: m } : {}), ...(like ? { like } : {}) }] };
}

/** The listed tools that match what they typed, by name, kind, what it does, or a make and model one was priced as. The closest first. */
export function searchTools(words: string): ToolId[] {
  const want = words.toLowerCase().split(/\s+/).filter(Boolean);
  if (!want.length) return [];
  const score = (id: ToolId): number => {
    const t = TOOLS[id],
      name = t.name.toLowerCase(),
      eg = t.eg.toLowerCase(),
      hay = name + " " + t.kind.toLowerCase() + " " + t.does.toLowerCase() + " " + eg + " " + t.shop.toLowerCase();
    let n = 0;
    for (const w of want) {
      if (!hay.includes(w)) return 0;
      n += name.startsWith(w) ? 3 : name.includes(w) ? 2 : eg.includes(w) ? 1.5 : 1;
    }
    return n;
  };
  return TOOL_IDS.map((id) => ({ id, n: score(id) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || TOOL_IDS.indexOf(a.id) - TOOL_IDS.indexOf(b.id))
    .map((x) => x.id);
}
