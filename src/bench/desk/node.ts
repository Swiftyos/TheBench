// The small part of Node that src/bench/mcp uses, answered by the Mac app. desktop/vite.config.ts points `node:fs` and the rest here, so the rules about who may do what are the very same files in both programs. Rust carries bytes and touches the disk; it decides nothing about tokens, pages or tools.
import { native, on } from "./world";
const g = globalThis as any;
/** Calls the app, and gives its errors the codes Node's have. */
const ask = (what: string, ...rest: unknown[]) => { try { return native(what, ...rest); } catch (e) { const m = (e as Error).message; throw Object.assign(new Error(m), { code: /^E[A-Z]+/.exec(m)?.[0] }); } };

class Buf extends Uint8Array<ArrayBuffer> {
  static of_(b: Uint8Array) { return new Buf(b.buffer as ArrayBuffer, b.byteOffset, b.byteLength); }
  static override from(v: any, how?: any): any { return typeof v !== "string" ? Buf.of_(new Uint8Array(v)) : how === "hex" ? Buf.of_(Uint8Array.from(v.match(/[\da-f]{2}/gi) ?? [], (x) => parseInt(x, 16))) : Buf.of_(native(how === "base64" || how === "base64url" ? "unbase64" : "bytes", v)); }
  static concat(all: Uint8Array[]) { const out = new Buf(new ArrayBuffer(all.reduce((n, b) => n + b.length, 0))); let at = 0; for (const b of all) { out.set(b, at); at += b.length; } return out; }
  static byteLength(t: string) { return native("bytes", t).length as number; }
  override toString(how = "utf8") { return how === "hex" ? Array.from(this, (x) => x.toString(16).padStart(2, "0")).join("") : how === "base64" ? native("base64", this) : how === "base64url" ? native("base64", this).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : native("text", this); }
}
g.Buffer = Buf; g.process = { env: JSON.parse(native("env")), platform: "darwin", getuid: () => native("uid"), stderr: { write: (t: string) => native("log", t) } };

// ---- node:crypto ----
const digest = (make: (all: Uint8Array) => Uint8Array) => { const parts: Uint8Array[] = [], me = { update(v: string | Uint8Array) { parts.push(typeof v === "string" ? native("bytes", v) : v); return me; }, digest(how?: string): any { const d = Buf.of_(make(Buf.concat(parts))); return how ? d.toString(how) : d; } }; return me; };
export const createHash = (_: "sha256") => digest((b) => native("sha256", b)), createHmac = (_: "sha256", key: string) => digest((b) => native("hmac", native("bytes", key), b)), randomBytes = (n: number) => Buf.of_(native("random", n));
/** A whole number below `most`, each as likely as the next: draws that would favour the small ones are thrown away. */
export const randomInt = (most: number) => { const top = 2 ** 32 - (2 ** 32 % most); for (;;) { const b = native("random", 4) as Uint8Array, n = (b[0] * 2 ** 24) + (b[1] << 16) + (b[2] << 8) + b[3]; if (n < top) return n % most; } };
export const timingSafeEqual = (a: Uint8Array, b: Uint8Array) => { let off = a.length ^ b.length; for (let i = 0; i < a.length; i++) off |= a[i] ^ b[i]; return off === 0; };

// ---- node:fs, node:os, node:path ----
const stat = (path: string, follow: boolean) => { const [kind, mode, uid, size, mtimeMs, ino] = ask("stat", path, follow).split(" "); return { isSymbolicLink: () => kind === "link", isDirectory: () => kind === "dir", isFile: () => kind === "file", mode: +mode, uid: +uid, size: +size, mtimeMs: +mtimeMs, mtime: new Date(+mtimeMs), ino }; };
export const statSync = (path: string) => stat(path, true), lstatSync = (path: string) => stat(path, false), readdirSync = (path: string) => ask("list", path).split("\n").filter(Boolean) as string[], renameSync = (a: string, b: string) => ask("rename", a, b), chmodSync = (path: string, mode: number) => ask("chmod", path, mode);
export const readFileSync = (path: string, how?: string) => { const b = Buf.of_(ask("read", path)); return (how ? b.toString() : b) as any; };
export const writeFileSync = (path: string, d: string | Uint8Array, o: { mode?: number; flag?: string } = {}) => ask("write", path, typeof d === "string" ? native("bytes", d) : d, o.mode ?? 0o644, o.flag === "wx");
export const mkdirSync = (path: string, o: { recursive?: boolean; mode?: number } = {}) => ask("mkdir", path, !!o.recursive, o.mode ?? 0o755);
export const homedir = () => g.process.env.HOME as string, isAbsolute = (p: string) => p.startsWith("/");
export const join = (...p: string[]) => { const t = p.filter(Boolean).join("/"), out: string[] = []; for (const s of t.split("/")) if (s === "..") { if (out.length && out.at(-1) !== "..") out.pop(); else if (!t.startsWith("/")) out.push(s); } else if (s && s !== ".") out.push(s); return (t.startsWith("/") ? "/" : "") + out.join("/") || "."; };
export const resolve = (...p: string[]) => join(p.reduce((a, b) => (isAbsolute(b) ? b : `${a}/${b}`), homedir()));
export const relative = (a: string, b: string) => { const x = resolve(a).split("/").filter(Boolean), y = resolve(b).split("/").filter(Boolean); let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; return [...x.slice(i).map(() => ".."), ...y.slice(i)].join("/"); };

