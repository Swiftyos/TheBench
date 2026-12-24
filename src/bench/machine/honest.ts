// What a test really runs, said plainly. Some designs run the very program that goes on their chip. Most are real physics with the Bench working the controls. Some have nothing in them that thinks. Nobody should have to guess which.
import type { Sim } from "./play";
import type { Machine } from "./model";

export type Runs = "program" | "standin" | "mechanics" | "show";
export type Honest = { runs: Runs; title: string; says: string; /** What's worked out, who's in control and what's only acted. */ rows: [string, string][] };
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`), start = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Boards that run a program. */
const THINKS = /^(pico|esp32|xiao|supermini|microbit|pi-zero|pi5|jetson|orin|rk35|printer-board|fc\b)/;
/** Put somewhere more often than this and it's being carried by a script. Once or twice is only setting it back where it started. */
const CARRIED = 12;

/** What a script has moved about in this run, by name, instead of anything pushing it. */
function scripted(m: Machine, s: Sim): string[] {
  const names = Object.keys(s.moved).map((id) => s.place.things.find((t) => t.id === id)?.name), ids = Object.fromEntries(Object.entries(s.things).map(([id, body]) => [body, id]));
  for (const [body, n] of Object.entries(s.w.puts)) if (n >= CARRIED) names.push(Number(body) === 0 ? "the whole thing" : s.place.things.find((t) => t.id === ids[Number(body)])?.name ?? m.links[Number(body)]?.name.replace(/[-_]+/g, " "));
  return [...new Set(names.filter((x): x is string => !!x))];
}
export function honest(m: Machine, sim?: Sim | null): Honest {
  const p = m.play, turns = m.drives.length + m.rotors.length > 0, tested = turns || p.skills.length + p.sticks.length > 0, files = Object.keys(m.code).filter((f) => /\.py$/.test(f)), pilot = "ardupilot.param" in m.code, thinks = p.computer !== undefined ? !!p.computer : pilot || files.length > 0 || m.items.some((i) => THINKS.test(i.type));
  const worked = ["weight and knocks", ...(m.links.some((l) => l.parent >= 0 && l.joint !== "fixed" && l.joint !== "free") ? ["how its joints move"] : []), ...(m.wheels.length ? ["the grip of its tyres"] : []), ...(m.drives.length ? [thinks ? "how hard its motors can push" : "how hard it's turned or pushed"] : []), ...(m.rotors.length ? ["the push of its propellers"] : []), ...(m.strips.length ? ["the lift of its wings or fins"] : []), ...(m.packs.length ? ["its battery running down"] : []), ...(m.hulls.length ? ["floating"] : [])];
  const moved = sim ? scripted(m, sim) : [], drawn = [...(moved.length ? [`Moved by a script, not pushed: ${and(moved.slice(0, 4))}${moved.length > 4 ? " and more" : ""}`] : []), ...(sim?.specks.length ? ["Small loose bits, such as dust or drops, have no weight"] : []), ...(sim?.eyes.some((x) => x.gimbal && !x.gimbal.drives) ? ["The camera's mount turns, but its weight doesn't move"] : [])];
  const out = (runs: Runs, title: string, says: string, control?: string, real = `${start(and(worked))}.`): Honest => ({ runs, title, says, rows: [["Worked out", real], ...(control ? [["In control", control] as [string, string]] : []), ...(drawn.length ? [["Not worked out", `${drawn.join(". ")}.`] as [string, string]] : [])] });
  if (p.runs) return out("program", "Running its own program", `These are the same lines of ${p.runs} that go on its ${/zero 2|raspberry pi [45]/i.test(p.computer ?? "") ? "computer" : "chip"}.`, `Its own ${p.runs}. The sensors, lights and sounds it's wired to are pretend, and so is the code that talks to them.`, "What its program does with what it's told.");
  if (!tested) return { runs: "show", title: "Just for show", says: "Nothing about it is being worked out here. Its checks are in Analyse.", rows: [] };
  if (!thinks) return out("mechanics", "Mechanics only", `${turns || m.wheels.length ? "How it moves" : "What happens to it"} is worked out. There's no computer in it.`, turns ? "The Bench, in place of your hand." : undefined);
  const own = pilot ? "The real one flies on ArduPilot, and that isn't running here." : files.length ? `Its own program (${files.length > 2 ? `${files[0]} and ${files.length - 1} more` : and(files)}) isn't running here.` : "It doesn't have a program of its own yet.";
  return out("standin", "Real physics, stand-in controls", `The Bench is working it. ${own}`, `${p.sticks.length ? "You, or the Bench." : "The Bench."} It always knows exactly where the machine is. A real one has to work that out from its sensors, so this shows what the machine can do, not whether its program works.`);
}
