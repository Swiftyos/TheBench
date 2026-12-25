// The button that puts issues right. The answer is worked out while the card is being read, so most of the time pressing it takes no time at all.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Studio } from "../studio/client";
import type { Plan } from "../studio/plan";
import type { Cured, Which } from "../studio/work";

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
type Going = { plan: Plan; quit: AbortController; answer: Promise<Cured>; hear?: (share: number, says: string) => void };
export type Fixes = { /** Undefined while it's still looking, null if that went wrong. */ got: Cured | null | undefined; ask: (signal: AbortSignal, only?: Which[], hear?: Going["hear"], /** It ran out of time before, so it gets four times as long. */ long?: boolean) => Promise<Cured> };
/** `ready` once it's known what's wrong with this design. */
export function useFixes(studio: Studio, plan: Plan | null, ready: boolean): Fixes {
  const now = useRef<Going | null>(null),
    [had, setHad] = useState<{ plan: Plan; r: Cured | null } | null>(null);
  // Only a new design stops it. Pressing the button while it's looking just waits for the same answer.
  useEffect(
    () => () => {
      now.current?.quit.abort();
      now.current = null;
    },
    [plan],
  );
  const begin = useCallback(
    (p: Plan): Going => {
      const quit = new AbortController(),
        go: Going = { plan: p, quit, answer: studio.run<{ mended: Cured }>({ do: "fix", plan: p }, { signal: quit.signal, tell: (share, says) => go.hear?.(share, says) }).then((x) => x.mended) };
      now.current = go;
      const keep = (r: Cured | null) => {
        if (!quit.signal.aborted) setHad({ plan: p, r });
      };
      go.answer.then(keep, () => keep(null));
      return go;
    },
    [studio],
  );
  useEffect(() => {
    if (plan && ready && now.current?.plan !== plan) begin(plan);
  }, [plan, ready, begin]);
  const ask = useCallback<Fixes["ask"]>(
    async (signal, only, hear, long) => {
      if (!plan) throw new Error("There's no design yet.");
      if (only || long) {
        const r = (await studio.run<{ mended: Cured }>({ do: "fix", plan, ...(only ? { only } : {}), ...(long ? { long: true as const } : {}) }, { signal, tell: hear })).mended;
        if (!only && !signal.aborted) setHad({ plan, r });
        return r;
      }
      const go = now.current?.plan === plan ? now.current : begin(plan);
      go.hear = hear;
      return await go.answer;
    },
    [plan, studio, begin],
  );
  return { got: had && had.plan === plan ? had.r : undefined, ask };
}
/** What pressing the button does, or plain words when nothing can be done. `n` is how many issues are showing. */
export function FixAll({ f, n, go, near, more, main = true }: { f: Fixes; n: number; go: () => void /** Shows what would work if something gave. */; near: (c: Cured) => void /** Looks for longer. */; more: () => void; main?: boolean }) {
  const r = f.got,
    look = main ? "u-go" : "b-alt";
  if (r && !r.did.length) {
    const some = r.left.some((x) => x.near.length),
      short = !some && r.left.some((x) => x.short);
    return (
      <>
        <p className="u-dim">{some ? "Nothing fixes this without giving something up." : short ? "Nothing yet. There are more things to try, and that takes longer." : "The Bench can't fix this one by itself. It needs a different way of doing it, or a smaller ask."}</p>
        {some && (
          <button type="button" className={look} onClick={() => near(r)}>
            See what would work
          </button>
        )}
        {short && (
          <button type="button" className={look} onClick={more}>
            Keep trying
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <button type="button" className={look} onClick={go}>
        {!r ? (n > 1 ? `Fix all ${n}` : "Fix it") : r.gone < 2 && n < 2 ? "Fix it" : r.gone < r.had ? `Fix ${r.gone} of ${r.had}` : `Fix all ${r.gone}`}
      </button>
      {r ? (
        <p className="u-dim">{r.did.map((d) => d.says).join(". ")}.</p>
      ) : (
        f.got === undefined && (
          <p className="u-run">
            <i />
            Working out how…
          </p>
        )
      )}
    </>
  );
}
/** What to say once it's done. */
export function fixedSays(r: Cured): string {
  const what = r.did.map((d) => low(d.says)).join("; "),
    left = r.left[0];
  return `${r.gone < r.had ? `Fixed ${r.gone} of ${r.had}` : "Fixed"}. What changed: ${what}.${left ? ` Still to look at: ${low(left.name)}.` : ""}`;
}
