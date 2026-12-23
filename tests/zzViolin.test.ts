import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { weigh } from "../src/bench/studio/route";
import { THINGS } from "../src/bench/things";
it("x", () => { const go = () => { const w = weigh("a violin", { thing: "violin", how: "instrument", works: "" }); return `${THINGS.length} sure ${w.sure?.way} ${w.recipes.slice(0, 3).map((x) => `${x.way} ${x.score.toFixed(2)} own ${x.own}`)} | ${w.machines.slice(0, 2).map((x) => `${x.way} ${x.score.toFixed(2)}`)}`; }; const a = go(); THINGS.splice(THINGS.findIndex((t) => t.id === "dronedock"), 1); writeFileSync(process.env.OUT!, `with ${a}\nwithout ${go()}\n`); });
