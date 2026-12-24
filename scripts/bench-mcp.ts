// The Bench's tools, for any LLM. scripts/build-mcp.sh makes one file of this, and docs/mcp.md says how to connect a client to it.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isMainThread } from "node:worker_threads";
import { work } from "../src/bench/mcp/crew";
import { disk, save, shed } from "../src/bench/mcp/disk";
import { kit } from "../src/bench/mcp/kit";
import { HOW, INFO } from "../src/bench/mcp/info";
import { main } from "../src/bench/mcp/main";
import { toolbox } from "../src/bench/studio/tools";
/** The page that opens shared links. BENCH_SITE points it somewhere else. */
const SITE = process.env.BENCH_SITE || "http://localhost:5198/bench.html";
/** The file Python scripts use: beside this program once it's built, and in python/ before that. */
const python = ["./bench.py", "../python/bench.py"].map((f) => fileURLToPath(new URL(f, import.meta.url))).find((f) => existsSync(f));
const tools = toolbox(async () => ({ ...(await kit()), store: disk(), tools: shed(), site: SITE, save, ...(python ? { python } : {}) }));
if (isMainThread) void main(process.argv.slice(2), tools, import.meta.url, { ...INFO, says: `${INFO.says} ${HOW}` }); else work(tools);
