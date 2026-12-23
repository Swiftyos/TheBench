// The heat study cut into few cubes and into many: the answer mustn't hang on how fine they are. Every real box, half of them at a time.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { boxed } from "../src/bench/lab/heat";
import type { Test } from "../src/bench/machine/model";
import type { Engine } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
const REAL = JSON.parse(readFileSync(new URL("./jobs/boxes.json", import.meta.url), "utf8")) as { name: string; t: Test & { kind: "warm" } }[], GOES = 2;
describe("the heat study answers the same with 2,000, 5,000 and 20,000 cubes", () => {
  for (let g = 0; g < GOES; g++) { const some = REAL.filter((_, i) => i % GOES === g); it(some.map((x) => x.name).join(", "), () => { for (const { name, t } of some) { const [few, usual, many] = [2000, 5000, 20000].map((n) => 1 / boxed(e, t, n).finding.margin); expect.soft(Math.abs(few / many - 1), `${name}: ${(few * 100).toFixed(1)}% of the way to its limit with 2,000, ${(many * 100).toFixed(1)}% with 20,000`).toBeLessThan(0.01); expect.soft(Math.abs(usual / many - 1), `${name}: ${(usual * 100).toFixed(1)}% with 5,000, ${(many * 100).toFixed(1)}% with 20,000`).toBeLessThan(0.01); } }, 150000); }
});
