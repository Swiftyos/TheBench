// Who may use the tools over HTTP: programs on this machine that know the main token, and web pages a person has linked by typing a code. All of it is kept in that person's own application-support folder, readable by them alone.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { chmodSync, lstatSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type Link = { /** The page's address, without the path. */ origin: string; name: string; made: string; /** What the token hashes to. The token itself is only ever in the page. */ hash: string };
export type Asking = { origin: string; name: string; code: string; seconds: number };
const LIFE = 120, TRIES = 5, mac = process.platform === "darwin", win = process.platform === "win32", hash = (t: string) => createHash("sha256").update(t).digest(), alike = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
export const home = () => process.env.BENCH_HOME || (mac ? join(homedir(), "Library", "Application Support", "Bench") : win ? join(process.env.APPDATA || join(homedir(), "AppData", "Roaming"), "Bench") : join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "bench"));
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)(:\d+)?$/;
/** Pages that may ask at all: ones that came over https, or from this machine. Anything else could have been changed on its way here. */
export const mayAsk = (origin: string) => { if (LOCAL.test(origin) || origin === "tauri://localhost") return true; try { const u = new URL(origin); return u.protocol === "https:" && u.origin === origin; } catch { return false; } };

export function links(dir = home(), { show = (_: Asking) => {}, log = (_: string) => {}, now = Date.now }: { /** Puts the code in front of the person. */ show?: (a: Asking) => void; log?: (words: string) => void; now?: () => number } = {}) {
  const secret = join(dir, "token"), book = join(dir, "links.json"), asks = new Map<string, { id: string; name: string; code: string; until: number; tries: number }>(), given: number[] = [], shut = new Map<string, number>();
  const mine = (path: string, mode: number) => { const s = lstatSync(path); if (s.isSymbolicLink()) throw new Error(`${path} is a shortcut to somewhere else, so it isn't safe to use.`); if (!win && s.uid !== process.getuid!()) throw new Error(`${path} belongs to somebody else.`); if (!win && s.mode & 0o077) { chmodSync(path, mode); log(`${path} could be read by others. It can't now.`); } };
  const write = (path: string, text: string) => { const part = `${path}.${randomBytes(4).toString("hex")}`; writeFileSync(part, text, { mode: 0o600, flag: "wx" }); renameSync(part, path); }, fresh = () => randomBytes(32).toString("base64url");
  mkdirSync(dir, { recursive: true, mode: 0o700 }); mine(dir, 0o700); try { writeFileSync(secret, fresh() + "\n", { mode: 0o600, flag: "wx" }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; } mine(secret, 0o600);
  /** Reads a file again only when it has changed, so unlinking from another window works at once. */
  const kept = <T>(path: string, make: (text: string) => T, none: T) => { let was = "", held = none; return () => { try { const s = statSync(path), at = `${s.mtimeMs} ${s.size} ${s.ino}`; if (at !== was) { held = make(readFileSync(path, "utf8")); was = at; } } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") log(`${path} couldn't be read, so nothing in it counts: ${(e as Error).message}`); held = none; was = ""; } return held; }; };
  const token = kept(secret, (t) => t.trim(), ""), all = kept(book, (t) => (JSON.parse(t) as Link[]).filter((l) => typeof l?.origin === "string" && /^[\da-f]{64}$/.test(l.hash)), [] as Link[]), save = (l: Link[]) => write(book, JSON.stringify(l, null, 1) + "\n");
  if (token().length < 32) { write(secret, fresh() + "\n"); log("The main token was too short to be safe, so there's a new one."); }
  const page = (origin: string, bearer: string) => { const h = hash(bearer); let hit: Link | undefined; for (const l of all()) if (alike(Buffer.from(l.hash, "hex"), h) && l.origin === origin) hit = l; return hit; };
  return {
    dir, path: secret, /** Enough of the token to tell two apart. */ tail: () => token().slice(-4), list: () => all(),
    main: (bearer: string) => { const t = token(); return t.length >= 32 && alike(hash(t), hash(bearer)); }, page, has: (origin: string) => all().some((l) => l.origin === origin),
    renew: () => { write(secret, fresh() + "\n"); }, /** A mark only this machine could have made. */ sign: (text: string) => createHmac("sha256", token()).update(text).digest("hex").slice(0, 32),
    /** A page wants in. The person is shown a code to type there. Six codes in ten minutes and thirty in a day are the most anybody gets, which leaves a guesser one chance in 6,000 a day. */
    ask(origin: string, name: unknown): { ask: string; seconds: number } | { wait: number } {
      const t = now(); while (given.length && t - given[0] > 864e5) given.shift(); const lately = given.filter((g) => t - g < 6e5), wait = given.length >= 30 ? given[0] + 864e5 - t : lately.length >= 6 ? lately[lately.length - 6] + 6e5 - t : 0; if (wait) return { wait: Math.ceil(wait / 1000) }; const until = shut.get(origin) ?? 0; if (until > t) return { wait: Math.ceil((until - t) / 1000) }; shut.delete(origin);
      for (const [o, a] of asks) if (a.until <= t) asks.delete(o); if (asks.size >= 3 && !asks.has(origin)) return { wait: Math.ceil((Math.min(...[...asks.values()].map((a) => a.until)) - t) / 1000) };
      const a = { id: randomBytes(16).toString("base64url"), name: String(name ?? "").replace(/[^\p{L}\p{N} .,'&()_-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40) || "A web page", code: String(randomInt(1e6)).padStart(6, "0"), until: t + LIFE * 1000, tries: TRIES }; given.push(t); asks.set(origin, a); show({ origin, name: a.name, code: a.code, seconds: LIFE }); return { ask: a.id, seconds: LIFE };
    },
    /** Swaps the right code for a token of the page's own. */
    code(origin: string, id: unknown, code: unknown): { token: string; name: string } | { left: number } {
      const a = asks.get(origin); if (!a || a.until <= now() || typeof id !== "string" || !alike(hash(a.id), hash(id))) return { left: 0 }; a.tries--; const right = alike(hash(a.code), hash(String(code ?? "").replace(/\D/g, ""))); if (!a.tries || right) asks.delete(origin);
      if (!right) { log(`${origin} sent a wrong code. ${a.tries ? `It has ${a.tries} more tries.` : "That was its last try."}`); return { left: a.tries }; }
      const t = fresh(), old = all(), same = old.filter((l) => l.origin === origin), link: Link = { origin, name: a.name, made: new Date(now()).toISOString().slice(0, 16).replace("T", " "), hash: hash(t).toString("hex") }; save([...old.filter((l) => same.length < 4 || l !== same[0]), link]); log(`Linked ${origin} (${a.name}).`); return { token: t, name: a.name };
    },
    /** The person says it isn't them: the code stops working, and that page can't ask again for ten minutes. */
    deny(origin: string) { if (asks.delete(origin)) { shut.set(origin, now() + 6e5); log(`${origin} was told no.`); } },
    /** Takes links away: by their number in the list, by address, or all of them. */
    drop(which: string | Link): Link[] { const l = all(), out = l.filter((x, i) => x === which || which === "all" || which === x.origin || which === String(i + 1)); if (out.length) { save(l.filter((x) => !out.includes(x))); out.forEach((x) => log(`Unlinked ${x.origin} (${x.name}).`)); } return out; },
  };
}
export type Links = ReturnType<typeof links>;
