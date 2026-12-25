// The card of the one part that's picked. How much is on it goes by who decides. With the Bench deciding it's a name, a line and a few things to press; with both, its main settings and a way to keep it as it is; with me, every number there is. Something that can't be changed and helps nobody decide stays off it.
import { lazy, Suspense, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import type { Value } from "../machine/family";
import { rows } from "../machine/model";
import { STUFF } from "../machine/stuff";
import type { Can, PartFacts } from "../studio/about";
import type { Studio } from "../studio/client";
import { knobs, say, turn, WAY, type Knob, type Made, type Plan } from "../studio/plan";
import { cap, Card, Fold, low } from "./bits";
import { Grown } from "./Grown";
import { Care, Looking, Piece } from "./Piece";
import { hands, type Pilot } from "./pilot";
import "./part.css";

const MadeFrom = lazy(() => import("./Materials").then((m) => ({ default: m.MadeFrom })));
export const HOW: Record<string, string> = { print: "3D printed", cut: "Cut", saw: "Sawn", turn: "Turned", weld: "Welded", sew: "Sewn", fold: "Folded", knit: "Knitted", cast: "Cast", shape: "Shaped", cook: "Cooked" };

/** Keeps these settings as they are now, or gives them back to the Bench. It's the very same design either way. */
export function keptAs(p: Plan, keys: string[], on: boolean): Plan { if (!on) return { ...p, locked: p.locked.filter((k) => !keys.includes(k)) }; const now = Object.fromEntries(knobs(p).filter((k) => keys.includes(k.key) && !WAY.test(k.key)).map((k) => [k.key, k.now])); return { ...turn(p, now), locked: [...new Set([...p.locked, ...Object.keys(now)])] }; }

const known = new WeakMap<Plan, Map<string, PartFacts | null>>();
/** What this part can do and which settings change it. A worker tries each setting, which takes a second or three the first time. Undefined while it does, null when it couldn't. */
export function usePart(studio: Studio, plan: Plan, key?: string): PartFacts | null | undefined {
  const [, again] = useState(0), had = key === undefined ? undefined : known.get(plan)?.get(key);
  /* It isn't stopped when somebody looks at another part: the worker keeps what it found, and the next part needs the same. */ useEffect(() => { if (key === undefined || known.get(plan)?.has(key)) return; let on = true; const keep = (f: PartFacts | null) => { known.set(plan, (known.get(plan) ?? new Map<string, PartFacts | null>()).set(key, f)); if (on) again((n) => n + 1); }; void studio.run<{ part: PartFacts }, { do: "part"; plan: Plan; key: string }>({ do: "part", plan, key }, {}).then((r) => keep(r.part), () => keep(null)); return () => { on = false; }; }, [plan, key, studio]); return had;
}

/** A piece of a design made from scratch: what `Piece` takes, with its settings sorted. */
export type Scratch = Omit<ComponentProps<typeof Piece>, "rows" | "children" | "close" | "busy"> & { /** Settings that really change it, and the ones that hardly do. How many there are comes first. */ most: Knob[]; least?: Knob[]; /** What else a setting changes, in a few words. */ also?: (k: Knob) => string | undefined };
export type PartCardProps = {
  who: Pilot; plan: Plan; b: Made; studio: Studio;
  /** The picked item's `key`. For a piece made from scratch it's the key of one of its items. */ part: string;
  scratch?: Scratch; busy?: boolean; /** Something fails that this card says nothing about, and a way to it. */ trouble?: ReactNode;
  /** What one of them costs. NaN until that's known. */ price?: number;
  /** Shaping it to its loads, when that can be done. `plain` puts the usual one back. */ grown?: Omit<ComponentProps<typeof Grown>, "busy" | "children"> & { plain: () => void };
  /** One setting as a row: the page's own `rowOf`. */ row: (k: Knob, also?: string) => ReactNode;
  /** Words about this part. They go the same way as words typed with it picked. */ say: (words: string) => void;
  set: (key: string, v: Value) => void;
  /** The same design with other settings held still. Nothing needs building again. */ keep: (next: Plan) => void;
  /** Where its buttons go. One that's left out isn't offered. */ open: { colour?: () => void; drawing?: () => void; outline?: () => void; program?: () => void; library?: (id: string) => void };
  /** More quiet buttons, after the card's own. */ also?: ReactNode; close: () => void;
};

export function PartCard({ who, plan, b, studio, part, scratch, busy, trouble, price, grown, row, say: tell, set, keep, open, also, close }: PartCardProps) {
  const item = b.m.items.find((i) => i.key === part), facts = usePart(studio, plan, scratch || !item || item.own ? undefined : part), both = hands(who, "both"), me = hands(who, "me"); if (!item) return null;
  const only = !!b.m.only, made = item.how !== "buy" && !item.own, stuff = item.mat ? STUFF[item.mat].name : "", all = knobs(plan), by = (l: string[] = []) => l.flatMap((k) => all.find((x) => x.key === k) ?? []);
  const idle = !scratch && !item.own && facts === undefined, own = scratch ? [...scratch.most, ...(scratch.least ?? [])] : by(facts?.keys), main = scratch ? scratch.most : by(facts?.main), rest = own.filter((k) => !main.includes(k)), still = own.filter((k) => !WAY.test(k.key)), kept = still.length > 0 && still.every((k) => plan.locked.includes(k.key)), rowed = (l: Knob[]) => l.map((k) => row(k, scratch?.also?.(k)));
  const chip = (id: string, name: string, act: () => void) => <button key={id} className="b-alt" disabled={busy} onClick={act}>{name}</button>, press = (c: Can) => (c.page === "colour" ? open.colour?.() : c.set ? set(c.set.key, c.set.to) : c.words && tell(c.words));
  const chips = scratch ? [...(!scratch.s.drawn ? [chip("up", "Bigger", () => scratch.act("bigger")), chip("down", "Smaller", () => scratch.act("smaller"))] : scratch.most.some((k) => "min" in k && !k.key.startsWith("n-")) ? [chip("up", "Bigger", () => tell("Make it bigger")), chip("down", "Smaller", () => tell("Make it smaller"))] : []), ...(scratch.others ? [chip("other", "Another material", () => scratch.act("other"))] : []), ...(open.colour ? [chip("colour", "Another colour", open.colour)] : []), chip("out", "Take it out", () => scratch.act("out"))] : (facts?.can ?? []).filter((c) => c.page !== "colour" || open.colour).map((c) => chip(c.id, c.name, () => press(c)));
  const holding = both && still.length > 0 && <label className="pc-keep"><span>Keep this as it is<small>{kept ? "The rest works round it." : "The Bench may still change it."}</small></span><input type="checkbox" role="switch" checked={kept} disabled={busy} onChange={(e) => keep(keptAs(plan, still.map((k) => k.key), e.target.checked))} /></label>;
  const quiet = <div className="u-row">{me && open.outline && <button className="u-quiet" onClick={open.outline}>Edit its outline</button>}{me && made && !only && open.drawing && <button className="u-quiet" onClick={open.drawing}>See its drawing</button>}{me && open.colour && (scratch || (!idle && !chips.some((c) => c.key === "colour"))) && <button className="u-quiet" onClick={open.colour}>Change its colour</button>}{me && open.program && <button className="u-quiet" onClick={open.program}>Its line in the drawing</button>}{both && grown?.got && <button className="u-quiet" disabled={busy} onClick={grown.plain}>Put the plain one back</button>}{also}</div>, from = me && !item.own && !only && <Suspense fallback={null}><MadeFrom mat={item.mat} how={item.how} open={open.library} /></Suspense>;
  if (scratch && me) { const { most, least = [], also: _, ...p } = scratch; return <Piece {...p} busy={busy} close={close} rows={<>{trouble}{most.length > 0 && <div>{rowed(most)}</div>}</>}>{least.length > 0 && <Fold title={`${least.length} more that hardly ${least.length > 1 ? "change" : "changes"} it`}>{rowed(least)}</Fold>}{holding}{from}{quiet}</Piece>; }
  const s = scratch?.s, bad = scratch?.wrong, title = s ? cap(s.name) : both ? item.name : item.name.split(/,\s/)[0], line = s?.does ? cap(s.does).replace(/([^.!?])$/, "$1.") : item.own ? "Yours already" : s ? (s.shape === "bought" ? "Bought" : cap(s.of)) : made ? `${HOW[item.how] ?? cap(item.how)}${stuff ? ` ${item.how === "print" ? "in" : "from"} ${low(stuff)}` : ""}` : "Bought";
  const stuck = !scratch && !idle && !chips.length && !own.length, about = me ? rows(b).find((r) => r.type === item.type) : undefined;
  const told = about && <><dl className="u-nums">{about.size && <div className={about.size.length > 15 ? "wide" : undefined}><dt>Size</dt><dd>{about.size}</dd></div>}{!grown?.got && <div><dt>Weighs</dt><dd>{about.kg < 1 ? say(about.kg * 1000, "g") : say(about.kg, "kg")}</dd></div>}{about.qty > 1 && <div><dt>How many</dt><dd>{about.qty}</dd></div>}{about.varies ? <div><dt>{made ? "Material" : "About"}</dt><dd>Varies</dd></div> : price !== undefined && !(price <= 0) && <div><dt>{made ? "Material" : "About"}</dt><dd>{Number.isNaN(price) ? "…" : <>${price >= 20 ? Math.round(price) : price.toFixed(2)}{about.qty > 1 ? " each" : ""}</>}</dd></div>}</dl>{item.fix && <dl className="u-nums one"><div><dt>How it goes on</dt><dd className="says">{cap(item.fix)}</dd></div></dl>}{item.note && <p className="u-dim">{item.note.replace(/\.?$/, ".")}</p>}</>;
  return <Card title={title} line={line} close={close} label={s ? "One piece" : "One part"} tone={bad ? "bad" : undefined}>
    {bad && <p className="u-bad">{bad.says}</p>}{bad?.looking && <Looking />}{bad?.cure && <button className="u-go" disabled={busy} onClick={bad.cure[1]}>{bad.cure[0]}</button>}{trouble}
    {idle ? <div className="u-four pc-can pc-wait" role="status" aria-label="Seeing what it can do"><i /><i /><i /><i /></div> : chips.length > 0 && <div className="u-four pc-can">{chips}</div>}
    {stuck && !me && <p className="u-dim">{item.own ? "It's yours, so nothing about it changes." : "It's picked to suit the rest, so there's nothing to set on it."}</p>}
    {both && main.length > 0 && <div>{rowed(main)}</div>}{me && rest.length > 0 && <Fold title={`${rest.length} more ${rest.length > 1 ? "settings" : "setting"} that ${rest.length > 1 ? "change" : "changes"} it`}>{rowed(rest)}</Fold>}{holding}
    {grown && (me || (both && grown.got)) ? <Grown load={grown.load} got={grown.got} not={grown.not} mat={grown.mat} grow={grown.grow} look={grown.look} busy={!!busy}>{told}</Grown> : told}
    {/* What could hurt somebody is on the card whoever decides. */ scratch?.care && scratch.care.length > 0 && <Care l={scratch.care} />}
    {from}{quiet}</Card>;
}
