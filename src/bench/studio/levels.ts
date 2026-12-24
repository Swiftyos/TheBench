// Three ways of building, to suit how good the connected model is and how much the person wants to say. The page and the MCP server both read this, so it brings in nothing else.
export type LevelId = "guided" | "tuned" | "full";
export type Level = {
  id: LevelId; /** What the button says. */ name: string; /** One plain sentence about it. */ says: string; /** What the model behind it is like. */ model: string;
  /** The tools that are offered. Left out, it's every one there is. */ tools?: readonly string[]; /** The most characters in one answer. */ room: number; /** Whether the numbers meant for programs go with the words. */ data: boolean; /** Whether the model is told that it can write a Python script. */ scripts: boolean;
};
const GUIDED = ["start_design", "change_design", "check_design", "find_fixes", "look_at_design", "make_files"];
export const LEVELS: readonly Level[] = [
  { id: "guided", name: "Guided", says: "Say what you want, and the Bench leads the way with a short question at a time.", model: "A small model, up to about 8B", tools: GUIDED, room: 3000, data: false, scripts: false },
  { id: "tuned", name: "Tuned", says: "Set the sizes yourself, ask for exact things, and have it search for something better.", model: "A middling model, about 8B to 60B", tools: [...GUIDED, "catalogue", "read_design", "improve_design", "run_in_simulator", "study_design", "work_out", "draw_design", "list_designs", "share_design"], room: 8000, data: true, scripts: false },
  { id: "full", name: "Full", says: "Every tool there is, and Python scripts that say exactly what shape each part has.", model: "A very capable model, 60B or more, or one from a big service", room: 30000, data: true, scripts: true },
];
export const isLevel = (id: unknown): id is LevelId => LEVELS.some((l) => l.id === id);
export const levelOf = (id: LevelId): Level => LEVELS.find((l) => l.id === id)!;

/** A model needs about this many billion numbers in it to draw a thing well. */
export const BIG = 24;
/** How many billion numbers a model has in it, by its name, and by the biggest when there are two ("35b-a3b"). 0 when the name doesn't say. */
export const sizeIn = (name: string): number => Math.max(0, ...[...name.matchAll(/(\d+(?:\.\d+)?)\s?b(?![a-z])/gi)].map((m) => Number(m[1])));
/** Whether a server is on this computer. */
export const isHere = (baseUrl: string): boolean => /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::|\/|$)/i.test(baseUrl);
/** What services call the small ones they offer. */
const SMALLER = /(?:^|[^a-z])(?:mini|nano|micro|tiny|small|lite|flash|haiku)(?:[^a-z]|$)/i, /** "360M" is well under a billion. */ TINY = /(?:^|[^\d.])\d{2,3}\s?m(?![a-z\d])/i;
/** The level that suits a model, by its name. `baseUrl` is the server it's on, and `params` how many numbers it has in it, for a server that says. It's only a suggestion: whoever is at the screen can pick another. */
export function levelFor(model: string, { baseUrl, params }: { baseUrl?: string; params?: number } = {}): LevelId {
  const b = params ? params / 1e9 : sizeIn(model); if (b) return b < 8 ? "guided" : b < 60 ? "tuned" : "full"; if (TINY.test(model)) return "guided";
  /* No size in its name. On this computer that's nearly always a small one, and from a service nearly always a big one. */ return baseUrl === undefined || isHere(baseUrl) ? "guided" : SMALLER.test(model) ? "tuned" : "full";
}
