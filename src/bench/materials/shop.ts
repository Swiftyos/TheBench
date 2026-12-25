// What their workshop lets them make: their tools, and whether a design may need more than they have.
import type { ToolId } from "./tools";
import { TOOLS, TOOL_IDS } from "./tools";
import { roomTools, type Inventory } from "./owned";
import type { Real } from "./real";

/** `mine` uses only what they have. `open` picks the best way and says what they would need. */
export type ShopMode = "mine" | "open";
export type Shop = { mode: ShopMode; tools: ToolId[] };
export type ShopNeed = { id: ToolId; name: string; price: number; why: string; for: string[]; instead?: ToolId[] };

const clean = (tools: readonly ToolId[]) => TOOL_IDS.filter((t) => tools.includes(t));
export const shopOf = (mode: unknown, tools: readonly ToolId[]): Shop => ({ mode: mode === "open" ? "open" : "mine", tools: clean(tools) });
/** What they have, for designing with. */
export const shopFrom = (inventory: Inventory, mode: ShopMode): Shop => shopOf(mode, roomTools(inventory));

/** The tools the chosen ways of making these pieces would need, in the order they first come up. */
export function needsFor(parts: readonly (Real | null)[]): ShopNeed[] {
  const out = new Map<ToolId, ShopNeed>();
  for (const r of parts) {
    if (!r || r.can.can === "yes") continue;
    const missing = r.can.get.length ? r.can.get : r.can.with.filter((id) => !TOOLS[id]);
    for (const id of missing) {
      const had = out.get(id);
      if (had) {
        if (!had.for.includes(r.name)) had.for.push(r.name);
        continue;
      }
      const t = TOOLS[id];
      out.set(id, { id, name: t.name, price: t.price, why: r.can.why, for: [r.name], ...(r.can.with.length ? { instead: r.can.with } : {}) });
    }
  }
  return [...out.values()];
}
