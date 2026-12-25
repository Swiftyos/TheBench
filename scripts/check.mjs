#!/usr/bin/env node
// The two ways to test. Each step's whole output goes to node_modules/.cache/check/.
// Each has a hard time limit, so nobody sits waiting: 2 minutes for fast, 15 for each step of full.
// A step still going then is stopped. If something had already failed, it's FAILED. If not, it's LATE:
// not checked, which is not the same as passed. fast still ends well then. full ends with 3.
// --budget 300 gives a run that many seconds.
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
const budget = Number(after("--budget") ?? (mode === "fast" ? 120 : 900)); if (!(budget > 0)) stop("--budget is a number of seconds.");
// Under a time limit for the whole run, one slow test on a busy computer isn't a fault of its own.
const patient = mode === "fast" ? [`--testTimeout=${budget * 1000}`, `--hookTimeout=${budget * 1000}`] : [];

// The judge keeps the list of quick tests, so there's only one.
const quick = JSON.parse(/^const QUICK = (\[.*?\]);/m.exec(readFileSync(join(ROOT, "scripts/judge/judge.mjs"), "utf8"))?.[1] ?? "null") ?? stop("The list of quick tests has gone from scripts/judge/judge.mjs.");
// Scratch tests are somebody's notes, and live ones need a model.
const real = readdirSync(join(ROOT, "tests")).filter((f) => f.endsWith(".test.ts") && !/^(scratch|zz|_)|\.scratch\.|\.live\.|Live\.test/.test(f)).sort();
const [n, of] = (part ?? "1/1").split("/").map(Number); if (n > of) stop("--part looks like 2/4.");
const chosen = mode === "fast" ? [...quick, "attribution"].map((t) => t + ".test.ts") : real.filter((_, i) => i % of === n - 1);
// Heavy AI and paper tests run one at a time, so a busy computer doesn't make them look slow.
const HEAVY = /^(benchPapers|benchPaper|benchTurning|benchWind|benchWall|benchWhole|benchArms|benchRide|coreReady|coreSolve|benchDesign|benchIdeas|benchPaint|benchTailor|benchSaid|coreAsks)\.test\.ts$/;
const heavies = mode === "fast" ? [] : chosen.filter((f) => HEAVY.test(f)), files = chosen.filter((f) => !heavies.includes(f)).map((f) => "tests/" + f), heavyFiles = heavies.map((f) => "tests/" + f);
const say = (a) => a.map((x) => "'" + String(x).replaceAll("'", "'\\''") + "'").join(" ");
// Other work often shares this computer, so take less of it when it's busy.
const cores = availableParallelism(), busy = loadavg()[0] > cores * 1.5, workers = Math.max(1, Math.floor((busy ? cores / 3 : cores - 2) / of));
const bin = (b) => join("node_modules/.bin", b), cargo = (dir) => ["cargo", "test", "--release", "--manifest-path", `${dir}/Cargo.toml`];

const STEPS = {
  credit: ["node", "scripts/attribution.mjs", "tree"],
  types: [bin("tsc"), "--noEmit", "-p", "."],
  tests: ["sh", "-c", (() => { const cmds = []; if (files.length) cmds.push(say([bin("vitest"), "run", ...files, `--maxWorkers=${workers}`, "--reporter=verbose", ...patient])); if (heavyFiles.length) cmds.push(say([bin("vitest"), "run", ...heavyFiles, "--maxWorkers=1", "--reporter=verbose", ...patient])); return "bad=0; " + cmds.map((c) => `${c} || bad=1`).join("; ") + "; exit $bad"; })()],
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
  // Its own group, so that stopping it stops everything it started.
  const p = spawn("nice", ["-n", "10", ...STEPS[name]], { cwd: ROOT, detached: true, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: undefined, P: join(OUT, "probe"), /* Only the step called app drives it. */ BENCH_APP: join(OUT, "none") } });
  const hear = (b) => { said += b; to.write(b); }; p.stdout.on("data", hear); p.stderr.on("data", hear);
  p.on("error", (e) => hear(String(e)));
  let over = false; const end = () => { try { process.kill(-p.pid, "SIGKILL"); } catch {} };
  const clock = setTimeout(() => { over = true; end(); }, budget * 1000); running.add(end);
  p.on("close", (code) => {
    clearTimeout(clock); running.delete(end); to.end();
    const late = over && !/^\s*(×|FAIL )|error TS|\.\.\. FAILED|panicked/m.test(said), ok = code === 0;
    console.log(`${ok ? "ok    " : late ? "LATE  " : "FAILED"} ${name.padEnd(8)} ${((Date.now() - from) / 1000).toFixed(0)} s`);
    if (late) console.log(`       Stopped at the ${budget} s limit, so this is NOT checked. Say so, and carry on. So far: ${log}`);
    else if (!ok) { const lines = said.split("\n"), key = lines.filter((l) => /^\s*(×|FAIL )|^\s*(\w*Error): |error TS|^error|panicked|\.\.\. FAILED/.test(l)); console.log([...new Set(key.length ? key : lines.slice(-20))].slice(0, 40).map((l) => "       " + l.trim().slice(0, 220)).join("\n") + `\n       All of it: ${log}`); }
    done(ok ? "ok" : late ? "late" : "failed");
  });
});
const running = new Set(); for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => { for (const end of running) end(); process.exit(130); });
if (want.includes("tests")) console.log(`${files.length} test files, ${workers} at a time${busy ? ", because the computer is busy" : ""}`);
// The steps with Rust in them take every core for a while, so they go one after the other. The rest go together.
const rust = want.filter((w) => ["engine", "desktop", "app"].includes(w)), rest = want.filter((w) => !rust.includes(w));
const results = await Promise.all([...rest.map(run), (async () => { const all = []; for (const r of rust) all.push(await run(r)); return all; })()]);
const ends = results.flat();
process.exit(ends.includes("failed") ? 1 : ends.includes("late") && mode === "full" ? 3 : 0);
