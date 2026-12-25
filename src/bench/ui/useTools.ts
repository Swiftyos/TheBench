// The tools someone has, shared by the Materials library and their workshop.
import { useSyncExternalStore } from "react";
import type { ToolId } from "../materials";
import { loadTools, storeTools } from "../materials/workshop";

let mine: ToolId[] | null = null;
const ears = new Set<() => void>(),
  own = () => (mine ??= loadTools(localStorage)),
  hear = (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  };
/** The tools they have, kept in this browser, and told to every screen that shows them. */
export const useTools = (): [ToolId[], (to: ToolId[]) => void] => [
  useSyncExternalStore(hear, own),
  (to) => {
    mine = to;
    storeTools(to, localStorage);
    ears.forEach((f) => f());
  },
];
