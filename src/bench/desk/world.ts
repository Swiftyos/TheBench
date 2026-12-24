// What JavaScriptCore leaves out. The Mac app runs the Bench's door and its tools in the system's own JavaScript engine, with no page and no Node, so the few everyday things they use are made here. `native` is answered by the app, in desktop/src/lend.rs.
const g = globalThis as any, ears = new Map<string, (...rest: any[]) => void>();
export const native = g.native as (what: string, ...rest: unknown[]) => any;
/** Listens for one kind of thing the app has to tell. */
export const on = (what: string, f: (...rest: any[]) => void) => void ears.set(what, f);
const words = (e: unknown) => (e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : typeof e === "string" ? e : JSON.stringify(e)), safely = (f: () => void) => { try { f(); } catch (e) { native("log", `Something broke: ${words(e)}`); } };
g.hear = (what: string, ...rest: unknown[]) => safely(() => ears.get(what)?.(...rest));

// ---- time. The app calls `run` until nothing is due, then sleeps for as long as `due` says. One at a time, so that whatever a timer sets off gets its turn before the next one. ----
type Timer = { n: number; at: number; every?: number; f: () => void; unref(): Timer; ref(): Timer };
const timers = new Set<Timer>(); let count = 0; const next = () => { let t: Timer | undefined; for (const x of timers) if (!t || x.at < t.at || (x.at === t.at && x.n < t.n)) t = x; return t; };
const later = (f: (...a: unknown[]) => void, ms: unknown, rest: unknown[], again: boolean): Timer => { const wait = Math.max(0, Number(ms) || 0), t: Timer = { n: ++count, at: native("now") + wait, ...(again ? { every: Math.max(1, wait) } : {}), f: () => f(...rest), unref: () => t, ref: () => t }; timers.add(t); return t; };
g.run = () => { const t = next(), now = native("now"); if (!t || t.at > now) return false; if (t.every) t.at = Math.max(now, t.at + t.every); else timers.delete(t); safely(t.f); return true; };
g.due = () => { const t = next(); return t ? Math.max(0, t.at - native("now")) : -1; };
g.setTimeout = (f: () => void, ms?: unknown, ...rest: unknown[]) => later(f, ms, rest, false); g.setInterval = (f: () => void, ms?: unknown, ...rest: unknown[]) => later(f, ms, rest, true); g.clearTimeout = g.clearInterval = (t: Timer) => void timers.delete(t);
g.performance = { now: () => native("now") }; g.queueMicrotask ??= (f: () => void) => void Promise.resolve().then(() => safely(f)); g.SharedArrayBuffer ??= ArrayBuffer; g.self ??= g;
const tell = (...a: unknown[]) => native("log", a.map(words).join(" ")); g.console = { log: tell, info: tell, warn: tell, error: tell, debug() {}, trace() {} };

