// What somebody has chosen on the settings page, for whoever needs to hear when it changes.
import { useSyncExternalStore } from "react";
import { loadSetup, PLAIN, type Setup, storeSetup } from "../control/deck";
import { graphics } from "../look/quality";

let mine: Setup | null = null;
const ears = new Set<() => void>();
const hear = (f: () => void) => {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
};
/** The keys, buttons and sticks somebody has set. */
export const setupNow = (): Setup => (mine ??= typeof localStorage === "undefined" ? PLAIN : loadSetup(localStorage));
export function changeSetup(to: Setup) {
  mine = to;
  storeSetup(to, localStorage);
  for (const f of ears) f();
}
export const useSetup = () => useSyncExternalStore(hear, setupNow);
export const useGraphics = () => {
  useSyncExternalStore(graphics.hear, () => graphics.now);
  return graphics;
};

export type Page = "graphics" | "controls";
const ASK = "bench:settings";
/** Opens the settings from anywhere. */
export const openSettings = (at: Page) => dispatchEvent(new CustomEvent<Page>(ASK, { detail: at }));
export function onSettings(f: (at: Page) => void) {
  const go = (x: Event) => f((x as CustomEvent<Page>).detail);
  addEventListener(ASK, go);
  return () => removeEventListener(ASK, go);
}

/** The first gamepad or radio that's plugged in. A browser only shows it once something on it has been pressed. */
export const plugged = (): Gamepad | null => (typeof navigator === "undefined" || !navigator.getGamepads ? null : (navigator.getGamepads().find((p) => p?.connected && p.axes.length > 1) ?? null));
/** Its name without the numbers browsers put after it. */
export const padName = (p: { id: string }) =>
  p.id
    .replace(/\s*\(.*$/, "")
    .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "")
    .trim() || "A controller";
