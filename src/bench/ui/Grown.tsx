// On a part's card: what it has to take, a way to shape it to that, and what came of it.
import type { ReactNode } from "react";
import type { Grown as How } from "../machine/grow";
import { STUFF, type Mat } from "../machine/stuff";
import type { Grew, Load } from "../studio/grown";
import { say } from "../studio/plan";
import { cap } from "./bits";

/** Three ways of leaving things out. */
const WAYS: [How["how"], string, string][] = [["lighten", "Like a bone", "Material only where it works"], ["lattice", "Lattice", "A web of thin walls inside"], ["shell", "Hollow", "A thick skin and nothing inside"]];
export const grams = (kg: number) => say(kg < 0.1 ? Math.round(kg * 1e4) / 10 : Math.round(kg * 1000), "g");
const mpa = (pa: number) => (pa / 1e6).toFixed(pa < 1e7 ? 1 : 0);
/** `not` is why it couldn't be done, if it's been tried. */
export function Grown({ children, load, got, not, mat, busy, grow, plain }: { load: Load; got?: Grew; not?: string; mat: Mat; busy: boolean; grow: (how: How["how"]) => void; plain: () => void; /** Its size and the rest, which come after the gain and before the loads. */ children?: ReactNode }) {
  const takes = <div className="u-takes"><small>{got ? "It was shaped to take" : "It has to take"}</small><ul>{load.list.map((t) => <li key={t}>{cap(t)}</li>)}</ul></div>;
  if (got) return <>
    <p className="u-gain"><b>{grams(got.kg)}</b><span>was {grams(got.was)}</span><i>{Math.round(100 * (1 - got.kg / got.was))}% lighter</i></p>
    <p className="u-dim">It works at {mpa(got.pa)} MPa where {STUFF[mat].name} may have {mpa(STUFF[mat].ok)}, and bends {say(Math.round(got.bends * 10) / 10, "mm")} at most.</p>
    <div className="u-how" role="group" aria-label="How it's shaped">{WAYS.map(([id, name, says]) => <button key={id} title={says} disabled={busy} aria-pressed={got.used.some((u) => u?.how === id)} onClick={() => !got.used.some((u) => u?.how === id) && grow(id)}>{name}</button>)}</div>
    {children}{takes}<button className="u-quiet" disabled={busy} onClick={plain}>Put the plain one back</button></>;
  return <>{not ? <p className="u-note">{not}</p> : <><button className="u-go" disabled={busy} onClick={() => grow("lighten")}>Grow this part</button><p className="u-dim">Leaves out everything its loads don't need. Takes up to a minute.</p></>}{children}{takes}</>;
}
