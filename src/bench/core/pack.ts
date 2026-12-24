// Packs everything that was worked out about a design into one line of letters, so it can be kept beside the design, and opens it again.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import type { Done } from "./kept";

/** The most it may come to when it's opened, bytes. */ const MOST = 2.4e7;
// Numbers that JSON has no word for: a job that was never done is infinitely far off.
const ODD: [number, string][] = [[Infinity, "\u0001+"], [-Infinity, "\u0001-"]];
const lines = (d: Done) => JSON.stringify(d, (_, v) => (typeof v !== "number" ? v : Number.isFinite(v) ? Number(v.toPrecision(9)) : (ODD.find(([n]) => n === v)?.[1] ?? "\u0001?")));
export function pack(d: Done): string { const b = deflateSync(strToU8(lines(d)), { level: 7 }); let s = ""; for (let i = 0; i < b.length; i += 24576) s += String.fromCharCode(...b.subarray(i, i + 24576)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
const seen = new Map<string, Done | undefined>();
/** Nothing if it can't be read. The same line gives the same thing back, so whoever asks twice doesn't wait twice. */
export function unpack(s: string): Done | undefined {
  if (seen.has(s)) return seen.get(s); let d: Done | undefined;
  try { const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); const all = inflateSync(b); if (all.length > MOST) throw new Error("too big"); const x = JSON.parse(strFromU8(all), (_, v) => (typeof v === "string" && v[0] === "\u0001" ? (ODD.find(([, t]) => t === v)?.[0] ?? NaN) : v)) as Done; if (x?.v === 1 && typeof x.key === "string" && Array.isArray(x.uses) && x.made && x.spots) d = x; } catch { /* then it's worked out again */ }
  if (seen.size > 11) seen.delete(seen.keys().next().value!); seen.set(s, d); return d;
}
