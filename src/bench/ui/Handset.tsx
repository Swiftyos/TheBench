// The controller on the screen: two sticks, and a button for each thing the drone can do. It shows what the keys and a plugged-in controller are doing too, because all of them work the same controls.
import { type PointerEvent, type ReactNode, useEffect, useReducer, useRef } from "react";
import { type Act, ACTS, actsOf, type Axis, type Deck, HANDS, keyName, keyOf, padOf, SPEEDS } from "../control/deck";
import type { Id } from "../control/rc";
import { openSettings, padName, plugged, useSetup } from "./prefs";
import "./handset.css";

const WORD: Record<Axis, [string, string]> = { yaw: ["turn", "turn"], lift: ["up", "down"], roll: ["left", "right"], pitch: ["forward", "back"] };
const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const metres = (v: number) => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(Math.abs(v) < 100 ? 1 : 0));

export function Handset({ deck, off, turnOff }: { deck: Deck /** The controller has been switched off, to see what the drone does. */; off: boolean; turnOff: (to: boolean) => void }) {
  const setup = useSetup();
  const [, look] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const t = setInterval(look, 80);
    return () => clearInterval(t);
  }, []);
  const { link } = deck,
    news = link.news(),
    can = new Set(actsOf(link)),
    pad = plugged(),
    hands = HANDS[setup.mode],
    // The four ways of flying that somebody steers in. The others are buttons.
    ways = link.modes.filter((m) => !["stop", "land", "home"].includes(m.id)),
    at = link.modes.find((m) => m.id === news.mode),
    called = (id: Id) => link.layout.find((f) => f.id === id)?.name ?? "";
  const key = (a: Act) => {
    const n = padOf(setup, a);
    return pad && n !== undefined ? (pad.mapping === "standard" ? (NAMES[n] ?? `${n + 1}`) : `${n + 1}`) : keyName(keyOf(setup, a));
  };
  const button = (a: Act, name: string, on = false, tone = "") =>
    can.has(a) && (
      <button type="button" className={tone} aria-pressed={on} disabled={off} onClick={() => deck.act(a)}>
        <span>{name}</span>
        <kbd>{key(a)}</kbd>
      </button>
    );
  const dial = (id: Id, less: Act, more: Act, says: ReactNode) =>
    can.has(more) && (
      <li>
        <span>{says}</span>
        <Held deck={deck} id={id} v={-1} label={ACTS[less].name} hint={key(less)} off={off} />
        <Held deck={deck} id={id} v={1} label={ACTS[more].name} hint={key(more)} off={off} />
      </li>
    );
  return (
    <section className="h-set" aria-label="Controller">
      <p className="h-state" role="status">
        <strong>{off ? "Controller off" : news.lost ? "Signal lost" : deck.asking > 0 ? "Press again to cut the motors. It will fall" : !news.armed ? "Motors off" : (at?.name ?? "")}</strong>
        <span>{off ? (news.lost ? `The drone noticed and is looking after itself: ${at?.name.toLowerCase()}` : "The drone hasn't noticed yet") : !news.armed ? (news.height > 0.5 ? "Coming down with no motors" : "Take off, or push up") : at?.says}</span>
      </p>
      <dl className="h-news">
        <div>
          <dt>Height</dt>
          <dd>{metres(news.height)} m</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>{metres(news.speed)} m/s</dd>
        </div>
        <div>
          <dt>Climbing</dt>
          <dd>{metres(news.climb)} m/s</dd>
        </div>
        <div>
          <dt>Home</dt>
          <dd>
            {metres(news.home.far)} m{news.home.far > 1 && <i style={{ rotate: `${Math.round(news.home.way)}deg` }} role="img" aria-label={`${COMPASS[Math.round(news.home.way / 45) % 8].replace("north", "ahead").replace("south", "behind").replace("east", "right").replace("west", "left")} of it`} />}
          </dd>
        </div>
        <div>
          <dt>Battery</dt>
          <dd className={news.battery < 0.2 ? "low" : ""}>{Math.round(news.battery * 100)}%</dd>
        </div>
        <div>
          <dt>Power</dt>
          <dd>{Math.round(news.volts * news.amps)} W</dd>
        </div>
      </dl>
      <div className="h-seg" role="group" aria-label="Flying">
        {ways.map((m) => (
          <button type="button" key={m.id} title={m.says} disabled={off} aria-pressed={deck.mode === m.id} onClick={() => deck.pick(m.id)}>
            {m.name}
          </button>
        ))}
      </div>
      <div className="h-sticks">
        <Stick deck={deck} x={hands[0]} y={hands[1]} off={off} name="Left stick" />
        <Stick deck={deck} x={hands[2]} y={hands[3]} off={off} name="Right stick" />
      </div>
      <div className="h-buttons">
        {button("takeoff", news.flying ? "Land" : "Take off", news.mode === "land" && news.flying, "h-go")}
        {button("home", "Come home", news.mode === "home" && news.flying)}
        {button("pause", deck.mode === "stop" ? "Carry on" : "Stop here", deck.mode === "stop")}
        {button("photo", news.photos ? `Photo · ${news.photos}` : "Photo", !!deck.now.photo)}
        {button("film", news.filming ? "Stop filming" : "Film", news.filming, news.filming ? "rec" : "")}
        {button("lights", "Lights", !!deck.set.lights)}
        {button("load", called("load"), !!deck.set.load)}
        {button("avoid", "Keep clear", !!deck.set.avoid)}
        {!news.flying && button("arm", news.armed ? "Motors off" : "Motors on", news.armed)}
        {button("stop", called("stop"), !!deck.set.stop, "bad")}
      </div>
      <ul className="h-dials">
        {can.has("tiltUp") && (
          <li className="aim">
            <span>Camera</span>
            {can.has("panLeft") && <Held deck={deck} id="pan" v={-1} label={ACTS.panLeft.name} hint={key("panLeft")} off={off} />}
            <Held deck={deck} id="tilt" v={1} label={ACTS.tiltUp.name} hint={key("tiltUp")} off={off} />
            <Held deck={deck} id="tilt" v={-1} label={ACTS.tiltDown.name} hint={key("tiltDown")} off={off} />
            {can.has("panRight") && <Held deck={deck} id="pan" v={1} label={ACTS.panRight.name} hint={key("panRight")} off={off} />}
          </li>
        )}
        {dial("zoom", "wider", "closer", "Zoom")}
        {dial("winch", "in", "out", news.line === undefined ? "Winch" : `Winch, ${news.line.toFixed(1)} m out`)}
      </ul>
      {news.left !== undefined && <p className="h-more">{news.left.toFixed(1)} kg left in the tank</p>}
      <div className="h-seg" role="group" aria-label="How fast the sticks make it go">
        {SPEEDS.map((s, i) => (
          <button
            type="button"
            key={s.name}
            disabled={off}
            aria-pressed={deck.speed === i}
            onClick={() => {
              deck.speed = i;
            }}
          >
            {s.name}
          </button>
        ))}
      </div>
      <p className="h-more">{pad ? `${padName(pad)} is plugged in.` : "Plug in a gamepad or a radio with USB, and press something on it."}</p>
      <div className="u-row">
        <button type="button" className="u-quiet" onClick={() => openSettings("controls")}>
          Change the controls
        </button>
        <button type="button" className="u-quiet" title="See what it does when it stops hearing from you" onClick={() => turnOff(!off)}>
          {off ? "Switch the controller on" : "Switch the controller off"}
        </button>
      </div>
    </section>
  );
}
/** What's printed on the buttons of most gamepads, in the W3C's order. */
export const NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "L3", "R3", "↑", "↓", "←", "→", "Home"];

