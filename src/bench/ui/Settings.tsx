// The settings: how much work goes into the picture, and which key, button and stick does what.
import { useEffect, useReducer, useRef, useState } from "react";
import { type Act, ACTS, type Axis, HANDS, keyName, keyOf, PLAIN, padOf, type Setup, type StickMode, sticksOf } from "../control/deck";
import { type Level, ORDER, PARTS, type Quality } from "../look/quality";
import { cap } from "./bits";
import { NAMES } from "./Handset";
import { Pick } from "./Pick";
import { changeSetup, onSettings, type Page, padName, plugged, useGraphics, useSetup } from "./prefs";
import "./settings.css";

export const Gear = (
  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 6h7M14 6h3M3 14h3M10 14h7" />
    <circle cx="12" cy="6" r="2" />
    <circle cx="8" cy="14" r="2" />
  </svg>
);

/** The button in the top bar, and what it opens. */
export function Settings() {
  const box = useRef<HTMLDialogElement>(null),
    [page, setPage] = useState<Page | null>(null);
  const open = (at: Page) => {
    setPage(at);
    if (!box.current?.open) box.current?.showModal();
    box.current?.focus();
  };
  useEffect(() => onSettings(open), []);
  return (
    <>
      <button type="button" className="s-gear" aria-label="Settings" title="Settings" onClick={() => open(page ?? "graphics")}>
        {Gear}
      </button>
      <dialog ref={box} tabIndex={-1} className="u-dialog s-box" aria-label="Settings" onClose={() => setPage(null)}>
        <button type="button" className="u-x" onClick={() => box.current?.close()} aria-label="Close">
          ×
        </button>
        <h2>Settings</h2>
        <nav className="h-seg" aria-label="Settings">
          {(["graphics", "controls"] as const).map((p) => (
            <button type="button" key={p} aria-pressed={page === p} onClick={() => setPage(p)}>
              {cap(p)}
            </button>
          ))}
        </nav>
        {page === "graphics" && <Pictures />}
        {page === "controls" && <Controls />}
      </dialog>
    </>
  );
}

function Pictures() {
  const g = useGraphics(),
    [, look] = useReducer((n: number) => n + 1, 0),
    changed = Object.keys(g.choice.own).length > 0;
  useEffect(() => {
    const t = setInterval(look, 500);
    return () => clearInterval(t);
  }, []);
  return (
    <>
      <p>{g.chip ? `This computer draws with ${g.chip}.` : "Open a design in 3D and it'll find out what this computer can do."} Automatic starts at a level that should suit it, and steps down if the picture gets jerky.</p>
      <Pick label="Level" value={g.choice.level} list={[["auto", `Automatic: ${g.auto}`], ...ORDER.map((l): [Level, string] => [l, cap(l)])] as [Level | "auto", string][]} go={(l) => g.choose(l)} />
      {g.fps > 0 && <p className="s-fps">{Math.round(g.fps)} pictures a second in the last test. Your eye takes 40 or more as smooth.</p>}
      <div className="s-parts">
        {PARTS.map((p) => {
          // The lists hold what each part can be, numbers or on and off.
          const at = p.list.findIndex(([v]) => v === g.now[p.id]);
          return (
            <div key={p.id}>
              <span>
                {p.name}
                <small>{p.says}</small>
              </span>
              <Pick bare label={p.name} value={at} list={p.list.map(([, n], i): [number, string] => [i, n])} go={(i) => g.set(p.id, p.list[i][0] as Quality[typeof p.id])} />
            </div>
          );
        })}
      </div>
      {changed && (
        <button type="button" className="u-quiet" onClick={() => g.choose(g.choice.level)}>
          Undo my changes to {g.choice.level === "auto" ? "Automatic" : cap(g.choice.level)}
        </button>
      )}
    </>
  );
}

const STICKS: [Axis, string, string][] = [
  ["pitch", "forward", "Push the stick for going forward all the way forward"],
  ["roll", "right", "Push the stick for sliding sideways all the way right"],
  ["lift", "up", "Push the stick for climbing all the way up"],
  ["yaw", "a right turn", "Push the stick for turning all the way right"],
];
const HAND: Record<Axis, string> = { yaw: "turn", lift: "up and down", roll: "sideways", pitch: "forward and back" };
const handsSay = (m: StickMode) => {
  const [a, b, c, d] = HANDS[m];
  return `Left stick: ${HAND[b]}, and ${HAND[a]}. Right stick: ${HAND[d]}, and ${HAND[c]}.`;
};
/** These two never go on one drone, so they share their keys. */
const twins = (a: Act, b: Act) => /^(closer|wider)$/.test(a) !== /^(closer|wider)$/.test(b) && [a, b].every((x) => /^(closer|wider|out|in)$/.test(x));

