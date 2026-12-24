// How far each piece of a design reaches between the things that hold it. A table top isn't held at its two ends: it rests on the frame under it, and only bends between what holds it up. The back of a case is held all round.
type V3 = readonly [x: number, y: number, z: number];
/** One copy of a piece as it stands: which piece, and the box it fits in, mm. */
export type Stood = { readonly p: number; readonly lo: V3; readonly hi: V3 };
/** Near enough to touch, mm. How finely a piece is looked over. How many copies of it are looked at: they're alike, near enough. */
const NEAR = 1.5, GRID = 12, LOOKS = 6;
/** For every piece, twice as far as any spot on it is from something that holds it, mm. For a shelf on two ledges that's the gap between them. For a top that sticks out it's twice the overhang, because that bends it as much. Nothing where nothing holds it. `loaded` is the piece that something stands on: only what's under it or beside it holds that one up, and only if it stands by itself. `where` says what the whole thing hangs on: "wall" from behind, "hung" from above, anything else from the ground. */
export function spansOf(boxes: readonly Stood[], where?: string, loaded = -1): (number | undefined)[] {
  const axis = where === "wall" ? 1 : 2, up = where === "wall" || where === "hung", end = up ? Math.max(...boxes.map((b) => b.hi[axis])) : Math.min(...boxes.map((b) => b.lo[axis])), touch = (a: Stood, b: Stood) => a.lo[0] - NEAR < b.hi[0] && b.lo[0] - NEAR < a.hi[0] && a.lo[1] - NEAR < b.hi[1] && b.lo[1] - NEAR < a.hi[1] && a.lo[2] - NEAR < b.hi[2] && b.lo[2] - NEAR < a.hi[2], out: (number | undefined)[] = [];
  // What stands by itself: everything that can be reached from the ground without going through the loaded piece.
  let firm: Set<Stood> | null = null; if (loaded >= 0) { let rest = boxes.filter((b) => b.p !== loaded), next = rest.filter((b) => (up ? end - b.hi[axis] : b.lo[axis] - end) < 2); firm = new Set(next); rest = rest.filter((b) => !firm!.has(b)); while (next.length && rest.length) { const from = next.pop()!, left: Stood[] = []; for (const b of rest) if (touch(from, b)) { firm.add(b); next.push(b); } else left.push(b); rest = left; } }
  const mine = new Map<number, Stood[]>(); for (const b of boxes) { const l = mine.get(b.p); if (l) l.push(b); else mine.set(b.p, [b]); }
  for (const [p, copies] of mine) for (let n = 0; n < Math.min(LOOKS, copies.length); n++) {
    const c = copies[Math.floor((n * copies.length) / Math.min(LOOKS, copies.length))], wide = [0, 1, 2].map((k) => c.hi[k] - c.lo[k]), under = p === loaded, thin = under ? 2 : wide.indexOf(Math.min(...wide)), [i, j] = [0, 1, 2].filter((k) => k !== thin), least = 0.5 * Math.min(wide[i], wide[j]);
    // A knob in the middle of a door doesn't hold the door.
    const held = boxes.filter((d) => d.p !== p && touch(c, d) && (under ? firm!.has(d) && d.lo[2] < c.hi[2] - NEAR : Math.max(d.hi[i] - d.lo[i], d.hi[j] - d.lo[j]) >= least)); if (!held.length) continue; let far = 0;
    for (let a = 0; a <= GRID; a++) for (let b = 0; b <= GRID; b++) { const x = c.lo[i] + (wide[i] * a) / GRID, y = c.lo[j] + (wide[j] * b) / GRID; let best = Infinity; for (const d of held) { const u = Math.max(d.lo[i] - x, 0, x - d.hi[i]), v = Math.max(d.lo[j] - y, 0, y - d.hi[j]), q = u * u + v * v; if (q < best && !(best = q)) break; } if (best > far) far = best; }
    out[p] = Math.max(out[p] ?? 0, Math.round(2 * Math.sqrt(far)));
  }
  return out;
}