// ---- text and bytes ----
const view = (b: ArrayBuffer | ArrayBufferView) => (ArrayBuffer.isView(b) ? new Uint8Array(b.buffer as ArrayBuffer, b.byteOffset, b.byteLength) : new Uint8Array(b));
g.TextEncoder = class { encode(t = "") { return native("bytes", t); } }; g.TextDecoder = class { decode(b?: ArrayBuffer | ArrayBufferView) { return b ? native("text", view(b)) : ""; } };
/** A copy that shares nothing with what it was made from. Good for anything that's only data, which is all it's asked to do here. */
g.structuredClone ??= <T>(v: T): T => { const seen = new Map<unknown, unknown>(), copy = (x: any): any => { if (typeof x === "function" || typeof x === "symbol") throw new TypeError("That can't be copied."); if (x === null || typeof x !== "object") return x; if (seen.has(x)) return seen.get(x); const put = <U>(y: U) => (seen.set(x, y), y); if (x instanceof Date) return put(new Date(+x)); if (x instanceof ArrayBuffer) return put(x.slice(0)); if (ArrayBuffer.isView(x)) return put((x as any).slice()); if (x instanceof Map) { const m = put(new Map()); for (const [k, w] of x) m.set(copy(k), copy(w)); return m; } if (x instanceof Set) { const m = put(new Set()); for (const w of x) m.add(copy(w)); return m; } const y: any = put(Array.isArray(x) ? new Array(x.length) : {}); for (const k of Object.keys(x)) y[k] = copy(x[k]); return y; }; return copy(v); };
/** One character a byte, which is how these two have always worked. */
g.btoa = (t: string) => { const b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) { const c = t.charCodeAt(i); if (c > 255) throw new Error("btoa takes bytes, and that has other letters in it."); b[i] = c; } return native("base64", b); };
g.atob = (t: string) => { const b = native("unbase64", t) as Uint8Array; let out = ""; for (let i = 0; i < b.length; i += 8192) out += String.fromCharCode(...b.subarray(i, i + 8192)); return out; };
g.crypto = { getRandomValues: <T extends ArrayBufferView>(a: T) => { view(a).set(native("random", a.byteLength)); return a; }, randomUUID: () => { const b = native("random", 16) as Uint8Array; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-"); } };
/** The tools carry their own files inside them, written as data addresses. There's nothing else to fetch, and no way to. */
g.fetch = async (from: unknown) => { const m = /^data:([^;,]*);base64,/.exec(String(from)); if (!m) throw new TypeError("Nothing can be fetched from here."); const b = native("unbase64", String(from).slice(m[0].length)) as Uint8Array; return { ok: true, status: 200, headers: { get: (k: string) => (k.toLowerCase() === "content-type" ? m[1] : null) }, arrayBuffer: async () => b.buffer }; };
// The engine compiles these on the spot instead of in the background, because nothing here turns the wheel that would bring the answer back.
WebAssembly.instantiate = (async (from: BufferSource | WebAssembly.Module, wants?: WebAssembly.Imports) => { const ready = from instanceof WebAssembly.Module, module = ready ? from : new WebAssembly.Module(from), instance = new WebAssembly.Instance(module, wants); return ready ? instance : { module, instance }; }) as typeof WebAssembly.instantiate;
WebAssembly.instantiateStreaming = async (from, wants) => WebAssembly.instantiate(await (await from).arrayBuffer(), wants);

// ---- addresses. Only what the door needs, and strict: whatever isn't plainly an address is refused. ----
const tidy = (t: string) => { try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch { return t; } };
class Query { private all: [string, string][]; constructor(t = "") { this.all = String(t).replace(/^\?/, "").split("&").filter(Boolean).map((p) => { const i = p.indexOf("="); return i < 0 ? [tidy(p), ""] : [tidy(p.slice(0, i)), tidy(p.slice(i + 1))]; }); } get(k: string) { return this.all.find((x) => x[0] === k)?.[1] ?? null; } has(k: string) { return this.get(k) !== null; } set(k: string, v: string) { this.all = [...this.all.filter((x) => x[0] !== k), [k, String(v)]]; } }
class Address {
  href: string; protocol: string; host: string; origin: string; pathname: string; search: string; hash: string; searchParams: Query;
  constructor(t: string | Address, base?: string | Address) {
    let text = String(t); if (/^data:/i.test(text)) { this.href = text; this.protocol = "data:"; this.host = this.pathname = this.search = this.hash = ""; this.origin = "null"; this.searchParams = new Query(); return; } if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) { if (base === undefined) throw new TypeError("That isn't an address."); const b = new Address(base); text = text.startsWith("//") ? b.protocol + text : text.startsWith("/") ? b.origin + text : `${b.origin}${b.pathname.replace(/[^/]*$/, "")}${text}`; }
    const m = /^([a-z][a-z0-9+.-]*:)\/\/([a-z0-9.-]+|\[[0-9a-f:.]+\])(?::(\d{1,5}))?(\/[^?#\s\\]*)?(\?[^#\s]*)?(#\S*)?$/i.exec(text); if (!m || +(m[3] ?? 0) > 65535) throw new TypeError("That isn't an address."); this.protocol = m[1].toLowerCase(); const usual = { "http:": 80, "https:": 443 }[this.protocol], port = m[3] === undefined || +m[3] === usual ? "" : `:${+m[3]}`;
    this.host = m[2].toLowerCase() + port; this.origin = usual ? `${this.protocol}//${this.host}` : "null"; const way: string[] = []; for (const s of (m[4] ?? "/").split("/").slice(1)) if (s === "..") way.pop(); else if (s !== ".") way.push(s); this.pathname = "/" + way.join("/"); this.search = m[5] === "?" ? "" : m[5] ?? ""; this.hash = m[6] ?? ""; this.searchParams = new Query(this.search); this.href = `${this.protocol}//${this.host}${this.pathname}${this.search}${this.hash}`;
  }
  static parse(t: string, base?: string) { try { return new Address(t, base); } catch { return null; } } toString() { return this.href; }
}
g.URL = Address; g.URLSearchParams = Query;

// ---- stopping things ----
type Ear = { f: (e: { type: "abort" }) => void; once: boolean };
class Signal { aborted = false; reason: unknown; private ears: Ear[] = []; addEventListener(_: string, f: Ear["f"], o?: { once?: boolean }) { if (!this.ears.some((e) => e.f === f)) this.ears.push({ f, once: !!o?.once }); } removeEventListener(_: string, f: Ear["f"]) { this.ears = this.ears.filter((e) => e.f !== f); } throwIfAborted() { if (this.aborted) throw this.reason; } /** Only its controller calls this. */ fire(why: unknown) { this.aborted = true; this.reason = why; const all = this.ears; this.ears = all.filter((e) => !e.once); for (const e of all) safely(() => e.f({ type: "abort" })); } }
g.AbortSignal = Signal; g.AbortController = class { signal = new Signal(); private done = false; abort(why: unknown = Object.assign(new Error("It was stopped."), { name: "AbortError" })) { if (this.done) return; this.done = true; this.signal.fire(why); } };
