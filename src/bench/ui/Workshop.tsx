// Your workshop: the tools and machines you have, down to make and model, and a browser for adding more.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MATERIALS, TOOLS, type ToolId } from "../materials";
import { addOwn, isListed, loadInventory, ownedKind, ownedName, OWN, recommendedTools, roomTools, searchTools, storeInventory, withLike, withTool, withoutTool, type Inventory, type KindName, type Owned } from "../materials/owned";
import { TOOL_IDS } from "../materials/tools";
import { canMake, toolCost } from "../materials/workshop";
import type { ShopPlan } from "../shop/plan";
import type { Engine } from "../sim/engine";
import { cap } from "./bits";
import { ShopDesigner } from "./ShopDesign";
import "./workshop.css";

const low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1),
  usd = (v: number) => (v >= 10 ? "$" + Math.round(v).toLocaleString("en-GB") : "$" + v.toFixed(2));

/** Which tool they lack would open up the most materials. */
const nextBuy = (tools: readonly ToolId[]) => {
  const all = Object.values(MATERIALS),
    now = all.filter((m) => canMake(m.id, m.how, tools).can === "yes").length;
  let best: { id: ToolId; more: number; each: number } | null = null;
  const wanted = new Set(all.flatMap((m) => canMake(m.id, m.how, tools).get));
  for (const id of wanted) {
    const more = all.filter((m) => canMake(m.id, m.how, [...tools, id]).can === "yes").length - now,
      each = more / Math.sqrt(toolCost(id) + 5);
    if (more > 0 && (!best || each > best.each)) best = { id, more, each };
  }
  return { now, all: all.length, best };
};

