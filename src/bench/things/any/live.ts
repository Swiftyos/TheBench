// Electronics in a drawn thing. A drawing can show where a board, a battery and a display go, and that's all: how they're wired and what the program does is nobody's yet. So a drawn lamp that needs a circuit isn't finished, however well its case holds together.
import type { Note } from "../../machine/model";

/** What the note is called. The checks know by it that no change of size will mend this. */
export const UNWIRED = "Its electronics aren't designed yet";
/** Runs the rest, so there's a program to write as well. */
const BRAIN = /\b(?:micro-?controller|computer|control|controller|circuit) board\b|\b(?:flight controller|control box|arduino|raspberry pi|esp32)\b/;
/** Bought parts that do nothing until they're wired to something. */
const LIVE =
  /\b(?:(?:micro-?controller|computer|control|controller|circuit|charger|power|amplifier|driver|sound|radio|bluetooth|clock|display|coil|filter|light) boards?|flight controllers?|control box|motor drivers?|arduino|raspberry pi|esp32|leds?|batter(?:y|ies)|lithium cells?|servos?|motors?|displays?|digits|sensors?|speakers?|buzzers?|sirens?|solenoids?|relays?|microphones?|amplifiers?|solar panels?|pumps?|heaters?|heating (?:pads?|wires?)|card readers?|laser modules?|key ?pads?|joysticks?|thumbsticks?)\b/;
/** Sold as whole units that work by themselves, or that a bulb screws into. */
const READY = /\b(?:clock movements?|bulbs?|bulb holders?|tea lights?|fairy lights?)\b/;
const list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`),
  an = (t: string) => (/s$/.test(t) && !/ss$/.test(t) ? t : `${/^(?:[aeio]|led\b)/i.test(t) ? "an" : "a"} ${t}`);
/** What's still to be worked out, said plainly, or nothing if there's no circuit in it. `needs` is what its own words say. One part by itself, such as the motor of a saw on its stand, belongs to something they have already. */
export function unwired(needs: boolean, bought: string[]): Note | null {
  const names = [...new Set(bought.map((x) => x.toLowerCase().replace(/ \d+$/, "")))],
    live = names.filter((x) => LIVE.test(x) && !READY.test(x)),
    brain = live.some((x) => BRAIN.test(x));
  if (!live.length) return needs && !names.some((x) => READY.test(x)) ? { level: "stop", title: UNWIRED, detail: "This is only its outside. The Bench hasn't worked out what goes inside it, how that's wired, or its program, so it won't do its job yet." } : null;
  if (!needs && !brain && live.length < 2) return null;
  return {
    level: "stop",
    title: UNWIRED,
    detail: `The drawing shows where ${list(live.slice(0, 3).map(an))}${live.length > 3 ? " and the rest" : ""} ${live.length > 1 || /s$/.test(live[0]) ? "go" : "goes"}. The Bench hasn't worked out how ${live.length > 1 ? "they're wired together" : "that's wired up"}${brain || needs ? ", or its program" : ""}, so it won't do its job yet.`,
  };
}