function Controls() {
  const setup = useSetup(),
    [wait, setWait] = useState<{ act: Act; pad: boolean } | null>(null),
    [find, setFind] = useState(-1),
    [, look] = useReducer((n: number) => n + 1, 0),
    pad = plugged();
  // Gives it to one, and hands what that one had to whoever had it before.
  const give = <K extends "keys" | "pads">(which: K, act: Act, to: Setup[K][Act], of: (s: Setup, a: Act) => Setup[K][Act]) => {
    const had = of(setup, act),
      other = (Object.keys(ACTS) as Act[]).find((a) => a !== act && of(setup, a) === to && !twins(a, act));
    changeSetup({ ...setup, [which]: { ...setup[which], [act]: to, ...(other && had !== undefined ? { [other]: had } : {}) } });
    setWait(null);
  };
  useEffect(() => {
    if (!wait || wait.pad) return;
    const key = (x: KeyboardEvent) => {
      x.preventDefault();
      x.stopPropagation();
      if (x.key === "Escape") setWait(null);
      else if (!["Shift", "Control", "Alt", "Meta", "Tab"].includes(x.key)) give("keys", wait.act, x.key.toLowerCase(), keyOf);
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [wait]);
  useEffect(() => {
    if (find >= 0 || !wait?.pad) return;
    const rest = new Set(plugged()?.buttons.flatMap((b, i) => (b.pressed ? [i] : [])));
    const t = setInterval(() => {
      plugged()?.buttons.forEach((b, i) => {
        if (!b.pressed) rest.delete(i);
        else if (!rest.has(i)) {
          clearInterval(t);
          give("pads", wait.act, i, padOf);
        }
      });
    }, 30);
    return () => clearInterval(t);
  }, [wait, find]);
  // Waits for one stick to go most of the way over, and notes which it was and which way.
  useEffect(() => {
    if (find < 0) return;
    const start = plugged(),
      from = [...(start?.axes ?? [])],
      had = start && find > 0 ? { ...setup.wires[start.id] } : {},
      taken = STICKS.slice(0, find).map(([a]) => had[a]?.axis);
    let home = find === 0;
    const t = setInterval(() => {
      const p = plugged();
      if (!p) return;
      // The last one has to come back first. A throttle that stays where it's left counts as back once it's still.
      if (!home) {
        home = p.axes.every((v, i) => taken.includes(i) || Math.abs(v - from[i]) < 0.3);
        if (!home) return;
      }
      const i = p.axes.findIndex((v, k) => !taken.includes(k) && Math.abs(v - (from[k] ?? 0)) > 0.6);
      if (i < 0) return;
      clearInterval(t);
      changeSetup({ ...setup, wires: { ...setup.wires, [p.id]: { ...had, [STICKS[find][0]]: { axis: i, flip: p.axes[i] < from[i] } } } });
      setFind(find + 1 < STICKS.length ? find + 1 : -1);
    }, 30);
    return () => clearInterval(t);
  }, [find]);
  useEffect(() => {
    const t = setInterval(look, 80);
    return () => clearInterval(t);
  }, []);
  const at = pad && sticksOf(pad, setup),
    plain = !Object.keys(setup.keys).length && !Object.keys(setup.pads).length && !Object.keys(setup.wires).length && setup.mode === 2;
  return (
    <>
      <p>These work anything that's flown with a controller. Click one, then press what you'd like instead.</p>
      <Pick
        label="Sticks"
        value={setup.mode}
        list={[
          [1, "Mode 1"],
          [2, "Mode 2, which most people use"],
          [3, "Mode 3"],
          [4, "Mode 4"],
        ]}
        go={(mode) => changeSetup({ ...setup, mode: mode as StickMode })}
      />
      <p className="s-fps">{handsSay(setup.mode)}</p>
      <section className="s-plug">
        <strong>{pad ? padName(pad) : "Nothing plugged in"}</strong>
        {!pad && <p>Plug in a gamepad, or a radio with a USB cable, and press something on it. A radio may ask what to be: choose a joystick.</p>}
        {pad && at && (
          <>
            {STICKS.map(([a]) => (
              <div key={a} className="s-axis">
                <span>{cap(HAND[a])}</span>
                <i>
                  <b style={{ left: `${50 + at[a] * 50}%` }} />
                </i>
              </div>
            ))}
            {find >= 0 ? (
              <p role="status">
                {find + 1} of 4. {STICKS[find][2]}, for {STICKS[find][1]}.{" "}
                <button type="button" className="u-quiet" onClick={() => setFind(-1)}>
                  Stop
                </button>
              </p>
            ) : (
              <button type="button" className="u-quiet" onClick={() => setFind(0)}>
                The wrong stick moves? Find them again
              </button>
            )}
          </>
        )}
      </section>
      <table className="s-keys">
        <thead>
          <tr>
            <th scope="col">What it does</th>
            <th scope="col">Key</th>
            <th scope="col">Button</th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(ACTS) as Act[]).map((a) => {
            const n = padOf(setup, a),
              on = (p: boolean) => wait?.act === a && wait.pad === p;
            return (
              <tr key={a}>
                <th scope="row">{ACTS[a].name}</th>
                <td>
                  <button type="button" aria-label={`Key for ${ACTS[a].name}`} aria-pressed={on(false)} onClick={() => setWait({ act: a, pad: false })}>
                    {on(false) ? "Press a key" : keyName(keyOf(setup, a))}
                  </button>
                </td>
                <td>
                  {(!ACTS[a].to || n !== undefined) && (
                    <button type="button" disabled={!pad} aria-label={`Button for ${ACTS[a].name}`} aria-pressed={on(true)} onClick={() => setWait({ act: a, pad: true })}>
                      {on(true) ? "Press it" : n === undefined ? "None" : (NAMES[n] ?? n + 1)}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!plain && (
        <button type="button" className="u-quiet" onClick={() => changeSetup(PLAIN)}>
          Put them all back
        </button>
      )}
    </>
  );
}