// ---- the shapes tools are drawn as ----
const KINDKEY: Record<KindName, string> = {
  "Measure and mark": "measure",
  "Hand tools": "hand",
  "Heat and glue": "heat",
  "Cloth, leather and clay": "cloth",
  "Power tools": "power",
  Machines: "machines",
  "Printers and lasers": "print",
  Electronics: "electronics",
  Robotics: "robotics",
  "Safety gear": "safety",
  "Your own": "own",
};
const KINDS: readonly KindName[] = [...new Set(TOOL_IDS.map((id) => TOOLS[id].kind)), OWN];
type CatalogKind = Exclude<KindName, typeof OWN>;
const CATS: readonly CatalogKind[] = KINDS.filter((k): k is CatalogKind => k !== OWN);
const GLYPH: Record<string, ReactNode> = {
  measure: (
    <>
      <path d="M4 15.5 15.5 4 20 8.5 8.5 20Z" />
      <path d="M8.5 11l2 2M11.5 8l2 2" />
    </>
  ),
  hand: (
    <>
      <rect x="10.5" y="3" width="3" height="8.5" rx="1" />
      <path d="M12 11.5V21M9.5 18.5h5" />
    </>
  ),
  heat: <path d="M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3.6 2.6-5 .4 1.4 1.4 2 2 1.5C11 7 11 5 12 3z" />,
  cloth: (
    <>
      <circle cx="6" cy="7" r="2.2" />
      <circle cx="6" cy="17" r="2.2" />
      <path d="M8 8.5 20 19M8 15.5 20 5" />
    </>
  ),
  power: <path d="M13 2.5 5.5 13.5h5.2l-.9 8 8.7-12.5h-5z" />,
  machines: (
    <>
      <circle cx="12" cy="12" r="3.3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
    </>
  ),
  print: (
    <>
      <path d="M7 9V4h10v5" />
      <rect x="4" y="9" width="16" height="7" rx="1.6" />
      <rect x="8" y="14" width="8" height="6" rx="1" />
    </>
  ),
  electronics: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </>
  ),
  robotics: (
    <>
      <path d="M4 20h7M7.5 20v-4l6-5 4 4M13.5 11l3-6 2.5 1.5" />
      <circle cx="7.5" cy="16" r="1.2" />
      <circle cx="13.5" cy="11" r="1.2" />
    </>
  ),
  safety: <path d="M12 3.2l7 2.8v6c0 4-3 7.1-7 9-4-1.9-7-5-7-9V6z" />,
  own: <path d="M12 3l2.2 6.3L20.5 12l-6.3 2.2L12 21l-2.2-6.8L3.5 12l6.3-2.7z" />,
};
const Icon = ({ k, size = 18 }: { k: KindName; size?: number }) => (
  <svg className={"w-icon k-" + KINDKEY[k]} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <g className="w-glyph">{GLYPH[KINDKEY[k]]}</g>
  </svg>
);
const ToolsMenu = () => {
  const m = TOOL_IDS.reduce((m, id) => {
    const k = TOOLS[id].kind;
    return m.set(k, [...(m.get(k) ?? []), id]);
  }, new Map<string, ToolId[]>());
  return (
    <>
      {[...m].map(([k, ids]) => (
        <optgroup key={k} label={k}>
          {ids.map((id) => (
            <option key={id} value={id}>
              {TOOLS[id].name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
};

function ToolCards({ ids, have, add }: { ids: readonly ToolId[]; have: ReadonlySet<ToolId>; add: (id: ToolId) => void }) {
  return (
    <ul className="w-grid">
      {ids.map((id) => {
        const t = TOOLS[id],
          has = have.has(id);
        return (
          <li key={id}>
            <Icon k={t.kind} />
            <span className="w-n">
              <strong>{t.name}</strong>
              <small>{t.does}</small>
              <small className="w-eg">
                {t.kind} · Priced as: {t.eg}
              </small>
            </span>
            <button className="b-alt" disabled={has} onClick={() => add(id)}>
              {has ? "Added" : "Add"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The page title is the active workshop's name, editable in place. */
function ShopTitle({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  return (
    <input
      className="w-title-input"
      aria-label="Workshop name"
      value={text}
      onChange={(x) => setText(x.target.value)}
      onBlur={() => {
        const v = text.trim().slice(0, 80);
        if (v && v !== name) onRename(v);
        else setText(name);
      }}
      onKeyDown={(x) => {
        if (x.key === "Enter") x.currentTarget.blur();
        if (x.key === "Escape") {
          setText(name);
          x.currentTarget.blur();
        }
      }}
    />
  );
}

/** The tools they have, with a browser for the rest. set keeps the ticks the Bench designs with in step. */
export function Workshop({
  tools,
  set,
  shops,
  shopId,
  onShopId,
  onNewShop,
  onSaveShop,
  onRenameShop,
  onRemoveShop,
  engine,
}: {
  tools: ToolId[];
  set: (l: ToolId[]) => void;
  shops: { id: string; plan: ShopPlan }[];
  shopId: string | null;
  onShopId: (id: string | null) => void;
  onNewShop: () => void;
  onSaveShop: (id: string, plan: ShopPlan) => void;
  onRenameShop: (id: string, name: string) => void;
  onRemoveShop: (id: string) => void;
  engine: Engine | null;
}) {
  const [tab, setTab] = useState<"layout" | "tools">("layout"),
    chosen = shops.find((s) => s.id === shopId) ?? shops[0] ?? null,
    [inventory, setInventory] = useState<Inventory>(() => loadInventory(localStorage, tools)),
    [words, setWords] = useState(""),
    [kind, setKind] = useState<"All" | CatalogKind>("All"),
    [own, setOwn] = useState(false),
    [name, setName] = useState(""),
    [like, setLike] = useState<ToolId | "">("");
  const put = (next: Inventory) => {
    setInventory(next);
    storeInventory(next, localStorage);
    const ids = roomTools(next);
    if (ids.length !== tools.length || ids.some((t, i) => t !== tools[i])) set(ids);
  };
  /* Tools ticked elsewhere, like a file from the app, join the workshop; ones taken away leave it. */
  useEffect(() => {
    const ids = roomTools(inventory);
    if (ids.length === tools.length && ids.every((t, i) => t === tools[i])) return;
    const keep = new Set(tools),
      items: Owned[] = [];
    for (const x of inventory.items) {
      if (isListed(x)) {
        if (keep.has(x.id)) items.push(x);
      } else items.push({ name: x.name, ...(x.model ? { model: x.model } : {}), ...(x.like && keep.has(x.like) ? { like: x.like } : {}) });
    }
    const had = new Set(roomTools({ ...inventory, items }));
    for (const t of tools) if (!had.has(t)) items.push({ id: t });
    const next = { ...inventory, items };
    setInventory(next);
    storeInventory(next, localStorage);
  }, [inventory, tools]);
  const haveIds = useMemo(() => new Set(inventory.items.flatMap((x) => (isListed(x) ? [x.id] : []))), [inventory.items]),
    next = useMemo(() => nextBuy(tools), [tools]),
    rec = useMemo(() => recommendedTools(inventory, 8), [inventory]),
    counts = useMemo(() => {
      const m = new Map<string, number>();
      for (const id of TOOL_IDS) {
        const k = TOOLS[id].kind;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return m;
    }, []),
    shown = useMemo(() => {
      if (words.trim()) return searchTools(words);
      return kind === "All" ? [...TOOL_IDS] : TOOL_IDS.filter((id) => TOOLS[id].kind === kind);
    }, [words, kind]),
    have = useMemo(() => {
      const g = new Map<KindName, { item: Owned; at: number }[]>();
      inventory.items.forEach((item, at) => {
        const k = ownedKind(item);
        g.set(k, [...(g.get(k) ?? []), { item, at }]);
      });
      return KINDS.flatMap((k) => {
        const list = g.get(k);
        return list ? [{ kind: k, list }] : [];
      });
    }, [inventory.items]);
  const add = (id: ToolId) => {
      put(withTool(inventory, id));
      setWords("");
      setKind("All");
    },
    saveOwn = () => {
      put(addOwn(inventory, name, undefined, like || undefined));
      setName("");
      setLike("");
      setOwn(false);
    };
  return (
    <main className="w-shop">
      <header className="w-top">
        <div>
          {tab === "layout" && chosen ? <ShopTitle name={chosen.plan.name} onRename={(name) => onRenameShop(chosen.id, name)} /> : <h1>Your workshop</h1>}
          <p>Design the room, then say what you have in it. It all stays in this browser.</p>
        </div>
        <div className="w-tabs" role="tablist" aria-label="Workshop sections">
          <button role="tab" aria-selected={tab === "layout"} onClick={() => setTab("layout")}>
            Workshop layout
          </button>
          <button role="tab" aria-selected={tab === "tools"} onClick={() => setTab("tools")}>
            Tools and machines
          </button>
        </div>
      </header>
      {tab === "layout" ? (
        <section className="w-section w-layout" aria-label="Workshop layout">
          <div className="w-bar">
            <div className="w-shop-picks" role="group" aria-label="Your workshop designs">
              {shops.length === 0 && <span className="w-empty">No workshop yet.</span>}
              {shops.map((s) => (
                <button key={s.id} aria-pressed={chosen?.id === s.id} onClick={() => onShopId(s.id)}>
                  {s.plan.name}
                </button>
              ))}
            </div>
            <div className="w-bar-actions">
              {chosen && (
                <button
                  className="w-del"
                  onClick={() => {
                    if (typeof confirm !== "function" || confirm(`Delete “${chosen.plan.name}”?`)) onRemoveShop(chosen.id);
                  }}
                >
                  Delete
                </button>
              )}
              <button className="w-new" onClick={onNewShop}>
                + New workshop
              </button>
            </div>
          </div>
          {chosen ? (
            <ShopDesigner key={chosen.id} plan={chosen.plan} onChange={(next) => onSaveShop(chosen.id, next)} engine={engine} />
          ) : (
            <div className="w-emptycard">
              <h2>Plan your workshop</h2>
              <p>Set the room size, doors, windows, sockets and power supply, then check the layout, air, power, safety and cost.</p>
              <button className="w-new" onClick={onNewShop}>
                + New workshop
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          <p className="w-can" role="status">
            You can work {next.now} of the {next.all} materials with these.{next.best && " " + cap(TOOLS[next.best.id].name) + ", about " + usd(toolCost(next.best.id)) + ", would add " + next.best.more + " more."}
          </p>
          <section className="w-section w-have" aria-labelledby="w-have-title">
            <header>
              <div>
                <h2 id="w-have-title">Your tools and machines</h2>
                <p>Everything the Bench knows you have for making things.</p>
              </div>
            </header>
            {have.length === 0 ? (
              <p className="w-empty">Nothing here yet. Add a tool from the recommendations or browse the full list below.</p>
            ) : (
              have.map(({ kind, list }) => (
                <fieldset key={kind}>
                  <legend>
                    <Icon k={kind} /> {kind} <small>{list.length}</small>
                  </legend>
                  <ul>
                    {list.map(({ item, at }) => (
                      <li key={at} className={isListed(item) ? undefined : "w-mine"}>
                        <Icon k={ownedKind(item)} />
                        <span className="w-n">
                          <strong>{ownedName(item)}</strong>
                          <small>{isListed(item) ? TOOLS[item.id].does : item.like ? "Works like a " + low(TOOLS[item.like].name) : "Not like anything the Bench lists yet"}</small>
                        </span>
                        {!isListed(item) && (
                          <select aria-label={"What " + item.name + " is most like"} value={item.like ?? ""} onChange={(x) => put(withLike(inventory, at, x.target.value ? (x.target.value as ToolId) : undefined))}>
                            <option value="">Most like: nothing</option>
                            <ToolsMenu />
                          </select>
                        )}
                        <button className="u-quiet" onClick={() => put(withoutTool(inventory, at))} aria-label={"Remove " + ownedName(item)}>
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              ))
            )}
          </section>
          <section className="w-section w-rec" aria-labelledby="w-rec-title">
            <header>
              <div>
                <h2 id="w-rec-title">Recommended tools</h2>
                <p>The tools most home workshops reach for first.</p>
              </div>
            </header>
            {rec.length ? <ToolCards ids={rec} have={haveIds} add={add} /> : <p className="w-empty">You have our top recommendations. Browse below for more.</p>}
          </section>
          <section className="w-section w-browse" aria-labelledby="w-browse-title">
            <header>
              <div>
                <h2 id="w-browse-title">Browse tools and machines</h2>
                <p>Search by name or job, or pick a group to see everything.</p>
              </div>
            </header>
            <input
              type="search"
              aria-label="Search tools and machines"
              placeholder="Search all tools and machines: drill, jigsaw, Makita…"
              value={words}
              onChange={(x) => {
                setWords(x.target.value);
                if (x.target.value.trim()) setKind("All");
              }}
            />
            <div className="w-kinds" role="group" aria-label="Tool group">
              <button
                aria-pressed={kind === "All"}
                onClick={() => {
                  setKind("All");
                  setWords("");
                }}
              >
                All <small>{TOOL_IDS.length}</small>
              </button>
              {CATS.map((k) => (
                <button
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    setWords("");
                  }}
                >
                  {k} <small>{counts.get(k) ?? 0}</small>
                </button>
              ))}
            </div>
            {words.trim() && shown.length > 0 && (
              <p className="w-count" role="status">
                {shown.length} matching {shown.length === 1 ? "tool" : "tools"}.
              </p>
            )}
            {shown.length ? <ToolCards ids={shown} have={haveIds} add={add} /> : <p className="w-empty">Nothing on the list matches “{words.trim()}”. Add it as a tool of your own below.</p>}
            {own ? (
              <div className="w-own">
                <label>
                  Name
                  <input value={name} onChange={(x) => setName(x.target.value)} placeholder="e.g. Multifunction workbench" />
                </label>
                <label>
                  Works most like
                  <select value={like} onChange={(x) => setLike(x.target.value as ToolId | "")}>
                    <option value="">Nothing on the list yet</option>
                    <ToolsMenu />
                  </select>
                </label>
                <button className="b-alt" disabled={!name.trim()} onClick={saveOwn}>
                  Add to my workshop
                </button>
                <button className="u-quiet w-cancel" onClick={() => setOwn(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className="u-quiet w-own-open"
                onClick={() => {
                  setOwn(true);
                  if (words.trim()) setName((n) => n || words.trim().slice(0, 60));
                }}
              >
                Add a tool that isn’t on the list…
              </button>
            )}
          </section>
        </>
      )}
    </main>
  );
}
