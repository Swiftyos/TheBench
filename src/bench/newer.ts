// A page left open while a newer Bench came out. The files it hadn't fetched yet are gone from the server, so it has to start again from the new one, and it should come back to the same place.
const WORDS = "palware.bench.words", ONCE = "palware.bench.renewed", script = (d: ParentNode) => d.querySelector("script[type=module][src]")?.getAttribute("src");
/** What the server has now, with its number if the page says, or null when it's the very one that's open. */
export async function newer(): Promise<{ v?: string } | null> {
  try { const r = await fetch(location.pathname, { cache: "no-store" }); if (!r.ok) return null; const d = new DOMParser().parseFromString(await r.text(), "text/html"), src = script(d); return src && src !== script(document) ? { v: d.querySelector<HTMLMetaElement>('meta[name="bench-version"]')?.content || undefined } : null; } catch { return null; }
}
/** While the Bench itself is being worked on, every file saved would start the page again under whoever's using it, and drop whatever they were driving. So it stays as it was loaded, and `told` hears once that there's something newer. Hot updates wait too, as half of one and half of the other is worse than either. */
export const steady = { waiting: false, told: () => {} };
if (import.meta.hot) { const stay = () => { if (!steady.waiting) { steady.waiting = true; console.info("The Bench's files have changed since this page was loaded. Reload it to see them."); steady.told(); } return new Promise<never>(() => {}); }; import.meta.hot.on("vite:beforeUpdate", stay); import.meta.hot.on("vite:beforeFullReload", (x) => { if (!x.path?.endsWith(".html") || x.path === location.pathname) return stay(); }); }
/** Starts again from the newer one if there is one. `words` are typed back in for whoever was in the middle of something. Not twice in a minute, so a file that's really missing can't send it round in circles. */
export async function renew(words = leaving.words()): Promise<boolean> {
  try { if (Date.now() - Number(sessionStorage.getItem(ONCE)) < 60000 || !(steady.waiting || (await newer()))) return false; sessionStorage.setItem(ONCE, String(Date.now())); } catch { return false; } go(words); return true;
}
/** Loads the page again. The browser keeps the place, and this keeps the words. */
export function go(words = leaving.words()) { try { if (words) sessionStorage.setItem(WORDS, words); } catch { /* they'll have to type them again */ } location.reload(); }
/** What somebody was in the middle of asking for. Whoever knows puts it here. */
export const leaving = { words: () => "" };
/** The words from before, once. */
export function typed(): string { try { const w = sessionStorage.getItem(WORDS) ?? ""; sessionStorage.removeItem(WORDS); return w; } catch { return ""; } }
