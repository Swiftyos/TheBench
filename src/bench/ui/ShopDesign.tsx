// The workshop designer: the room, its doors, windows and sockets, the supply, the rack layout and the studies that check it.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Finding } from "../lab/finding";
import type { AirResult } from "../lab/shop/air";
import { shopAir } from "../lab/shop/air";
import type { CostResult } from "../lab/shop/cost";
import { shopCost } from "../lab/shop/cost";
import type { LayoutResult } from "../lab/shop/layout";
import { layout } from "../lab/shop/layout";
import type { PowerResult } from "../lab/shop/power";
import { shopPower } from "../lab/shop/power";
import type { RunResult } from "../lab/shop/run";
import { runShop } from "../lab/shop/run";
import type { SafetyResult } from "../lab/shop/safety";
import { shopSafety } from "../lab/shop/safety";
import { KNOBS, readLayout, setKnobs, type Knob } from "../shop/layout";
import type { ShopPlan } from "../shop/plan";
import { addDoor, addSocket, addWindow, dropDoor, dropSocket, dropWindow, editDoor, editSocket, editWindow, readSite, readSupply, setRoom, setSupply, SOCKET_KINDS, SUPPLY_TYPES, WALLS, wallLength, type SiteDoor, type SiteSocket, type SiteWindow, type SupplyType, type Wall } from "../shop/site";
import type { Engine } from "../sim/engine";
import { CostPanel } from "./Cost";
import { PowerPanel } from "./Power";
import { RunPanel } from "./Run";
import { SafetyPanel } from "./Safety";
import "./shopdesign.css";

type Checks = {
  plan: ShopPlan;
  power?: PowerResult;
  run?: RunResult;
  safety?: SafetyResult;
  cost?: CostResult;
  layout?: LayoutResult;
  air?: AirResult;
  errors: { study: string; says: string }[];
};

const saysOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const f2 = (v: number) => String(Number(v.toFixed(2)));

/** A number box that waits for the person to finish typing before it changes the plan. */
function NumField({ label, value, unit, step = 0.01, min, onCommit, wide }: { label: string; value: number; unit?: string; step?: number; min?: number; onCommit: (v: number) => void; wide?: boolean }) {
  const [text, setText] = useState(f2(value));
  useEffect(() => setText(f2(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n)) return setText(f2(value));
    if (n !== value) onCommit(n);
  };
  return (
    <label className={"sd-num" + (wide ? " sd-wide" : "")}>
      <span>{label}</span>
      <span className="sd-input">
        <input
          type="number"
          value={text}
          step={step}
          min={min}
          onChange={(x) => setText(x.target.value)}
          onBlur={commit}
          onKeyDown={(x) => {
            if (x.key === "Enter") x.currentTarget.blur();
          }}
        />
        {unit && <i>{unit}</i>}
      </span>
    </label>
  );
}

/** A text box that waits for the person to finish typing before it changes the plan. */
function TextField({ label, value, onCommit, className }: { label: string; value: string; onCommit: (v: string) => void; className?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    const v = text.trim().slice(0, 60);
    if (!v || v === value) return setText(value);
    onCommit(v);
  };
  return (
    <input
      className={className}
      aria-label={label}
      value={text}
      onChange={(x) => setText(x.target.value)}
      onBlur={commit}
      onKeyDown={(x) => {
        if (x.key === "Enter") x.currentTarget.blur();
      }}
    />
  );
}

