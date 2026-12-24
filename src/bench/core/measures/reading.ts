// What a finished thing shows when a sound is played to it. The program that's in its files runs on the chip that's really there, listens to the part that's really joined to it, and is read off the screen that's really there, with whatever hides a bit of it left out. Take any of them away, or swap it for another, and there's nothing to read.
import { glows, screen } from "../blocks/dots";
import type { Runs } from "../blocks/small-computer";
import { circuit, reaches, wiring, type Circuit } from "../blocks/wires";
import { CHIPS, MODULES, play, run, type Sound } from "../sound";
import type { Trial } from "../types";

export type Reading = { /** What it showed at the end, dB(A), and in words. */ number: number | null; words: string; /** What its screen took, mA, and the share of the chip's time that went into drawing. */ screen: number; busy: number; asleep: boolean; broke?: string };
const kept = new Map<string, Reading>();
/** Plays a sound to it. `off` is how much louder it gets to the microphone, dB, `hidden` the dots nobody can see, and `press` when a finger is on the button, s. */
export function reading(t: Trial, c: Circuit, sound: Sound, o: { off?: number; hidden?: Uint8Array; press?: { from: number; to: number } } = {}): Reading {
  const text = t.rig.draft.files?.find((f) => f.name === "main.py")?.text, [e] = c.ears; if (!c.chip || !text) return { number: null, words: "nothing", screen: 0, busy: 0, asleep: false, broke: c.chip ? "there's no program on its computer" : "there's no computer in it" }; const chip = CHIPS[c.chip.is.is], mic = MODULES[e?.is.program ?? ""] ?? Object.values(MODULES)[0], me = t.rig.got<Runs>(t.s, c.chip.thing.id), unit = { off: Math.round((o.off ?? 0) * 100) / 100, input: me?.input ?? 0, ...(e ? {} : { dead: true }) }, wired = c.screen ? { sda: c.screen.sda, scl: c.screen.scl, ...(c.button ? { button: c.button.pin } : {}) } : null;
  const key = JSON.stringify([text, chip.id, mic.id, e?.pin, unit, sound, wired, o.press, o.hidden?.some((v) => v) ? Array.from(o.hidden).join("") : 0]), had = kept.get(key); if (had) return had;
  const s = screen(wired, { hidden: o.hidden, press: o.press, chip: chip.id }), r = run(text, chip, play(sound, mic, unit), { pins: { A: e?.pin }, input: unit.input, also: s.also }), out: Reading = { number: r.number, words: r.shown.at(-1)?.words ?? "nothing", screen: glows(s.lit()), busy: s.busy(), asleep: s.asleep(), ...(r.broke && !s.asleep() ? { broke: r.broke } : {}) }; if (kept.size > 3000) kept.clear(); kept.set(key, out); return out;
}
/** Follows every wire. Stops at the first plug that's wrong or lead that doesn't reach. */
export function joined(t: Trial): Circuit { const d = t.rig.draft, bad = [...wiring(d), ...reaches(d)].find((f) => !f.ok && !f.advice); if (bad) throw new Error(bad.says); return circuit(d); }
