// Scores a real local model on Bench requests. Start llama-server, then: BENCH_URL=http://127.0.0.1:9941/v1 pnpm exec vitest run tests/benchLive.test.ts
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { design, STARTERS } from "../src/bench/design";
import { refine } from "../src/bench/refine";
import { describeRule, type Spec } from "../src/bench/spec";
import { LocalModelClient } from "../src/lib/localModel";

type Case = { ask: string; edit?: Spec; want: (s: Spec) => boolean };
const has = (s: Spec, ...ids: string[]) => ids.every((id) => s.parts.includes(id as never));
const rule = (s: Spec, when: string, act: string, at?: [number, number], op?: string) => s.rules.some((r) => r.if === when && r.do.startsWith(act) && (!at || (r.at >= at[0] && r.at <= at[1])) && (!op || r.op === op));
const drives = (s: Spec) => s.rules.some((r) => r.do === "wheels.forward" && (r.if === "always" || (r.if === "distance.cm" && r.op === "above")));
const both = (s: Spec, a: string, b: string, act: string) => s.rules.some((r) => r.do.startsWith(act) && [r.if, r.and?.if].includes(a) && [r.if, r.and?.if].includes(b));
export const CASES: Case[] = [
  { ask: "Water my basil when the soil gets dry", want: (s) => rule(s, "soil.moisture", "pump", [10, 50], "below") },
  { ask: "I want something on my desk that shows the temperature and glows red above 27 degrees", want: (s) => has(s, "screen") && rule(s, "climate.temperature", "lights.red", [27, 27], "above") },
  { ask: "a doorbell", want: (s) => rule(s, "button.pressed", "buzzer") },
  { ask: "Tell me if the cat jumps on the kitchen counter", want: (s) => rule(s, "motion.detected", "") || rule(s, "distance.cm", "") },
  { ask: "little robot car that drives around and turns away 30 cm before it hits something", want: (s) => drives(s) && rule(s, "distance.cm", "wheels", [30, 30], "below") },
  { ask: "parking helper for the garage: green when there's space, red when I'm closer than 40 cm", want: (s) => rule(s, "distance.cm", "lights.red", [40, 40], "below") && s.rules.some((r) => r.do === "lights.green") },
  { ask: "Light up blue for 30 seconds when someone moves in the dark", want: (s) => s.rules.some((r) => r.do === "lights.blue" && r.hold === 30 && [r.if, r.and?.if].includes("motion.detected") && [r.if, r.and?.if].includes("light.level")) },
  { ask: "open the lid of the bin when my hand is over it, within 15cm, battery powered", want: (s) => rule(s, "distance.cm", "servo", [15, 15], "below") && s.power === "battery" },
  { ask: "damp alarm for my bathroom, beep over 80% humidity", want: (s) => rule(s, "climate.humidity", "buzzer", [80, 80], "above") },
  { ask: "a knob that raises a little flag when I turn it past halfway", want: (s) => rule(s, "knob.level", "servo", [45, 55], "above") },
  { ask: "also beep when it's dry", edit: STARTERS[0].spec, want: (s) => has(s, "soil", "pump", "screen") && rule(s, "soil.moisture", "buzzer", undefined, "below") },
  { ask: "make it turn away earlier, at 50 cm", edit: STARTERS[1].spec, want: (s) => rule(s, "distance.cm", "wheels.turn", [50, 50], "below") && rule(s, "always", "wheels.forward") },
];
/** Written after the prompt was tuned on CASES, and never used to tune it. */
export const HELD_OUT: Case[] = [
  { ask: "ring a chime when the front door mat gets stepped on, I'll put a button under it", want: (s) => rule(s, "button.pressed", "buzzer") },
  { ask: "warn me when the baby's room drops below 18 degrees", want: (s) => rule(s, "climate.temperature", "", [18, 18], "below") },
  { ask: "open the greenhouse window when it's hotter than 30", want: (s) => rule(s, "climate.temperature", "servo", [30, 30], "above") },
  { ask: "lamp that goes amber when it gets dark", want: (s) => rule(s, "light.level", "lights.amber", undefined, "below") },
  { ask: "give my tomatoes 5 seconds of water when moisture is under 40 percent", want: (s) => s.rules.some((r) => r.if === "soil.moisture" && r.op === "below" && r.at === 40 && r.do === "pump.dose" && r.to === 5) },
  { ask: "scare the birds: wave an arm for 10 seconds when something moves", want: (s) => s.rules.some((r) => r.if === "motion.detected" && r.do === "servo.angle" && r.hold === 10) },
  { ask: "show how full my rain barrel is by measuring the distance down to the water", want: (s) => s.screen === "distance.cm" },
  { ask: "posture buddy, buzz if my face is closer than 45 cm to the monitor", want: (s) => rule(s, "distance.cm", "buzzer", [45, 45], "below") },
  { ask: "alarm if someone moves while the button is held down", want: (s) => both(s, "motion.detected", "button.pressed", "") },
  { ask: "a rover that reverses when something gets within 20cm", want: (s) => rule(s, "distance.cm", "wheels.back", [20, 20], "below") },
  { ask: "make the light blue instead of green", edit: STARTERS[2].spec, want: (s) => s.rules.some((r) => r.do === "lights.blue") && !s.rules.some((r) => r.do === "lights.green") && has(s, "climate", "screen") },
  { ask: "get rid of the buzzer", edit: STARTERS[3].spec, want: (s) => !has(s, "buzzer") && rule(s, "distance.cm", "servo", [60, 60], "below") },
];

it.skipIf(!process.env.BENCH_URL)("designs gadgets with a real local model", async () => {
  const baseUrl = process.env.BENCH_URL!;
  const model = process.env.BENCH_MODEL ?? (await (await fetch(baseUrl + "/models")).json()).data[0].id;
  const client = new LocalModelClient();
  await client.load("api", false, {}, { baseUrl, model, disableThinking: true });
  const results = [];
  const cases = process.env.BENCH_SET === "held-out" ? HELD_OUT : CASES;
  for (const c of cases) {
    const start = performance.now();
    try {
      const d = c.edit ? await refine(client, c.ask, c.edit) : await design(client, c.ask);
      results.push({ ask: c.ask, pass: d.by !== "keywords" && !!d.spec && c.want(d.spec), seconds: +((performance.now() - start) / 1000).toFixed(1), name: d.spec?.name, parts: d.spec?.parts.join(" "), rules: d.spec?.rules.map(describeRule), by: d.by });
    } catch (e) { results.push({ ask: c.ask, pass: false, seconds: 0, error: String(e) }); }
  }
  client.stop();
  const score = results.filter((r) => r.pass).length;
  console.log(JSON.stringify(results, null, 1), `\n${model}: ${score}/${cases.length}, ${(results.reduce((n, r) => n + r.seconds, 0) / cases.length).toFixed(1)} s average`);
  if (process.env.BENCH_RESULTS) writeFileSync(process.env.BENCH_RESULTS, JSON.stringify({ model, score, results }, null, 2) + "\n");
  expect(score).toBeGreaterThanOrEqual(Number(process.env.BENCH_MIN ?? 1));
}, 900_000);
