// A shelf of real parts to browse while designing: search the catalogue, check the size, weight and price, and pick one for the AI to use.
import { useEffect, useMemo, useRef, useState } from "react";
import { PARTS, type RealPart, findParts, partKinds } from "../parts/catalog";

const KINDS = partKinds(16);
const mm = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, "") : String(Math.round(v)));
/** Wide × deep × tall, the way the rest of the Bench gives a size. */
const sizeOf = (s?: readonly number[]) => (!s ? "size not measured" : `${mm(s[1])} × ${mm(s[0])} × ${mm(s[2])} mm`);
const weigh = (kg?: number) => {
  if (kg === undefined) return "";
  const g = kg * 1000;
  return g >= 1000 ? `${kg.toFixed(2).replace(/\.?0+$/, "")} kg` : g < 1 ? "<1 g" : `${Math.round(g)} g`;
};

const dollars = (v?: number) => (v === undefined ? "Price varies" : `$${v.toFixed(2)}`);

/** A dialog that searches every real part the Bench knows. `about` is the picked piece, when the part is for one. */
export function PartBrowser({ about, busy, onUse, close }: { about?: string; busy?: boolean; onUse: (p: RealPart) => void; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null),
    field = useRef<HTMLInputElement>(null),
    [q, setQ] = useState("");
  useEffect(() => {
    const d = box.current;
    if (d && !d.open) d.showModal();
    field.current?.focus();
  }, []);
  const found = useMemo(() => findParts(q, 80), [q]),
    trim = q.trim(),
    shut = () => box.current?.close();
  return (
    <dialog ref={box} className="u-dialog pb" aria-label="Real parts" onClose={close}>
      <button type="button" className="u-x" onClick={shut} aria-label="Close">
        ×
      </button>
      <h2>Real parts</h2>
      <p className="pb-intro">{about ? `Pick a real part to use for the ${about}. The design will use its real size, and its weight and price when known.` : `Search ${PARTS.length} real parts and standard hardware. Pick one and the AI will put it in the design.`}</p>
      <input ref={field} className="pb-q" type="search" value={q} autoFocus placeholder='Try "servo", "M3 screw", "gear" or "324"' aria-label="Search real parts" onChange={(e) => setQ(e.target.value)} />
      {!trim && (
        <div className="pb-kinds">
          {KINDS.map(({ kind, count }) => (
            <button type="button" key={kind} onClick={() => setQ(kind)}>
              {kind.charAt(0).toUpperCase() + kind.slice(1)} <small>{count}</small>
            </button>
          ))}
        </div>
      )}
      {trim ? (
        <p className="pb-count" role="status">
          {found.length ? `${found.length} part${found.length === 1 ? "" : "s"} matching "${trim}"` : `No part matches "${trim}". Try a simpler word like servo, motor or switch.`}
        </p>
      ) : null}
      {(!trim || found.length > 0) && (
        <ul className="pb-list">
          {(trim ? found : PARTS.slice(0, 40)).map((p) => (
            <li key={p.id} className="pb-row">
              <div className="pb-main">
                <strong>{p.name}</strong>
                {p.about && <span>{p.about}</span>}
                <small>
                  {sizeOf(p.size)} · {weigh(p.kg) ? `${weigh(p.kg)} · ` : ""}
                  {dollars(p.price)} · {p.maker}
                  {p.sku ? ` ${p.sku}` : ""} ·{" "}
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {p.id.startsWith("adafruit-") ? "Shop page" : "Model page"}
                  </a>
                </small>
              </div>
              <button
                type="button"
                className="u-go pb-use"
                disabled={busy}
                onClick={() => {
                  shut();
                  onUse(p);
                }}
              >
                {about ? "Use for this piece" : "Use this part"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="pb-note">Shop parts come from Adafruit's CAD Parts collection; standard screws, bearings, gears and the rest come from step.parts, where each model keeps its own upstream licence. Standard parts are bought from any supplier, so their price varies.</p>
    </dialog>
  );
}