/** Works for as long as it's held. */
function Held({ deck, id, v, label, hint, off }: { deck: Deck; id: Id; v: number; label: string; hint: string; off: boolean }) {
  const go = (on: boolean) => {
    if (on) deck.touch[id] = v;
    else delete deck.touch[id];
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={off}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        go(true);
      }}
      onPointerUp={() => go(false)}
      onPointerCancel={() => go(false)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && go(true)}
      onKeyUp={() => go(false)}
      onBlur={() => go(false)}
    >
      <kbd>{hint}</kbd>
    </button>
  );
}
/** One stick, that can be pushed about with a finger or the mouse. */
function Stick({ deck, x, y, off, name }: { deck: Deck; x: Axis; y: Axis; off: boolean; name: string }) {
  const held = useRef(false),
    clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const push = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    deck.touch[x] = clamp((((e.clientX - r.left) / r.width) * 2 - 1) * 1.4);
    deck.touch[y] = clamp((1 - ((e.clientY - r.top) / r.height) * 2) * 1.4);
  };
  const free = () => {
    held.current = false;
    delete deck.touch[x];
    delete deck.touch[y];
  };
  return (
    <div className="h-stick">
      <small>{WORD[y][0]}</small>
      <div
        role="img"
        aria-label={`${name}: ${WORD[y].join(" and ")}, ${x === "yaw" ? "turn" : WORD[x].join(" and ")}`}
        className={off ? "pad off" : "pad"}
        onPointerDown={(e) => {
          if (off) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = true;
          push(e);
        }}
        onPointerMove={(e) => held.current && push(e)}
        onPointerUp={free}
        onPointerCancel={free}
      >
        <i style={{ translate: `${(off ? 0 : (deck.now[x] ?? 0)) * 32}px ${(off ? 0 : (deck.now[y] ?? 0)) * -32}px` }} />
      </div>
      <small>{x === "yaw" ? "◀ turn ▶" : `◀ ${x === "roll" ? "slide" : "go"} ▶`}</small>
    </div>
  );
}
