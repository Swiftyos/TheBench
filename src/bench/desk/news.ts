// What the panel is told. The door (gate.ts) makes it, and the panel shows it.
import type { Client } from "./clients";
/** The model that does the designing, as far as this Mac is concerned. src/bench/desk/mind.ts makes it, and both the page and the panel show it. */
export type Mind = {
  /** `here`: one is running that the Bench didn't start, and with `loading` it nearly is. `able`: one can be started. `starting` and `ready`: the Bench started it. `lacking`: something's missing. */ state: "looking" | "here" | "loading" | "able" | "starting" | "ready" | "lacking";
  /** Which one, when there's one to speak of. */ name: string; says: string; /** Where it answers and what it calls itself there, once it does. */ at: { url: string; id: string; app: string } | null; /** Why the last try went wrong, or nothing. */ trouble: string; /** What to know about a model that's running but can't be used. */ shut: string;
  /** What can be started, best first. */ files: { id: string; name: string; says: string }[]; lacks: ("program" | "file")[]; /** Homebrew is here, which is the easy way to get the program. */ brew: boolean;
  /** Where to put a file so that the Bench finds it, where to get one, and what it's called. */ folder: string; page: string; file: string; /** How long it has been going, if the Bench started it. */ seconds: number;
};
export type Now = {
  /** Where the tools are listening, or null when they couldn't. Apps that start the Bench with --mcp don't need it. */ port: number | null; trouble: string;
  running: { id: number; title: string; who: string; seconds: number; share: number; words: string }[];
  /** Pages waiting for a person to type a code. */ asks: { origin: string; name: string; code: string; seconds: number }[]; links: { id: string; origin: string; name: string; made: string }[];
  /** AI apps connected now. */ apps: string[]; tools: { name: string; title: string; says: string }[]; clients: Client[]; /** What to put right before connecting anything, or nothing. */ first: string; mind: Mind; /** Whether it starts when the person logs in. With `ask`, the system waits for them to allow it. */ login: "on" | "off" | "ask"; /** Where the page is, for a browser on this Mac. */ page: string;
};
