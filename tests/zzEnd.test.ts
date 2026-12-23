import { appendFileSync, writeFileSync } from "node:fs"; import { it } from "vitest";
import { kit } from "../src/bench/mcp/kit"; import { memory, toolbox } from "../src/bench/studio/tools"; import { png } from "../src/bench/machine/shoot"; void png;
const store = memory(), box = toolbox(async () => ({ ...(await kit()), store, site: "https://example.test/bench.html" })), call = (n: string, a: object) => Promise.resolve(box.find((t) => t.name === n)!.run(a as never, {})) as Promise<any>;
it("end to end", async () => { const out = process.env.OUT!, log = (s: string) => appendFileSync(out, s + "\n"); writeFileSync(out, "");
  const [ask, ...then] = JSON.parse(process.env.ASKS!) as string[]; let t = performance.now(); const r = await call("start_design", { words: ask }); log(`## ${ask} (${Math.round(performance.now() - t)} ms) failed ${!!r.failed}\n${r.say.slice(0, 3800)}\nDATA ${JSON.stringify({ ...r.data, settings: undefined, parts: r.data?.parts }).slice(0, 700)}`); if (r.pieces?.[0]?.data) writeFileSync(`${out}.png`, Buffer.from(r.pieces[0].data, "base64"));
  for (const w of then) { t = performance.now(); const c = await call("change_design", { id: r.data.id, words: w }); log(`\n>> ${w} (${Math.round(performance.now() - t)} ms) failed ${!!c.failed}\n${c.say.slice(0, 1500)}`); }
}, 200000);
