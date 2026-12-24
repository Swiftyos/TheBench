// Under the connected model: how much it's trusted with, with the Bench's own guess marked.
import { useState } from "react";
import type { Provider } from "../../lib/openAICompatible";
import { isHere, LEVELS, levelFor, levelOf, type LevelId } from "../studio/levels";
import { chosen, trust } from "../studio/trust";
import "./shell.css";

/** What each means for a design made on this page. */
const HERE: Record<LevelId, string> = {
  guided: "It answers one short question at a time, and the Bench does the rest. Best for a small model.",
  tuned: "It also draws new things by itself when it's big enough. You can ask for exact sizes and materials.",
  full: "It draws anything itself, however small it is. A small model gets a lot of that wrong.",
};
export function Trust({ p, changed }: { p: Provider; changed: () => void }) {
  const guess = levelFor(p.model, p), [own, setOwn] = useState(chosen(p.model)), now = own ?? guess;
  return <div className="s-trust"><strong id="s-trust">What it's trusted with</strong><div className="s-cases" role="radiogroup" aria-labelledby="s-trust">{LEVELS.map((l) => <button key={l.id} role="radio" aria-checked={l.id === now} aria-pressed={l.id === now} onClick={() => { trust(p, l.id); setOwn(l.id); changed(); }}>{l.name}</button>)}</div><p>{HERE[now]}{now !== guess && ` For this one the Bench would pick ${levelOf(guess).name}.`}{!own && guess === "guided" && isHere(p.baseUrl) && " If a bigger model is loaded on this computer too, that one draws. Press Guided if it shouldn't."}</p>
    {now === "full" && <p className="u-dim">For the most exact work, let an AI app on this computer use the Bench's own tools. There it can write a Python script that says what shape every part has.</p>}</div>;
}
