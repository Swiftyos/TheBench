// Joins the page to the Mac app. The build for the app reads this in front of src/bench/main.tsx. The web version doesn't have it, and it does nothing when the app's page is opened in a browser.
import { encodeSpec } from "../spec";
import { encodeChip, encodePlan, encodeRadio } from "../studio/keep";
import { ask } from "./ask";
import { desk, minding, updating, watching } from "./desk";
import { SHED } from "../materials/workshop";
import { KEY, sync, ticked } from "./sync";

/** A line at the top for a few seconds, with something to press if there's something to do about it. */
function notice(words: string, act?: [string, () => void]) {
  document.querySelector(".d-note")?.remove(); const p = document.createElement("p"), shut = document.createElement("button"); p.className = "u-note d-note"; p.setAttribute("role", "status"); p.style.cssText = "position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:80;margin:0;background:#2d3033;color:#eceae2;box-shadow:0 12px 34px #0007;font:13.5px/1.5 -apple-system,sans-serif;max-width:min(560px,90vw)"; p.append(words); const end = () => p.remove();
  if (act) { const b = document.createElement("button"); b.textContent = act[0]; b.style.cssText = "opacity:1;color:#ceff35;white-space:nowrap"; b.onclick = () => { end(); act[1](); }; p.append(b); } shut.textContent = "×"; shut.setAttribute("aria-label", "Close"); shut.onclick = end; p.append(shut); (document.querySelector("dialog[open]") ?? document.body).append(p); setTimeout(end, 9000);
}
/** The page's picture as a PNG of the size the tools make, and on the same dark ground, whatever kind it came as. */
async function shrink(pic: string): Promise<Uint8Array | null> { const i = new Image(); i.src = pic; await i.decode(); const c = document.createElement("canvas"), k = Math.min(1, 640 / i.width); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext("2d")!; g.fillStyle = "#2a2c2f"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png")); return b && new Uint8Array(await b.arrayBuffer()); }

const d = desk();
if (d) {
  // The heading face is a black one already, and WebKit makes a poor job of thickening it further.
  document.documentElement.style.setProperty("font-synthesis", "none");
  const box = Storage.prototype, get = box.getItem, set = box.setItem, raw = { getItem: (k: string) => get.call(localStorage, k), setItem: (k: string, v: string) => set.call(localStorage, k, v) };
  const s = await sync(d.designs, raw, shrink, (words) => notice(words)), tick = await ticked(d.tools, raw, (words) => notice(words)), ours = (b: Storage, k: string) => k === KEY && b === localStorage; box.getItem = function (k) { return ours(this, k) ? s.getItem() : get.call(this, k); }; box.setItem = function (k, v) { return ours(this, k) ? s.setItem(v) : k === SHED && this === localStorage ? tick(v) : set.call(this, k, v); };
  /** Opens a design the way a shared link does, which is something the page knows how to do. */
  const link = (id: string) => { const f = s.files().get(id); return f && (f.plan ? `#m=${encodePlan(f.plan)}` : f.chip ? `#c=${encodeChip(f.chip)}` : f.radio ? `#r=${encodeRadio(f.radio)}` : `#b=${encodeSpec(f.spec)}`); }, open = (): string | null => history.state?.open ?? null;
  const first = new URLSearchParams(location.hash.slice(1)).get("d"); if (first) history.replaceState(null, "", link(first) ?? "#");
  // The front page is read again when the files have changed, but only while that's what is showing and nothing is going on there. Anywhere else might be in the middle of something, a design that hasn't got a name yet included, so that waits until the person goes back there. A change to the very thing they're looking at is only pointed out.
  let stale = false; const home = () => !!document.querySelector(".u-home"), /** Something that would be lost if the page were loaded again: a design that hasn't got a name yet, or a change to one. A check would only start over. */ making = () => (!open() && !home()) || !!document.querySelector(".u-feed .live,.u-home .u-run"), typing = () => !!document.querySelector("dialog[open]") || !!document.querySelector<HTMLInputElement>(".u-prompt input")?.value, again = () => void setTimeout(() => { if (stale && home() && !making() && !typing()) location.reload(); }, 60);
  const push = history.pushState; history.pushState = function (...a) { push.apply(this, a); again(); }; addEventListener("popstate", again);
  /** Goes to a design that's whole in an address, unless that would lose something. */
  const jump = (to: string) => { const on = () => { if (location.hash === to) location.reload(); else location.hash = to; }; if (making()) notice("The Bench is still working on this one.", ["Stop, and open the other", on]); else on(); };
  const show = async (id: string) => { await s.settled(); if (!s.files().has(id)) await s.look(); const to = link(id); if (!to) return notice("That design isn't there any more."); if (open() && s.file(open()!) === id && !stale) return; jump(to); };
  let looking = false; const look = async () => { if (looking) return; looking = true; try { const x = await s.look(); if (!x) return; if (watching.size) return watching.forEach((f) => f(x.changed)); stale = true; const now = open(); if (now && x.changed.includes(now)) notice("A connected AI changed this design.", ["Show it", () => void show(s.file(now))]); else again(); } catch { /* It looks again the next time. */ } finally { looking = false; } };
  (globalThis as any).benchDesk = { look, /** Opens a design by its file's name, or one that came in an address. */ go: (to: string) => (to.startsWith("d=") ? void show(to.slice(2)) : jump(`#${to}`)), mind: () => minding.forEach((f) => f()), update: () => updating.forEach((f) => f()), saved: (path: string | null) => (path ? notice(`Saved ${path.split("/").pop()} in Downloads.`, ["Show it", () => void ask("reveal", { path })]) : notice("That download didn't work.")) };
}