// ---- node:http. Requests come from the listener in desktop/src/door.rs, which has already refused whatever isn't proper HTTP or is too big or slow. ----
class Ears { private all: Record<string, ((...a: any[]) => void)[]> = {}; on(k: string, f: (...a: any[]) => void) { (this.all[k] ??= []).push(f); return this; } once(k: string, f: (...a: any[]) => void) { return this.on(k, f); } off(k: string, f: unknown) { this.all[k] = (this.all[k] ?? []).filter((x) => x !== f); return this; } emit(k: string, ...a: unknown[]) { for (const f of this.all[k] ?? []) f(...a); } }
class Asked extends Ears {
  headers: Record<string, string> = Object.create(null); destroyed = false; complete = false; reading = false;
  constructor(readonly id: number, readonly method: string, readonly url: string, heads: string) { super(); const h = heads ? heads.split("\n") : []; for (let i = 0; i < h.length; i += 2) this.headers[h[i]] = h[i + 1]; }
  /** Nothing of what was sent along is read from the socket until somebody wants it. */
  override on(k: string, f: (...a: any[]) => void) { super.on(k, f); if (k === "data" && !this.reading) { this.reading = true; native("want", this.id); } return this; }
}
class Answer extends Ears {
  headersSent = false; destroyed = false; writableEnded = false; writableFinished = false; private status = 200; private head: Record<string, string> = {}; private begun = false;
  constructor(readonly id: number, private over: () => void) { super(); }
  setHeader(k: string, v: string) { this.head[k] = v; } writeHead(status: number, head: Record<string, string> = {}) { this.status = status; Object.assign(this.head, head); this.headersSent = true; return this; }
  private get heads() { return Object.entries(this.head).flat().join("\n"); }
  write(t: string) { if (this.destroyed || this.writableEnded) return; if (!this.begun) { this.begun = this.headersSent = true; native("start", this.id, this.status, this.heads); } native("more", this.id, t); }
  end(t = "") { if (this.destroyed || this.writableEnded) return; this.headersSent = this.writableEnded = this.writableFinished = true; if (this.begun) { if (t) native("more", this.id, t); native("finish", this.id); } else native("reply", this.id, this.status, this.heads, t); this.over(); this.emit("close"); }
}
export type IncomingMessage = Asked; export type ServerResponse = Answer;
export function createServer(_: unknown, f: (q: Asked, r: Answer) => void) {
  const ears = new Ears(), live = new Map<number, { q: Asked; r: Answer }>(); let at = 0, bye: (() => void) | undefined; const over = (id: number) => { live.delete(id); if (!live.size) bye?.(); };
  on("head", (id: number, method: string, url: string, heads: string) => { const q = new Asked(id, method, url, heads), r = new Answer(id, () => over(id)); live.set(id, { q, r }); f(q, r); });
  on("data", (id: number, b: Uint8Array) => { const x = live.get(id); if (!x) return; x.q.emit("data", Buf.of_(b)); if (live.has(id)) native("want", id); }); on("end", (id: number) => { const q = live.get(id)?.q; if (!q) return; q.complete = true; q.emit("end"); });
  on("gone", (id: number) => { const x = live.get(id); if (!x) return; x.q.destroyed = x.r.destroyed = true; live.delete(id); if (x.q.reading && !x.q.complete) x.q.emit("error", new Error("The client hung up.")); x.r.emit("close"); if (!live.size) bye?.(); });
  return { maxConnections: 0, on: (k: string, h: () => void) => ears.on(k, h), once: (k: string, h: () => void) => ears.once(k, h), address: () => ({ port: at }), listen: (o: { port: number }, ok: () => void) => { try { at = ask("listen", o.port); } catch (e) { return ears.emit("error", e); } ok(); }, close: (f: () => void) => { ask("unlisten"); bye = f; if (!live.size) f(); }, closeIdleConnections: () => native("hangup", false), closeAllConnections: () => native("hangup", true) };
}

// ---- node:worker_threads. Here the tools run in a program of their own, started when they're first needed. It can be ended at any moment, however busy it is. ----
export class Worker extends Ears {
  readonly stdout = { pipe() {} }; readonly stderr = { pipe() {} }; private readonly n: number = native("hire"); private static all = new Map<number, Worker>();
  constructor(_file?: unknown, _o?: unknown) { super(); Worker.all.set(this.n, this); }
  static { on("back", (n: number, line: string) => Worker.all.get(n)?.emit("message", JSON.parse(line))); on("left", (n: number) => { const w = Worker.all.get(n); Worker.all.delete(n); w?.emit("exit"); }); }
  unref() {} postMessage(m: unknown) { native("tell", this.n, JSON.stringify(m)); } async terminate() { native("fire", this.n); }
}
export const parentPort = null, isMainThread = true;
