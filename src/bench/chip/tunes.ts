// Tunes for the sound chip, turned into the words its built-in player reads.
import { KNOBS, note, tell, type Filter, type Voices, type Wave } from "./sound";

export type Tune = "joy" | "scale" | "chords";
/** Each line is one part, an eighth note a step: a note, - to hold the last one, or . for silence. The tune first, then the bass, then two parts in between. */
export const TUNES: Record<Tune, { name: string; says: string; bpm: number; parts: string[] }> = {
  joy: { name: "Ode to Joy", says: "Beethoven's tune, sixteen bars round and round", bpm: 132, parts: [
    "E5 - E5 - F5 - G5 - G5 - F5 - E5 - D5 - C5 - C5 - D5 - E5 - E5 - - D5 D5 - - - E5 - E5 - F5 - G5 - G5 - F5 - E5 - D5 - C5 - C5 - D5 - E5 - D5 - - C5 C5 - - -", "C3 - - - G3 - - - G2 - - - B2 - - - A2 - - - F2 - - - G2 - - - G2 - - - C3 - - - G3 - - - G2 - - - B2 - - - A2 - - - F2 - - - G2 - - - C3 - - -",
    "G4 - - - C5 - B4 - B4 - - - G4 - - - E4 - - - A4 - - - G4 - - - B4 - - - G4 - - - C5 - B4 - B4 - - - G4 - - - E4 - - - A4 - - - G4 - F4 - E4 - - -", "E4 - - - E4 - - - D4 - - - D4 - - - C4 - - - F4 - - - E4 - - - D4 - - - E4 - - - E4 - - - D4 - - - D4 - - - C4 - - - F4 - - - F4 - D4 - C4 - - -"] },
  scale: { name: "A scale", says: "up eight notes and down again, to hear one sound at every height", bpm: 100, parts: ["C4 - D4 - E4 - F4 - G4 - A4 - B4 - C5 - - - B4 - A4 - G4 - F4 - E4 - D4 - C4 - - - . -", "C3 - - - - - - - G2 - - - - - - - C3 - - - - - - - G2 - - - - - C3 - - - . -", "E4 - F4 - G4 - A4 - B4 - C5 - D5 - E5 - - - D5 - C5 - B4 - A4 - G4 - F4 - E4 - - - . -", "G3 - - - G3 - - - D4 - - - D4 - - - G3 - - - G3 - - - D4 - - - D4 - G3 - - - . -"] },
  chords: { name: "Broken chords", says: "four chords, a note at a time over a slow bass", bpm: 104, parts: ["C5 G4 E4 G4 C5 G4 E4 G4 C5 A4 E4 A4 C5 A4 E4 A4 C5 A4 F4 A4 C5 A4 F4 A4 D5 B4 G4 B4 D5 B4 G4 F4", "C3 - - - - - - - A2 - - - - - - - F2 - - - - - - - G2 - - - - - - -", "E4 - - - - - - - E4 - - - - - - - F4 - - - - - - - D4 - - - - - - -", "G3 - - - - - - - A3 - - - - - - - A3 - - - - - - - B3 - - - - - - -"] },
};
/** Which part each voice plays, how many octaves up, how far off pitch, and how loud. Two voices a hair apart sound fuller than one. */
const SEATS = [{ part: 0, up: 0, off: 1, loud: 1 }, { part: 1, up: 0, off: 1, loud: 0.95 }, { part: 2, up: 0, off: 1, loud: 0.6 }, { part: 3, up: 0, off: 1, loud: 0.6 }, { part: 0, up: 0, off: 1.004, loud: 0.8 }, { part: 1, up: 1, off: 0.997, loud: 0.55 }, { part: 2, up: 0, off: 0.996, loud: 0.45 }, { part: 0, up: 1, off: 1.002, loud: 0.3 }];
/** Words for the player: how the voices sound, then the notes, then back to the start. A voice on its own is turned down a little, because a filter with some ring to it can go past the loudest there is. */
export function tuneWords(tune: Tune, o: { voices: Voices["voices"]; wave: Wave; filter: Filter; rate: number }): number[] {
  const T = tell(o.rate), t = TUNES[tune], lines = t.parts.map((p) => p.split(" ")), seats = SEATS.slice(0, o.voices), soft = o.voices === 1 ? 0.65 : 1, out: number[] = []; let cur = -1; const pick = (v: number) => { if (v !== cur) { out.push(...T.voice(v)); cur = v; } };
  seats.forEach((s, v) => { pick(v); out.push(...T.shape(o.wave, 0.3), ...T.pace(s.part ? 0.03 : 0.01, s.part === 1 ? 1.2 : 0.7, 0.25), ...T.hold(s.loud * 0.45)); }); out.push(...T.filter(o.filter, o.filter === "high" ? 900 : o.filter === "band" ? 1300 : 2600, 1.1));
  const step = 30000 / t.bpm; let owed = 0; for (let i = 0; i < lines[0].length; i++) { let rest = step + owed; if (rest > 4000) rest = 4000; owed = 0; seats.forEach((s, v) => { const n = lines[s.part][i]; if (n === "-") return; pick(v); if (n === ".") out.push(...T.stop()); else out.push(...T.tone(note(n) * 2 ** s.up * s.off), ...T.strike(s.loud * soft)); }); const ms = Math.round(rest); owed = rest - ms; out.push(...T.rest(ms)); }
  return [...out, KNOBS.again << 12];
}
