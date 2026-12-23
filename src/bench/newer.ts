// A page left open while a newer Bench came out. The files it hadn't fetched yet are gone from the server, so it has to start again from the new one, and it should come back to the same place.
const WORDS = "palware.bench.words", ONCE = "palware.bench.renewed", script = (d: ParentNode) => d.querySelector("script[type=module][src]")?.getAttribute("src");
/** What the server has now, with its number if the page says, or null when it's the very one that's open. */
export async function newer(): Promise<{ v?: string } | null> {
  try { const r = await fetch(location.pathname, { cache: "no-store" }); if (!r.ok) return null; const d = new DOMParser().parseFromString(await r.text(), "text/html"), src = script(d); return src && src !== script(document) ? { v: d.querySelector<HTMLMetaElement>('meta[name="bench-version"]')?.content || undefined } : null; } catch { return null; }
}
/** Starts again from the newer one if there is one. `words` are typed back in for whoever was in the middle of something. Not twice in a minute, so a file that's really missing can't send it round in circles. */
export async function renew(words = leaving.words()): Promise<boolean> {
  try { if (Date.now() - Number(sessionStorage.getItem(ONCE)) < 60000 || !(await newer())) return false; sessionStorage.setItem(ONCE, String(Date.now())); } catch { return false; } go(words); return true;
}
/** Loads the page again. The browser keeps the place, and this keeps the words. */
export function go(words = leaving.words()) { try { if (words) sessionStorage.setItem(WORDS, words); } catch { /* they'll have to type them again */ } location.reload(); }
/** What somebody was in the middle of asking for. Whoever knows puts it here. */
export const leaving = { words: () => "" };
/** The words from before, once. */
export function typed(): string { try { const w = sessionStorage.getItem(WORDS) ?? ""; sessionStorage.removeItem(WORDS); return w; } catch { return ""; } }
