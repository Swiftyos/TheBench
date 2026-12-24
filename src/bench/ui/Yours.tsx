// Being the person who's driving: see it from where they stand, walk about, and keep driving with the same keys.
import { type RefObject, useEffect, useState } from "react";
import type { Sim } from "../machine/play";
import { roomFor, type You } from "../machine/stand";
import "./handset.css";

/** The walking keys that are down. */
export type Feet = Set<string>;
const WAYS: [string, string, string][] = [
  ["arrowleft", "◀", "Turn left"],
  ["arrowup", "▲", "Walk forward"],
  ["arrowdown", "▼", "Walk back"],
  ["arrowright", "▶", "Turn right"],
];
export function walking(you: You, feet: Feet) {
  const on = (k: string) => Number(feet.has(k));
  you.push.ahead = on("arrowup") - on("arrowdown");
  you.push.turn = on("arrowleft") - on("arrowright");
  you.push.fast = feet.has("shift");
}
export function Yours({ sim, on, be, feet, touch }: { sim: Sim; on: boolean; be: (on: boolean) => void; feet: RefObject<Feet>; touch: boolean }) {
  const you = sim.you;
  const [watching, setWatching] = useState(true);
  useEffect(() => {
    if (!on || !you) return;
    const look = () => setWatching(you.watching);
    look();
    const t = setInterval(look, 150);
    return () => clearInterval(t);
  }, [on, you]);
  if (!you && !roomFor(sim.place)) return null;
  const hold = (k: string) => ({ onPointerDown: () => feet.current.add(k), onPointerUp: () => feet.current.delete(k), onPointerLeave: () => feet.current.delete(k), onPointerCancel: () => feet.current.delete(k) });
  return (
    <section className="h-from" aria-label="Where you see it from">
      <div className="h-seg">
        <button type="button" aria-pressed={!on} onClick={() => be(false)}>
          From outside
        </button>
        <button type="button" aria-pressed={on} onClick={() => be(true)}>
          Through your eyes
        </button>
      </div>
      {on && (
        <>
          <p>{touch ? "Drag to look round." : "The arrow keys walk and turn you, and Shift jogs. Drag to look round. Everything else still drives it."}</p>
          {touch && (
            <div className="h-walk">
              {WAYS.map(([k, sign, says]) => (
                <button key={k} type="button" aria-label={says} {...hold(k)}>
                  {sign}
                </button>
              ))}
            </div>
          )}
          {!watching && (
            <button
              type="button"
              className="u-quiet"
              onClick={() => {
                if (you) you.watching = true;
              }}
            >
              Keep looking at it
            </button>
          )}
        </>
      )}
    </section>
  );
}
