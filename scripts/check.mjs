#!/usr/bin/env node
// The two ways to test. Each step's whole output goes to node_modules/.cache/check/.
//   node scripts/check.mjs fast                     credit, types and the quick tests. For after every change
//   node scripts/check.mjs full                     everything that needs no model running. For before a merge or a release
//   node scripts/check.mjs full --only tests,build  some of its steps: credit, types, tests, build, tools, engine, desktop, app
//   node scripts/check.mjs full --only tests --part 2/4   a quarter of the tests, so the quarters can run apart
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, ".."), OUT = join(ROOT, "node_modules/.cache/check"), args = process.argv.slice(2), mode = args[0];
const after = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] ?? "" : undefined);
const stop = (s) => { console.error(s); process.exit(2); };
if (mode !== "fast" && mode !== "full") stop("Say which: fast or full. The top of scripts/check.mjs has the rest.");
const part = after("--part"); if (part !== undefined && !/^[1-9]\d*\/[1-9]\d*$/.test(part)) stop("--part looks like 2/4.");

// The judge keeps the list of quick tests, so there's only one.
const quick = JSON.parse(/^const QUICK = (\[.*?\]);/m.exec(readFileSync(join(ROOT, "scripts/judge/judge.mjs"), "utf8"))?.[1] ?? "null") ?? stop("The list of quick tests has gone from scripts/judge/judge.mjs.");
// Scratch tests are somebody's notes, and live ones need a model.
const real = readdirSync(join(ROOT, "tests")).filter((f) => f.endsWith(".test.ts") && !/^(scratch|zz|_)|\.scratch\.|\.live\.|Live\.test/.test(f)).sort();
const [n, of] = (part ?? "1/1").split("/").map(Number); if (n > of) stop("--part looks like 2/4.");
const files = (mode === "fast" ? [...quick, "attribution"].map((t) => t + ".test.ts") : real.filter((_, i) => i % of === n - 1)).map((f) => "tests/" + f);
// Other work often shares this computer, so take less of it when it's busy.
const cores = availableParallelism(), busy = loadavg()[0] > cores * 1.5, workers = Math.max(1, Math.floor((busy ? cores / 3 : cores - 2) / of));
const bin = (b) => join("node_modules/.bin", b), cargo = (dir) => ["cargo", "test", "--release", "--manifest-path", `${dir}/Cargo.toml`];

const STEPS = {
  credit: ["node", "scripts/attribution.mjs", "tree"],
  types: [bin("tsc"), "--noEmit", "-p", "."],
  tests: [bin("vitest"), "run", ...files, `--maxWorkers=${workers}`, "--reporter=verbose"],
  // Never into dist/, which may be in use.
  build: [bin("vite"), "build", "--outDir", join(OUT, "dist"), "--emptyOutDir"],
  tools: ["sh", "scripts/build-mcp.sh", join(OUT, "mcp")],
  engine: cargo("engine"),
  desktop: cargo("desktop"),
  // Drives a copy of the Mac app made now, out of sight. An old copy would fail for changes it doesn't have.
  app: ["sh", "-ec", `bad=0; PROBE=1 CARGO_TARGET_DIR="$P/target" WEB="$P/web" sh scripts/build-desktop.sh "$P"; export BENCH_APP="$P/Bench.app/Contents/MacOS/Bench"; ${bin("vitest")} run tests/benchDesk.test.ts || bad=1; ${bin("vitest")} run --config desktop/vitest.config.ts || bad=1; exit $bad`],
};
const all = mode === "fast" ? ["credit", "types", "tests"] : Object.keys(STEPS).filter((s) => s !== "app" || process.platform === "darwin"), want = after("--only")?.split(",") ?? all;
for (const w of want) if (!all.includes(w)) stop(`There's no step called "${w}" in ${mode}. There's ${all.join(", ")}.`);

mkdirSync(join(OUT, "mcp"), { recursive: true });
const run = (name) => new Promise((done) => {
  const log = join(OUT, `${mode}-${name}${part ? "-" + part.replace("/", "of") : ""}.log`), to = createWriteStream(log), from = Date.now(); let said = "";
  const p = spawn("nice", ["-n", "10", ...STEPS[name]], { cwd: ROOT, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: undefined, P: join(OUT, "probe"), /* Only the step called app drives it. */ BENCH_APP: join(OUT, "none") } });
  const hear = (b) => { said += b; to.write(b); }; p.stdout.on("data", hear); p.stderr.on("data", hear);
  p.on("error", (e) => hear(String(e)));
  p.on("close", (code) => {
    to.end(); const ok = code === 0; console.log(`${ok ? "ok    " : "FAILED"} ${name.padEnd(8)} ${((Date.now() - from) / 1000).toFixed(0)} s`);
    if (!ok) { const lines = said.split("\n"), key = lines.filter((l) => /^\s*FAIL |^\s*(\w*Error): |error TS|^error|panicked|\.\.\. FAILED/.test(l)); console.log([...new Set(key.length ? key : lines.slice(-20))].slice(0, 40).map((l) => "       " + l.trim().slice(0, 220)).join("\n") + `\n       All of it: ${log}`); }
    done(ok);
  });
});
if (want.includes("tests")) console.log(`${files.length} test files, ${workers} at a time${busy ? ", because the computer is busy" : ""}`);
// The steps with Rust in them take every core for a while, so they go one after the other. The rest go together.
const rust = want.filter((w) => ["engine", "desktop", "app"].includes(w)), rest = want.filter((w) => !rust.includes(w));
const results = await Promise.all([...rest.map(run), (async () => { let ok = true; for (const r of rust) ok = (await run(r)) && ok; return ok; })()]);
process.exit(results.every(Boolean) ? 0 : 1);