/** The floor seen from above, with the rack rows, every door, window and socket where the plan puts them. */
function FloorPlan({ plan }: { plan: ShopPlan }) {
  let L: ReturnType<typeof readLayout>;
  try {
    L = readLayout(plan);
  } catch {
    return null;
  }
  const site = readSite(plan, L),
    W = 1000,
    x0 = 58,
    y0 = 54,
    padR = 70,
    bottom = 44,
    w = W - x0 - padR,
    h = Math.max(120, Math.min(250, (w * L.innerW) / L.innerL)),
    rack = Math.max(0, (Math.min(L.rackD, L.innerW / 2) / L.innerW) * h),
    frontage = Math.max(0, L.innerL - 2 * L.endZone),
    n = Math.floor(frontage / L.bayW + 1e-9),
    spare = frontage - n * L.bayW,
    start = x0 + ((L.endZone + spare / 2) / L.innerL) * w,
    bayW = (L.bayW / L.innerL) * w;
  const along = (wall: Wall, at: number, len: number) => {
    if (wall === "north" || wall === "south") {
      const y = wall === "north" ? y0 : y0 + h,
        x = x0 + (at / L.innerL) * w,
        half = Math.max(3, (len / (2 * L.innerL)) * w);
      return { x1: Math.max(x0, x - half), y1: y, x2: Math.min(x0 + w, x + half), y2: y };
    }
    const x = wall === "west" ? x0 : x0 + w,
      y = y0 + (at / L.innerW) * h,
      half = Math.max(3, (len / (2 * L.innerW)) * h);
    return { x1: x, y1: Math.max(y0, y - half), x2: x, y2: Math.min(y0 + h, y + half) };
  };
  const dot = (wall: Wall, at: number) => {
    if (wall === "north") return { cx: x0 + (at / L.innerL) * w, cy: y0 + 13 };
    if (wall === "south") return { cx: x0 + (at / L.innerL) * w, cy: y0 + h - 13 };
    if (wall === "west") return { cx: x0 + 13, cy: y0 + (at / L.innerW) * h };
    return { cx: x0 + w - 13, cy: y0 + (at / L.innerW) * h };
  };
  const bays = Array.from({ length: Math.max(0, n - 1) }, (_, k) => start + (k + 1) * bayW),
    aisle = h - 2 * rack;
  return (
    <div className="sd-plan-wrap">
      <svg className="sd-plan" viewBox={`0 0 ${W} ${y0 + h + bottom}`} role="img" aria-label="Workshop floor plan">
        <defs>
          <pattern id="sd-plan-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="#ffffff0a" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x={x0} y={y0} width={w} height={h} rx={4} fill="#17191b" stroke="#7b8086" strokeWidth={3} />
        <rect x={x0 + 1.5} y={y0 + 1.5} width={w - 3} height={h - 3} fill="url(#sd-plan-grid)" />
        {rack > 0 && (
          <>
            <rect x={x0 + 1.5} y={y0 + 1.5} width={w - 3} height={rack} fill="#30353a" />
            <rect x={x0 + 1.5} y={y0 + h - rack - 1.5} width={w - 3} height={rack} fill="#30353a" />
            {bays.map((x, k) => (
              <g key={k} stroke="#4a5056" strokeWidth={1}>
                <line x1={x} y1={y0 + 1.5} x2={x} y2={y0 + rack} />
                <line x1={x} y1={y0 + h - rack - 1.5} x2={x} y2={y0 + h - 1.5} />
              </g>
            ))}
            <line x1={start} y1={y0 + h / 2} x2={start + (n - 1) * bayW} y2={y0 + h / 2} stroke="#4a5056" strokeDasharray="2 7" />
            {aisle >= 28 && (
              <>
                <rect x={x0 + w / 2 - 42} y={y0 + h / 2 - 8} width={84} height={16} fill="#17191b" />
                <text x={x0 + w / 2} y={y0 + h / 2 + 3.5} textAnchor="middle" fontSize={9} letterSpacing={1.3} fill="#7a7f85">
                  CLEAR AISLE
                </text>
              </>
            )}
          </>
        )}
        {site.windows.map((wi) => {
          const l = along(wi.wall, wi.at, wi.width);
          return <line key={wi.id} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#6fb7e8" strokeWidth={6} strokeLinecap="round" />;
        })}
        {site.doors.map((d) => {
          const l = along(d.wall, d.at, d.width);
          return <line key={d.id} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#b6e63a" strokeWidth={8} strokeLinecap="round" />;
        })}
        {site.sockets.map((s) => {
          const p = dot(s.wall, s.at);
          return <circle key={s.id} cx={p.cx} cy={p.cy} r={5} fill="#f0b429" stroke="#17191b" strokeWidth={1.5} />;
        })}
        <g stroke="#4f5459" strokeWidth={1}>
          <line x1={x0} y1={y0 + h + 18} x2={x0 + w} y2={y0 + h + 18} />
          <line x1={x0} y1={y0 + h + 12} x2={x0} y2={y0 + h + 24} />
          <line x1={x0 + w} y1={y0 + h + 12} x2={x0 + w} y2={y0 + h + 24} />
          <line x1={x0 + w + 20} y1={y0} x2={x0 + w + 20} y2={y0 + h} />
          <line x1={x0 + w + 14} y1={y0} x2={x0 + w + 26} y2={y0} />
          <line x1={x0 + w + 14} y1={y0 + h} x2={x0 + w + 26} y2={y0 + h} />
        </g>
        <text x={x0 + w / 2} y={y0 + h + 35} textAnchor="middle" fontSize={11} fill="#a3a49d">
          {f2(L.innerL)} m
        </text>
        <text x={x0 + w + 40} y={y0 + h / 2} textAnchor="middle" fontSize={11} fill="#a3a49d" transform={`rotate(90 ${x0 + w + 40} ${y0 + h / 2})`}>
          {f2(L.innerW)} m
        </text>
      </svg>
      <div className="sd-legend" aria-hidden="true">
        <span>
          <i className="lg-door" /> Doors {site.doors.length}
        </span>
        <span>
          <i className="lg-window" /> Windows {site.windows.length}
        </span>
        <span>
          <i className="lg-socket" /> Sockets {site.sockets.length}
        </span>
        <span>
          <i className="lg-rack" /> Racks
        </span>
        <span>
          <i className="lg-aisle" /> Clear aisle
        </span>
      </div>
    </div>
  );
}

/** Doors, windows or sockets as editable rows on the four walls. Each change is applied by the parent. */
function SiteRows<T extends { id: string; name: string; wall: Wall; at: number }>({
  title,
  rows,
  wallOf,
  atOf,
  commit,
  onAdd,
  onDrop,
  addLabel,
  children,
  room,
}: {
  title: string;
  rows: T[];
  wallOf: (r: T) => Wall;
  atOf: (r: T) => number;
  commit: (id: string, patch: Partial<T>) => void;
  onAdd: () => void;
  onDrop: (id: string) => void;
  addLabel: string;
  children: (r: T) => ReactNode;
  room: { innerL: number; innerW: number };
}) {
  return (
    <section className="sd-rows" aria-label={title}>
      <header>
        <h3>
          {title} <small>{rows.length}</small>
        </h3>
        <button className="sd-add" onClick={onAdd}>
          + {addLabel}
        </button>
      </header>
      {rows.length === 0 && <p className="sd-none">None yet.</p>}
      {rows.map((r) => (
        <div className="sd-row" key={r.id}>
          <div className="sd-row-top">
            <TextField className="sd-row-name" label={`Name for ${title.toLowerCase().replace(/s$/, "")}`} value={r.name} onCommit={(v) => commit(r.id, { name: v } as Partial<T>)} />
            <button className="sd-drop" onClick={() => onDrop(r.id)} aria-label={`Remove ${r.name}`}>
              Remove
            </button>
          </div>
          <div className="sd-row-fields">
            <label className="sd-sel">
              <span>Wall</span>
              <select aria-label={"Wall for " + r.name} value={wallOf(r)} onChange={(x) => commit(r.id, { wall: x.target.value } as Partial<T>)}>
                {WALLS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <NumField label={`Along wall (0–${f2(wallLength(room, wallOf(r)))} m)`} value={atOf(r)} unit="m" step={0.05} min={0} onCommit={(v) => commit(r.id, { at: v } as Partial<T>)} />
            {children(r)}
          </div>
        </div>
      ))}
    </section>
  );
}

function Findings({ title, findings }: { title: string; findings: Finding[] | undefined }) {
  if (!findings?.length) return null;
  const checks = findings.filter((f) => !f.advice && !f.unchecked),
    bad = checks.filter((f) => !f.ok),
    advice = findings.filter((f) => f.advice),
    unchecked = findings.filter((f) => f.unchecked),
    shown = [...bad, ...advice].slice(0, 2),
    rest = [...bad, ...advice].slice(2),
    state = bad.length ? "bad" : advice.length ? "warn" : checks.length ? "ok" : "idle",
    label = bad.length ? `${bad.length} failing` : advice.length ? `${advice.length} advice` : checks.length ? "All pass" : "Not checked";
  const Line = ({ f }: { f: Finding }) => (
    <p className={"sd-line " + (f.unchecked ? "unchecked" : f.advice ? "warn" : "bad")}>
      <span className="sd-tag">{f.unchecked ? "Not checked" : f.advice ? "Advice" : "Fail"}</span>
      <span>{f.says}</span>
    </p>
  );
  return (
    <section className={`sd-findings sd-f-${state}`} aria-label={title}>
      <header className="sd-f-head">
        <h3>{title}</h3>
        <span className="sd-pill">{label}</span>
      </header>
      <p className="sd-f-meta">
        {checks.length - bad.length} of {checks.length} checks pass
        {unchecked.length ? ` · ${unchecked.length} not checked` : ""}
      </p>
      {shown.map((f) => (
        <Line key={f.id} f={f} />
      ))}
      {bad.length === 0 && advice.length === 0 && checks.length > 0 && <p className="sd-line ok">Everything checked passes.</p>}
      {(rest.length > 0 || unchecked.length > 0) && (
        <details className="sd-more">
          <summary>{rest.length + unchecked.length} more</summary>
          {rest.map((f) => (
            <Line key={f.id} f={f} />
          ))}
          {unchecked.map((f) => (
            <Line key={f.id} f={f} />
          ))}
        </details>
      )}
    </section>
  );
}

export type ShopDesignerProps = {
  plan: ShopPlan;
  onChange: (plan: ShopPlan) => void;
  engine: Engine | null;
};

export function ShopDesigner({ plan, onChange, engine }: ShopDesignerProps) {
  const [error, setError] = useState(""),
    [checks, setChecks] = useState<Checks | null>(null),
    [busy, setBusy] = useState(false);
  const job = useRef(0);
  useEffect(
    () => () => {
      job.current++;
    },
    [],
  );

  let L: ReturnType<typeof readLayout>, site: ReturnType<typeof readSite>;
  try {
    L = readLayout(plan);
    site = readSite(plan, L);
  } catch (e) {
    return (
      <p className="sd-error" role="alert">
        This workshop plan can't be read: {saysOf(e)}
      </p>
    );
  }
  const supply = readSupply(plan, site),
    roomM = { innerL: L.innerL, innerW: L.innerW };
  const stale = !!checks && checks.plan !== plan,
    bays = Math.max(0, Math.floor((L.innerL - 2 * L.endZone) / L.bayW + 1e-9));

  const commit = (fn: (p: ShopPlan) => ShopPlan) => {
    setError("");
    try {
      const next = fn(plan);
      if (next !== plan) onChange(next);
    } catch (e) {
      setError(saysOf(e));
    }
  };
  const knob = (k: Knob, v: number) => commit((p) => setKnobs(p, { [k]: v }));
  const knobField = (k: Knob) => <NumField key={k} label={KNOBS[k].says} value={L[k]} unit={KNOBS[k].unit} step={KNOBS[k].step} onCommit={(v) => knob(k, v)} />;

  const check = () => {
    setBusy(true);
    setError("");
    const n = ++job.current,
      errors: { study: string; says: string }[] = [],
      res: Checks = { plan, errors };
    setTimeout(() => {
      if (job.current !== n) return;
      try {
        res.power = shopPower(plan);
      } catch (e) {
        errors.push({ study: "Power", says: saysOf(e) });
      }
      try {
        res.run = runShop(plan);
      } catch (e) {
        errors.push({ study: "Production run", says: saysOf(e) });
      }
      try {
        res.safety = shopSafety(plan);
      } catch (e) {
        errors.push({ study: "Safety", says: saysOf(e) });
      }
      try {
        res.cost = shopCost(plan);
      } catch (e) {
        errors.push({ study: "Cost", says: saysOf(e) });
      }
      if (engine) {
        try {
          res.layout = layout(plan, engine);
        } catch (e) {
          errors.push({ study: "Layout", says: saysOf(e) });
        }
        try {
          res.air = shopAir(plan, engine);
        } catch (e) {
          errors.push({ study: "Air", says: saysOf(e) });
        }
      } else {
        errors.push({ study: "Layout and air", says: "The simulator is still loading. Try again in a moment." });
      }
      setChecks({ ...res });
      setBusy(false);
    }, 30);
  };

  return (
    <div className="sd">
      {error && (
        <p className="sd-error" role="alert">
          {error}
        </p>
      )}

      <section className="sd-plan-card" aria-label="Floor plan">
        <div className="sd-plan-head">
          <div>
            <h2>Floor plan</h2>
            <p>
              {f2(L.innerL)} × {f2(L.innerW)} m · {f2(L.innerL * L.innerW)} m² · {f2(L.innerH)} m high
            </p>
          </div>
          <div className="sd-plan-actions">
            <span className="sd-plan-fact">
              {bays} bay{bays === 1 ? "" : "s"}
            </span>
            <span className="sd-plan-fact">
              {f2(supply.volts)} V · {f2(supply.amps)} A
            </span>
            <button className="sd-run" onClick={check} disabled={busy}>
              {busy ? "Checking…" : "Check this workshop"}
            </button>
          </div>
        </div>
        <FloorPlan plan={plan} />
        <p className="sd-hint">Checks layout, reach, power, air, production run, safety and cost.</p>
      </section>

      <div className="sd-grid">
        <section className="sd-card" aria-labelledby="sd-room-title">
          <header className="sd-card-head">
            <h2 id="sd-room-title">Room and supply</h2>
            <p className="sd-hint">Inside size of the workshop. The layout, air and door checks use these numbers.</p>
          </header>
          <div className="sd-fields">
            <NumField label="Length" value={L.innerL} unit="m" step={0.05} onCommit={(v) => commit((p) => setRoom(p, { length: v, width: L.innerW, height: L.innerH }))} />
            <NumField label="Width" value={L.innerW} unit="m" step={0.05} onCommit={(v) => commit((p) => setRoom(p, { length: L.innerL, width: v, height: L.innerH }))} />
            <NumField label="Height" value={L.innerH} unit="m" step={0.05} onCommit={(v) => commit((p) => setRoom(p, { length: L.innerL, width: L.innerW, height: v }))} />
          </div>
          <div className="sd-rule" aria-hidden="true" />
          <h3>Power supply</h3>
          <p className="sd-hint">Three-phase service. Changing the type changes the voltage the sums use.</p>
          <div className="sd-fields">
            <label className="sd-num sd-wide">
              <span>Supply type</span>
              <select value={supply.type} onChange={(x) => commit((p) => setSupply(p, { type: x.target.value as SupplyType, volts: supply.volts, amps: supply.amps }))}>
                {SUPPLY_TYPES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <NumField label="Voltage" value={supply.volts} unit="V" step={10} min={1} onCommit={(v) => commit((p) => setSupply(p, { type: "custom", volts: v, amps: supply.amps }))} />
            <NumField label="Service current" value={supply.amps} unit="A" step={5} min={1} onCommit={(v) => commit((p) => setSupply(p, { type: supply.type, volts: supply.volts, amps: v }))} />
          </div>
        </section>

        <section className="sd-card" aria-labelledby="sd-openings-title">
          <header className="sd-card-head">
            <h2 id="sd-openings-title">Openings and sockets</h2>
            <p className="sd-hint">“Along wall” starts at the west corner on the north and south walls, and the north corner on the ends.</p>
          </header>
          <SiteRows<SiteDoor> title="Doors" rows={site.doors} wallOf={(d) => d.wall} atOf={(d) => d.at} room={roomM} addLabel="Add door" onAdd={() => commit((p) => addDoor(p))} onDrop={(id) => commit((p) => dropDoor(p, id))} commit={(id, patch) => commit((p) => editDoor(p, id, patch))}>
            {(d) => (
              <>
                <NumField label="Width" value={d.width} unit="m" step={0.05} onCommit={(v) => commit((p) => editDoor(p, d.id, { width: v }))} />
                <NumField label="Height" value={d.height} unit="m" step={0.05} onCommit={(v) => commit((p) => editDoor(p, d.id, { height: v }))} />
              </>
            )}
          </SiteRows>
          <SiteRows<SiteWindow> title="Windows" rows={site.windows} wallOf={(w) => w.wall} atOf={(w) => w.at} room={roomM} addLabel="Add window" onAdd={() => commit((p) => addWindow(p))} onDrop={(id) => commit((p) => dropWindow(p, id))} commit={(id, patch) => commit((p) => editWindow(p, id, patch))}>
            {(w) => (
              <>
                <NumField label="Width" value={w.width} unit="m" step={0.05} onCommit={(v) => commit((p) => editWindow(p, w.id, { width: v }))} />
                <NumField label="Height" value={w.height} unit="m" step={0.05} onCommit={(v) => commit((p) => editWindow(p, w.id, { height: v }))} />
                <NumField label="Sill" value={w.sill} unit="m" step={0.05} min={0} onCommit={(v) => commit((p) => editWindow(p, w.id, { sill: v }))} />
              </>
            )}
          </SiteRows>
          <SiteRows<SiteSocket> title="Power sockets" rows={site.sockets} wallOf={(s) => s.wall} atOf={(s) => s.at} room={roomM} addLabel="Add socket" onAdd={() => commit((p) => addSocket(p))} onDrop={(id) => commit((p) => dropSocket(p, id))} commit={(id, patch) => commit((p) => editSocket(p, id, patch))}>
            {(s) => (
              <>
                <label className="sd-num">
                  <span>Type</span>
                  <select
                    value={s.kind}
                    onChange={(x) => {
                      const k = SOCKET_KINDS.find((z) => z.id === x.target.value) ?? SOCKET_KINDS[0];
                      commit((p) => editSocket(p, s.id, { kind: k.id, amps: k.amps, phase: k.phase }));
                    }}
                  >
                    {SOCKET_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </label>
                <NumField label="Current" value={s.amps} unit="A" step={1} min={1} onCommit={(v) => commit((p) => editSocket(p, s.id, { amps: v }))} />
              </>
            )}
          </SiteRows>
        </section>
      </div>

      <details className="sd-card sd-layout">
        <summary>
          <span>Racks, bays and gantry</span>
          <span className="sd-sum">
            {bays} bay{bays === 1 ? "" : "s"} · {f2(L.bayW)} m each
          </span>
        </summary>
        <p className="sd-hint">
          {bays} bay{bays === 1 ? "" : "s"} fit along the room at {f2(L.bayW)} m each, with {f2(L.endZone)} m end zones.{" "}
          {L.innerL >= 11.8 && L.innerL <= 12.0 && L.innerW >= 2.1 && L.innerW <= 2.3 && L.innerH >= 2.45 ? "These are typical workshop proportions." : "These are outside the usual workshop proportions; the checks will still run."}
        </p>
        <div className="sd-fields">{(["bayW", "corridorW", "rackD", "endZone", "railX0", "railX1", "tierLowZ0", "tierLowZ1", "tierUpZ0", "tierUpZ1", "armReach", "armPayload"] as Knob[]).map(knobField)}</div>
      </details>

      {stale && !busy && (
        <p className="sd-stale" role="status">
          The plan changed since the last check. Check it again to see the new answers.
        </p>
      )}

      {checks && (
        <div className="sd-results">
          <div className="sd-results-head">
            <h2>Check results</h2>
            <span className="sd-hint">Change the plan and check again to see the new answers.</span>
          </div>
          {checks.errors.length > 0 && (
            <section className="sd-card" aria-label="Checks that could not run">
              <h2>Could not be checked</h2>
              {checks.errors.map((e, i) => (
                <p key={i} className="sd-bad">
                  <strong>{e.study}:</strong> {e.says}
                </p>
              ))}
            </section>
          )}
          <div className="sd-grid sd-summary">
            <Findings title="Layout and reach" findings={checks.layout?.findings} />
            <Findings title="Air and extraction" findings={checks.air?.findings} />
            <Findings title="Power" findings={checks.power?.findings} />
            <Findings title="Production run" findings={checks.run?.findings} />
            <Findings title="Safety" findings={checks.safety?.findings} />
            <Findings title="Cost" findings={checks.cost?.findings} />
          </div>
          <h3 className="sd-details-title">Full reports</h3>
          {checks.power && (
            <details className="sd-card sd-detail">
              <summary>
                <span>Power</span>
                <small>Single-line diagram and load schedule</small>
              </summary>
              <div className="sd-panel">
                <PowerPanel result={checks.power} />
              </div>
            </details>
          )}
          {checks.run && (
            <details className="sd-card sd-detail">
              <summary>
                <span>Production run</span>
                <small>Timeline, utilisation and bottlenecks</small>
              </summary>
              <div className="sd-panel">
                <RunPanel result={checks.run} />
              </div>
            </details>
          )}
          {checks.safety && (
            <details className="sd-card sd-detail">
              <summary>
                <span>Safety</span>
                <small>Stop times, interlocks and hazards</small>
              </summary>
              <div className="sd-panel">
                <SafetyPanel result={checks.safety} />
              </div>
            </details>
          )}
          {checks.cost && (
            <details className="sd-card sd-detail">
              <summary>
                <span>Cost</span>
                <small>Items, ranges and operating cost</small>
              </summary>
              <div className="sd-panel">
                <CostPanel result={checks.cost} />
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

export default ShopDesigner;
