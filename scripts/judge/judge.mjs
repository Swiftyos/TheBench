#!/usr/bin/env node
// Says whether a change is good, by measuring the code with it and without it. Guide: docs/judge.md
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { availableParallelism, loadavg, tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const HELP = `Says whether a change is good, by measuring the code with it and without it.

  node scripts/judge/judge.mjs --mine <files...>   judge only your files, on top of the saved baseline
  node scripts/judge/judge.mjs                     judge everything that differs from the baseline
  node scripts/judge/judge.mjs save                make the folder as it is now the baseline

  --full            every real test and every design, not only the quick set
  --tests a,b       also run the test files with these words in their names
  --meant a,b       changes you intended, by the id shown in brackets; * matches anything
  --as <name>       with save: keep a baseline of your own under this name
  --against <name>  judge against that baseline (default: shared)
  --json            the result as JSON

Exit code: 0 good, 1 not good, 2 couldn't tell.`;

const LIMIT = 0.05; // How much worse a cost may get before it counts.
const BIG = 100_000; // Bytes. Over this a file is usually doing several jobs.
// Many agents share one computer. When it's busy, one of these runs at a time, with two programs at once. When it's free, two run, with three each.
const busy = () => loadavg()[0] > availableParallelism() * 1.5;
const NICE = "15";
const PARTS = 4;
// Finish in well under a minute together. The rest run with --full.
const QUICK = ["agent", "benchDesign", "benchDesk", "benchIdeas.jobs", "benchIdeas.words", "benchOutdoor", "benchPaper", "benchPieces", "benchRefine", "brief", "briefEdit", "briefEvals", "detailedBrief", "errorReport", "folder", "nativeBrief", "openAICompatible", "palArt", "planning", "protocol", "repair", "research", "researchReview", "workbench", "workspace"];
// Cheap and dear, and different kinds of work. The number is how many times, so that each is big enough to measure.
const COSTS = [["furniture/cabinet", 6], ["device/desk box", 3], ["device/wall panel", 2], ["arm/pan and tilt", 1], ["arm/turntable", 1], ["ride/kart", 1]];
// At least one design of every sort. Changing a file named after a sort, such as blocks/ride.ts, adds the rest of that sort.
const DESIGNS = ["robot/balance", "ride/skateboard", "boat/two hulls", "arm/pan and tilt", "bedmachine/plotter", "handler/belt", "fitting/door lock", "furniture/cabinet", "furniture/table", "device/desk box", "device/door plate", "station/sensors", "worn/arm", "family/drone/1", "family/plane/1", "family/cobot/1"];
const SORTS = { house: ["fitting", "furniture"], arms: ["arm"], ride: ["ride"], device: ["device"], feed: ["handler"], worn: ["worn"], post: ["station"], boat: ["boat"], make: ["bedmachine"], limbs: ["robot"], body: ["robot"], move: ["robot"], drone: ["family/drone"], plane: ["family/plane"], jet: ["family/jet"], vtol: ["family/vtol"], heli: ["family/heli"], jetpack: ["family/jetpack"], rocket: ["family/rocket"], launcher: ["family/launcher", "handler/launcher"], cobot: ["family/cobot"] };
const SKIP = /^(public|makezine-projects|product-primers|\.n8n-loop)\//; // Big, and nothing here reads them, bar public, which is linked in.
// No test, page or design reads these, so changing them doesn't mean measuring those again. The engine's own tests have their own key.
const UNREAD = /^(engine|hardware|legacy|docs\/(?!mcp\.md)|scripts\/judge\/judge\.mjs)/;
const isCode = (f) => /^(src|engine\/src|desktop|scripts)\/.*\.(tsx?|mjs|rs|css|py)$/.test(f);
// Scratch tests write into other people's folders and live ones need a model running, so neither is ever run from here.
const isScratch = (f) => /^tests\/(scratch|zz|_)|\.scratch/.test(f);
const isTest = (f) => /^tests\/[^/]+\.test\.ts$/.test(f) && !isScratch(f) && !/\.live\.|Live\.test/.test(f);

const ROOT = resolve(import.meta.dirname, "../.."), STORE = join(ROOT, "node_modules/.cache/judge");
const sha = (x) => createHash("sha1").update(x).digest("hex");
const WORK = join(tmpdir(), "bench-judge-" + sha(ROOT).slice(0, 8)), MY = join(WORK, `run-${process.pid}`);
/** Raise this when the way something is measured here changes, so answers kept from before aren't compared with new ones. */
const MEASURES = 1, TOOL = sha(MEASURES + readFileSync(join(import.meta.dirname, "designs.ts"), "utf8")).slice(0, 10);

class CantTell extends Error {}

// ---- what was asked ----
function options(argv) {
  const o = { do: "judge", mine: null, meant: [], tests: [], full: false, json: false, as: "shared", against: "shared" }, words = (s) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i], next = () => { const v = argv[++i]; if (v === undefined || v.startsWith("--")) throw new CantTell(`${x} needs a value`); return v; };
    if (x === "save") o.do = "save";
    else if (x === "help" || x === "--help" || x === "-h") o.do = "help";
    else if (x === "--full" || x === "--json") o[x.slice(2)] = true;
    else if (x === "--mine") { o.mine ??= []; while (argv[i + 1] && !argv[i + 1].startsWith("--")) o.mine.push(argv[++i]); if (!o.mine.length) throw new CantTell("--mine needs at least one file"); }
    else if (x === "--meant" || x === "--tests") o[x.slice(2)].push(...words(next()));
    else if (x === "--as" || x === "--against") { o[x.slice(2)] = next(); if (!/^[\w-]+$/.test(o[x.slice(2)])) throw new CantTell(`${x} takes letters, numbers and dashes`); }
    else throw new CantTell(`I don't know "${x}". Try --help`);
  }
  return o;
}

// ---- running things: politely, a few at a time, and never left behind ----
const children = new Set(); let free = busy() ? 2 : 3; const queue = [], later = []; // What waits in `later` only starts when nothing else is waiting, so the quick answers come first.
const lane = async (f, last) => { if (free > 0) free--; else await new Promise((go) => (last ? later : queue).push(go)); try { return await f(); } finally { const n = queue.shift() ?? later.shift(); if (n) n(); else free++; } };
const run = (cmd, args, { cwd, env = {}, minutes = 15, last = false } = {}) => lane(() => new Promise((done) => {
  const p = spawn("nice", ["-n", NICE, cmd, ...args], { cwd, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"], detached: true }); children.add(p);
  let out = "", err = "", late = false; p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
  const stop = setTimeout(() => { late = true; end(p); }, minutes * 60_000);
  p.on("close", (code) => { clearTimeout(stop); children.delete(p); done({ code: late ? "timed out" : code, out, err }); });
  p.on("error", (e) => { clearTimeout(stop); children.delete(p); done({ code: "didn't start", out, err: String(e) }); });
}), last);
const end = (p) => { try { process.kill(-p.pid, "SIGTERM"); } catch { /* it has gone already */ } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
let turn = null;
function tidy() { for (const p of children) end(p); if (!process.env.JUDGE_KEEP) rmSync(MY, { recursive: true, force: true }); if (turn) rmSync(turn, { recursive: true, force: true }); turn = null; }
process.on("exit", tidy); for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => process.exit(2));

/** Waits until there's room to measure. */
async function takeTurn() {
  mkdirSync(WORK, { recursive: true });
  for (const d of readdirSync(WORK)) if (/^run-\d+$/.test(d) && !alive(Number(d.slice(4)))) rmSync(join(WORK, d), { recursive: true, force: true });
  const old = join(STORE, "results"); if (existsSync(old)) for (const f of readdirSync(old)) if (Date.now() - statSync(join(old, f)).mtimeMs > 14 * 864e5) rmSync(join(old, f), { force: true });
  for (let told = false; ; ) {
    for (let i = 1; i <= (busy() ? 1 : 2); i++) {
      const d = join(WORK, `turn-${i}`);
      try { mkdirSync(d); writeFileSync(join(d, "pid"), String(process.pid)); turn = d; return; } catch { /* somebody has it */ }
      try { if (Date.now() - statSync(d).mtimeMs > 5000 && !(existsSync(join(d, "pid")) && alive(Number(readFileSync(join(d, "pid"), "utf8"))))) rmSync(d, { recursive: true, force: true }); } catch { /* it has just been given back */ }
    }
    if (!told) { told = true; say("Waiting for my turn: somebody else is measuring."); }
    await new Promise((r) => setTimeout(r, 2000));
  }
}
const say = (s) => process.stderr.write(s + "\n");

// ---- copies of the code ----
const copy = (from, to) => { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to, constants.COPYFILE_FICLONE); const s = statSync(from); utimesSync(to, s.atime, s.mtime); };
const filesNow = () => execFileSync("git", ["ls-files", "-coz", "--exclude-standard"], { cwd: ROOT, maxBuffer: 1e8 }).toString().split("\0").filter((f) => f && !SKIP.test(f) && !f.endsWith(".DS_Store") && existsSync(join(ROOT, f)) && statSync(join(ROOT, f)).isFile());
const under = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)));
/** Puts the files in a folder of their own that can be built and tested, and works out what's in it. from: file -> where it's read from. */
function tree(name, from) {
  const dir = join(MY, name), sums = {};
  for (const [f, at] of from) { try { copy(at, join(dir, f)); sums[f] = sha(readFileSync(join(dir, f))); } catch (e) { if (e.code !== "ENOENT") throw e; /* deleted while we were copying */ } }
  symlinkSync(join(ROOT, "node_modules"), join(dir, "node_modules")); symlinkSync(join(ROOT, "public"), join(dir, "public"));
  // Always this tool's own way of measuring, whatever the copy came with.
  mkdirSync(join(dir, "scripts/judge"), { recursive: true }); copyFileSync(join(import.meta.dirname, "designs.ts"), join(dir, "scripts/judge/designs.ts"));
  writeFileSync(join(dir, "judge.vite.config.ts"), `import { mergeConfig } from "vite"; import base from "./vite.config.ts"; const b = base as { plugins?: unknown[] };
// Without the service worker step: it can't run when a build fails, and its complaint hides the real one.
export default mergeConfig({ ...b, plugins: ((b.plugins ?? []).flat(9) as { name?: string }[]).filter((p) => p?.name !== "palware-service-worker") } as never, { cacheDir: ".judge-vite", logLevel: "error", build: { copyPublicDir: false } });\n`);
  // The same tests with twenty times the patience, because a busy computer isn't a broken change.
  writeFileSync(join(dir, "judge.vitest.config.ts"), `import { defineConfig } from "vitest/config";
const more = (n: string) => String(Number(n.replace(/_/g, "")) * 20);
export default defineConfig({ cacheDir: ".judge-vitest", plugins: [{ name: "patient", enforce: "pre", transform(code, id) { if (/\\/tests\\/[^/]+\\.ts$/.test(id)) return { code: code.replace(/\\}, ?(\\d[\\d_]{3,})\\)/g, (_, n) => "}, " + more(n) + ")").replace(/\\bLONG ?= ?(\\d[\\d_]{3,})/g, (_, n) => "LONG = " + more(n)), map: null }; } }], test: { environment: "node", include: ["tests/**/*.test.ts"], testTimeout: 600000, hookTimeout: 600000 } });\n`);
  const t = { name, dir, sums, key: sha(Object.keys(sums).filter((f) => !UNREAD.test(f)).sort().map((f) => f + sums[f]).join("\n")).slice(0, 16) };
  return t;
}
const where = (name) => join(STORE, "baselines", name);
function baseline(name) {
  const at = where(name), info = join(at, "info.json"); if (!existsSync(info)) throw new CantTell(`There's no baseline called "${name}". Save one with: node scripts/judge/judge.mjs save${name === "shared" ? "" : ` --as ${name}`}`);
  return { ...JSON.parse(readFileSync(info, "utf8")), from: new Map(under(join(at, "files")).map((f) => [f, join(at, "files", f)])) };
}

// ---- measuring one copy. Every answer is kept, so nothing is measured twice. ----
const going = new Map();
function kept(t, what, f) {
  const at = join(STORE, "results", `${t.key}-${TOOL}-${sha(what).slice(0, 10)}.json`); if (!going.has(at)) going.set(at, measured(at, f)); return going.get(at);
}
async function measured(at, f) {
  if (existsSync(at)) try { return JSON.parse(readFileSync(at, "utf8")); } catch { /* half written: measure again */ }
  const v = await f(); if (v.cant) return v; // Not kept, so the next go tries again.
  mkdirSync(dirname(at), { recursive: true }); writeFileSync(at + process.pid, JSON.stringify(v)); renameSync(at + process.pid, at); return v;
}
const bin = (t, n) => join(t.dir, "node_modules/.bin", n), last = (s, n = 3) => s.trim().split("\n").slice(-n).join(" ").slice(0, 400);
/** The part of an error worth reading: from the first line that names it, without the stack. */
const why = (s) => { const l = s.split("\n").map((x) => x.replace(/\x1b\[[\d;]*m/g, "").trim()).filter((x) => x && !/^at |^\(!\)|^✗|^error during build|^Build failed|^[╭│╰─]+$/.test(x)), i = l.findIndex((x) => /error|cannot|could not|not exported|\[[A-Z_]{6,}\]/i.test(x)); return l.slice(Math.max(0, i), Math.max(0, i) + 3).join(" ").slice(0, 400); };

const types = (t) => kept(t, "types", async () => {
  const r = await run(bin(t, "tsc"), ["--noEmit", "--pretty", "false"], { cwd: t.dir }), list = [...r.out.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/gm)].map((m) => ({ file: m[1], line: Number(m[2]), says: `${m[3]} ${m[4]}`.slice(0, 220) }));
  return r.code !== 0 && !list.length ? { cant: `the type check didn't run: ${last(r.out + r.err)}` } : { list };
});
const pages = (t) => kept(t, "pages", async () => {
  const r = await run(bin(t, "vite"), ["build", "--config", "judge.vite.config.ts"], { cwd: t.dir }); if (r.code !== 0) return { broken: why(r.err + "\n" + r.out) };
  const d = join(t.dir, "dist"), out = {};
  for (const h of readdirSync(d).filter((f) => f.endsWith(".html"))) {
    const seen = new Set(), todo = [...readFileSync(join(d, h), "utf8").matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    while (todo.length) { const f = todo.pop(); if (seen.has(f)) continue; seen.add(f); if (f.endsWith(".js")) for (const m of readFileSync(join(d, f), "utf8").matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) todo.push("assets/" + m[1]); }
    out[h] = [...seen].reduce((n, f) => n + gzipSync(readFileSync(join(d, f))).length, 0);
  }
  return { out };
});
async function vitest(t, files, only) {
  const out = join(t.dir, `judge-tests-${sha(files.join() + (only ?? "")).slice(0, 8)}.json`), have = files.filter((f) => t.sums[f]); if (!have.length) return { tests: {} }; // With no files named, vitest would run everything, scratch tests too.
  const r = await run(bin(t, "vitest"), ["run", ...have, "--config", "judge.vitest.config.ts", `--maxWorkers=${busy() ? 1 : 2}`, "--reporter=json", `--outputFile=${out}`, ...(only ? ["-t", only.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")] : [])], { cwd: t.dir, minutes: 90, last: !files.every(isQuick) });
  if (!existsSync(out)) return { cant: `the tests didn't run: ${last(r.err || r.out)}` };
  const tests = {}; for (const x of JSON.parse(readFileSync(out, "utf8")).testResults) {
    const file = "tests/" + x.name.split("/tests/").pop(); if (x.status === "failed" && !x.assertionResults.some((q) => q.status === "failed")) tests[`${file} :: (the file itself)`] = { file, title: null, is: "failed", why: String(x.message ?? "").split("\n")[0].slice(0, 200) };
    for (const q of x.assertionResults) { const k = `${file} :: ${q.fullName}`; if (tests[k]?.is === "failed") continue; tests[k] = { file, title: q.title, is: q.status === "passed" ? "passed" : q.status === "failed" ? "failed" : "skipped", ...(q.status === "failed" ? { why: String(q.failureMessages?.[0] ?? "").split("\n")[0].slice(0, 200) } : {}) }; }
  }
  return { tests };
}
const isQuick = (f) => QUICK.includes(f.slice(6, -8));
/** The quick files go together. Each slower one goes by itself, so a long run can be stopped and picked up again. */
async function tests(t, files, tell) {
  const own = files.filter((f) => t.sums[f] && !isQuick(f)), quick = Object.keys(t.sums).filter((f) => isTest(f) && isQuick(f)).sort(); let done = 0;
  const l = await Promise.all([quick, ...own.map((f) => [f])].map(async (set) => { const v = await kept(t, "tests " + set.join(), () => vitest(t, set)); if (tell && own.length > 3 && set !== quick) say(`  ${++done} of ${own.length} slower test files done, ${t.name} the change`); return v; }));
  return { cant: l.map((x) => x.cant).filter(Boolean).join("; ") || undefined, tests: Object.assign({}, ...l.map((x) => x.tests)) };
}
const bundle = (t) => (t.bundle ??= (async () => {
  const out = join(t.dir, "judge-designs.mjs"), wasm = "node_modules/manifold-3d/manifold.wasm", make = join(t.dir, "judge-bundle.mjs");
  writeFileSync(make, `import { build } from "vite"; import { readFileSync } from "node:fs"; const wasm = readFileSync("${wasm}").toString("base64");
await build({ root: ${JSON.stringify(t.dir)}, configFile: false, logLevel: "error", publicDir: false, cacheDir: ".judge-bundle", ssr: { noExternal: true }, define: { "import.meta.vitest": "undefined" },
  plugins: [{ name: "wasm-inside", enforce: "pre", transform(code, id) { if (/manifold-3d\\/manifold\\.js$/.test(id)) return { code: code.replaceAll("fs.readFileSync(", "readWasm(") + "\\nfunction readWasm() { return Buffer.from(\\"" + wasm + "\\", \\"base64\\"); }\\n", map: null }; } }],
  build: { ssr: "scripts/judge/designs.ts", target: "node22", outDir: ".", emptyOutDir: false, minify: false, assetsInlineLimit: () => true, rolldownOptions: { output: { format: "es", entryFileNames: "judge-designs.mjs", codeSplitting: false } } } });\n`);
  const r = await run(process.execPath, [make], { cwd: t.dir }); return r.code === 0 && existsSync(out) ? { out } : { broken: why(r.err + "\n" + r.out) };
})());
const designs = (t, some) => kept(t, "designs " + some, async () => {
  const b = await bundle(t); if (b.broken) return b; const all = {};
  const bad = (await Promise.all(Array.from({ length: PARTS }, async (_, i) => { const at = join(t.dir, `judge-look-${sha(some).slice(0, 6)}-${i + 1}.json`), r = await run(process.execPath, [b.out, "look", String(i + 1), String(PARTS), some, at], { cwd: t.dir, env: { ROOT: t.dir }, minutes: 180 }); if (r.code !== 0 || !existsSync(at)) return why(r.err + "\n" + r.out) || String(r.code); Object.assign(all, JSON.parse(readFileSync(at, "utf8"))); }))).filter(Boolean);
  return bad.length ? { broken: bad[0] } : { all };
});
// One thread and fixed seeds: the work then repeats to within about 0.5%, however busy the computer is. Peak memory doesn't: see sideBySide.
const once = async (t, b, name, n) => { const r = await run("/usr/bin/time", ["-l", process.execPath, "--single-threaded", "--hash-seed=7", "--random-seed=7", b.out, "cost", name, String(n)], { cwd: t.dir, env: { ROOT: t.dir } }), get = (w) => Number(new RegExp(`(\\d+)\\s+${w}`).exec(r.err)?.[1]); return r.code === 3 ? null : r.code !== 0 ? { broken: why(r.err) } : { work: get("instructions retired"), memory: get("peak memory footprint") }; };
/** Both versions of one design, measured side by side five times, and the middle value of each. Peak memory goes up when the computer is calm and
 *  down when it's busy, so a number from another moment can't be compared with one from now. */
const sideBySide = (x, y, n, k, bases) => kept(y, `side by side ${n} ${x.key}`, async () => {
  const b = [await bundle(x), await bundle(y)], got = [[], []]; if (b[0].broken || b[1].broken) return { broken: b[0].broken ?? b[1].broken };
  // Three rounds that all say the same are enough.
  const clear = () => got.every((l) => l.length === 3) && ["work", "memory"].some((w) => got[0].every((p, r) => got[1][r][w] > p[w] * (1 + LIMIT) && (w === "work" || got[1][r][w] - p[w] > 10e6)));
  for (let i = 0; i < 5 && !(i === 3 && clear()); i++) (await Promise.all([x, y].map((t, s) => once(t, b[s], n === "starting up" ? "nothing" : n, k)))).forEach((v, s) => { if (v && !v.broken) got[s].push({ work: n === "starting up" ? v.work : (v.work - bases[s]) / k, memory: v.memory }); });
  const middle = (l, w) => l.map((v) => v[w]).sort((a, b) => a - b)[l.length >> 1]; if (got.some((l) => l.length < 3)) return { broken: "it stopped while being measured again" };
  return { was: { work: middle(got[0], "work"), memory: middle(got[0], "memory") }, now: { work: middle(got[1], "work"), memory: middle(got[1], "memory") } };
});
const costs = (t) => kept(t, "costs " + JSON.stringify(COSTS), async () => {
  if (process.platform !== "darwin") return { cant: "instructions are only counted on a Mac" };
  const b = await bundle(t); if (b.broken) return b;
  const one = (n, k) => once(t, b, n, k), base = await one("nothing", 0), rows = await Promise.all(COSTS.map(async ([n, k]) => [n, await one(n, k), k])); if (!base?.work) return { cant: "instructions couldn't be counted" };
  return { out: { "starting up": base, ...Object.fromEntries(rows.filter(([, v]) => v).map(([n, v, k]) => [n, v.broken ? v : { work: (v.work - base.work) / k, memory: v.memory }])) } };
});
/** The engine's own tests. Each copy has a build folder of its own: sharing one, cargo takes the first copy's build for the second's.
 *  A file is only written when its contents differ, and then with the time now, because cargo goes by the time to see what to compile again. */
const engine = (t) => kept({ ...t, key: sha(Object.keys(t.sums).filter((f) => f.startsWith("engine/")).sort().map((f) => f + t.sums[f]).join()).slice(0, 16) }, "engine, built apart", async () => {
  const at = join(WORK, `engine-${turn.slice(-1)}-${t.name}`), mine = Object.keys(t.sums).filter((f) => /^(engine\/|src\/bench\/sim\/)/.test(f)), code = join(at, "code");
  if (existsSync(code)) for (const f of under(code)) if (!mine.includes(f)) rmSync(join(code, f));
  for (const f of mine) { const to = join(code, f); if (existsSync(to) && sha(readFileSync(to)) === t.sums[f]) continue; mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, readFileSync(join(t.dir, f))); }
  const r = await run("cargo", ["test", "--offline", "--no-fail-fast"], { cwd: join(code, "engine"), env: { CARGO_TARGET_DIR: join(at, "target") }, minutes: 30 }), out = {}; let file = "";
  for (const l of (r.err + "\n" + r.out).split("\n")) { const m = /^test (\S+) \.\.\. (ok|FAILED|ignored)/.exec(l); if (m) out[file + m[1]] = m[2] === "ok" ? "passed" : m[2] === "FAILED" ? "failed" : "skipped"; }
  return Object.keys(out).length ? { out } : { broken: last(r.err.split("\n").filter((l) => /^error/.test(l)).join("\n") || r.err, 4) };
});

// ---- comparing two copies ----
const pc = (r) => `${r >= 1 ? "+" : "−"}${(Math.abs(r - 1) * 100).toFixed(1)}%`, kb = (n) => `${Math.round(n / 1000)} KB`, few = (l, n = 6) => l.slice(0, n).join(", ") + (l.length > n ? ` and ${l.length - n} more` : "");
async function compare(before, after, o) {
  const problems = [], notes = [], better = [], rows = [], unsure = [], changed = [...new Set([...Object.keys(before.sums), ...Object.keys(after.sums)])].filter((f) => before.sums[f] !== after.sums[f]).sort();
  /** firm: can't be waved through with --meant. */
  const bad = (id, says, firm = false) => problems.push({ id, says, firm }), row = (name, says) => rows.push([name, says]);
  const pair = async (name, f, then) => { const [x, y] = await Promise.all([f(before), f(after)]); if (y.cant || x.cant) { unsure.push(`${name}: ${y.cant ?? x.cant}`); return; } if (x.broken && y.broken) { unsure.push(`${name}: neither the baseline nor the change builds. ${y.broken}`); return; } await then(x, y); say(`  ${name} done`); };
  const words = o.tests.map((w) => w.toLowerCase()), real = Object.keys(after.sums).filter(isTest).sort(), picked = real.filter((f) => o.full || isQuick(f) || changed.includes(f) || words.some((w) => f.toLowerCase().includes(w)));
  // The files that changed, by name and by folder, so blocks/house/doors.ts counts as house too.
  const about = [...new Set(changed.filter((f) => f.startsWith("src/")).flatMap((f) => f.split("/").slice(-2).map((s) => s.replace(/\.\w+$/, "").toLowerCase())))], also = [...new Set(about.flatMap((s) => SORTS[s] ?? []))].sort(), sets = o.full ? ["all"] : [DESIGNS.join(), ...also.map((s) => s + "*")];
  /** Several sets as one, each kept by itself so the usual ones aren't measured again. */
  const look = async (t) => { const l = await Promise.all(sets.map((s) => designs(t, s))); return l.find((x) => x.broken || x.cant) ?? { all: Object.assign({}, ...l.map((x) => x.all)) }; };
  for (const w of words) if (!real.some((f) => f.toLowerCase().includes(w))) unsure.push(`tests: no test file has "${w}" in its name`);

  await Promise.all([
    pair("types", types, (x, y) => {
      const count = new Map(); for (const e of x.list) count.set(e.file + e.says, (count.get(e.file + e.says) ?? 0) + 1); let fresh = 0;
      for (const e of y.list) { const k = e.file + e.says, n = count.get(k) ?? 0; if (n) { count.set(k, n - 1); continue; } if (isScratch(e.file)) { notes.push(`new type error in a scratch test, which stops "npm run build" too: ${e.file}:${e.line}`); continue; } fresh++; bad(`type:${e.file}`, `${e.file}:${e.line} ${e.says}`, true); }
      const gone = [...count.values()].reduce((a, b) => a + b, 0); if (gone) better.push(`${gone} type errors gone`); row("types", `${fresh} new errors, ${y.list.length - fresh} that were there before`);
      if (fresh && o.mine) notes.push("If a type error is about something from a file you didn't list, add that file to --mine.");
    }),
    pair("tests", (t) => tests(t, picked, true), async (x, y) => {
      const fell = Object.entries(y.tests).filter(([k, v]) => v.is === "failed" && x.tests[k]?.is !== "failed"), by = Map.groupBy(fell, ([, v]) => v.file); let real2 = 0;
      // A test that starts failing gets a second go on both copies, so a busy computer isn't blamed on the change.
      await Promise.all([...by].map(async ([file, l]) => {
        const titles = l.some(([, v]) => v.title === null) ? undefined : l.map(([, v]) => v.title), [again, was] = await Promise.all([vitest(after, [file], titles), vitest(before, [file], titles)]);
        if (again.cant || was.cant) { unsure.push(`tests: ${again.cant ?? was.cant}`); return; }
        for (const [k, v] of l) { if (again.tests[k]?.is === "passed") notes.push(`failed once, then passed: ${k}`); else if (was.tests[k]?.is === "failed") notes.push(`fails without your change too: ${k}`); else { real2++; bad(`test:${file.slice(6, -8)}`, `${k}\n      ${again.tests[k]?.why ?? v.why ?? ""}`, true); } }
      }));
      for (const [k, v] of Object.entries(x.tests)) if (after.sums[v.file] && v.is === "passed" && y.tests[k]?.is !== "passed" && y.tests[k]?.is !== "failed") bad(`gone:${v.file.slice(6, -8)}`, `this test used to pass and is ${y.tests[k] ? "skipped" : "gone"} now: ${k}`);
      const won = Object.entries(y.tests).filter(([k, v]) => v.is === "passed" && x.tests[k]?.is === "failed").length; if (won) better.push(`${won} tests pass that used to fail`);
      const n = (w) => Object.values(y.tests).filter((v) => v.is === w).length; row("tests", `${n("passed")} pass, ${real2} newly failing, ${n("failed") - fell.length} that failed before, in ${picked.length} of ${real.length} files`);
    }),
    pair("designs", look, (x, y) => {
      if (y.broken) { bad("design:all", `the design code no longer builds or runs: ${y.broken}`, true); row("designs", "don't build"); return; } if (x.broken) { notes.push("the baseline's design code didn't build, so designs couldn't be compared"); return; }
      const names = Object.keys(x.all); let same = 0, moved = 0, lost = 0;
      for (const n of names) {
        const p = x.all[n], q = y.all[n]; if (!q) { lost++; bad(`design:${n}`, `${n} is gone`); continue; } if (q.refuses && !p.refuses) { lost++; bad(`broken:${n}`, `${n} can't be built any more: ${q.refuses}`); continue; } if (p.refuses) { if (!q.refuses) better.push(`${n} can be built now`); continue; }
        const off = Object.keys({ ...p, ...q }).filter((k) => k !== "fails" && p[k] !== q[k]); if (!off.length) { same++; continue; } moved++;
        for (const k of Object.keys(q.fails ?? {})) { const was = p.fails?.[k] ?? [], now = q.fails[k]; if (now.length > was.length) bad(`broken:${n}`, `${n} fails ${now.length - was.length} more under "${k}": ${few(now.filter((v) => !was.includes(v)), 3) || few(now, 3)}`); else if (now.length < was.length) better.push(`${n} fails ${was.length - now.length} fewer under "${k}"`); }
        if (String(q["how it moves"]).startsWith("stopped") && !String(p["how it moves"]).startsWith("stopped")) bad(`broken:${n}`, `${n} stops in the simulator: ${q["how it moves"]}`);
        bad(`design:${n}`, `${n} came out different: ${off.map((k) => (k === "parts" || k === "kg" ? `${k} ${p[k]} → ${q[k]}` : k)).join(", ")}`);
      }
      const fresh = Object.keys(y.all).filter((n) => !x.all[n]); for (const n of fresh) if (y.all[n].refuses) bad(`broken:${n}`, `${n} is new and can't be built: ${y.all[n].refuses}`); if (fresh.length) notes.push(`new designs: ${few(fresh)}`);
      row("designs", `${same} the same, ${moved} different, ${lost} that can't be built any more`);
    }),
    pair("cost", costs, async (x, y) => {
      if (y.broken || x.broken) return; let worst = 0, sum = [0, 0];
      for (let [n, p] of Object.entries(x.out)) {
        let q = y.out[n]; if (!q) continue; if (p.broken || q.broken) { if (!p.broken) bad(`broken:${n}`, `${n} stopped while being measured: ${q.broken}`); continue; }
        const far = (a, b) => Math.abs(b.work / a.work - 1) > LIMIT || (Math.abs(b.memory / a.memory - 1) > LIMIT && Math.abs(b.memory - a.memory) > 10e6), k = COSTS.find(([c]) => c === n)?.[1] ?? 0;
        if (far(p, q)) { const both = await sideBySide(before, after, n, k, [x.out["starting up"].work, y.out["starting up"].work]); if (!both.broken) [p, q] = [both.was, both.now]; }
        const r = q.work / p.work, m = q.memory / p.memory; sum[0] += p.work; sum[1] += q.work; worst = Math.max(worst, r);
        if (r > 1 + LIMIT) bad(`cost:${n}`, `${n} takes ${pc(r)} more work: ${(p.work / 1e9).toFixed(2)} → ${(q.work / 1e9).toFixed(2)} billion instructions`.replace("+", "")); else if (r < 1 - LIMIT) better.push(`${n} takes ${pc(r).slice(1)} less work`);
        if (m > 1 + LIMIT && q.memory - p.memory > 10e6) bad(`memory:${n}`, `${n} needs more memory at its peak: ${Math.round(p.memory / 1e6)} → ${Math.round(q.memory / 1e6)} MB`); else if (m < 1 - LIMIT && p.memory - q.memory > 10e6) better.push(`${n} needs ${Math.round((p.memory - q.memory) / 1e6)} MB less memory`);
      }
      row("cost", `${pc(sum[1] / sum[0])} work overall, ${pc(worst)} at worst`);
    }),
    pair("download", pages, (x, y) => {
      if (y.broken) { bad("download:build", `the app doesn't build any more: ${y.broken}`, true); row("download", "doesn't build"); return; } if (x.broken) { better.push("the app builds again"); return; }
      for (const [h, n] of Object.entries(y.out)) { const was = x.out[h]; if (!was) { notes.push(`new page ${h}, ${kb(n)}`); continue; } if (n / was > 1 + LIMIT) bad(`download:${h}`, `${h} downloads ${kb(n)} before it starts, up from ${kb(was)} (compressed)`); else if (n / was < 1 - LIMIT) better.push(`${h} downloads ${kb(was - n)} less`); }
      row("download", `bench.html ${pc((y.out["bench.html"] ?? 1) / (x.out["bench.html"] ?? 1))}, ${kb(y.out["bench.html"] ?? 0)} compressed`);
    }),
    changed.some((f) => /^engine\/(src|tests|Cargo)/.test(f)) && pair("engine", engine, (x, y) => {
      if (y.broken) { bad("engine:build", `the engine or its tests don't compile: ${y.broken}`, true); return; } const fell = Object.entries(y.out).filter(([k, v]) => v === "failed" && x.out?.[k] !== "failed"); for (const [k] of fell) bad(`engine:${k}`, `engine test newly failing: ${k}`, true);
      for (const [k, v] of Object.entries(x.out ?? {})) if (v === "passed" && !y.out[k]) bad(`gone:engine`, `this engine test used to pass and is gone now: ${k}`); row("engine", `${Object.values(y.out).filter((v) => v === "passed").length} tests pass, ${fell.length} newly failing`);
    }),
  ]);
  if (changed.some((f) => /^engine\/(src|Cargo)/.test(f)) && !changed.includes("src/bench/sim/engine.wasm")) bad("engine:old", "engine/src changed but src/bench/sim/engine.wasm didn't, so the app still runs the old engine. Build it with scripts/build-engine.sh");
  const size = (t, f) => (t.sums[f] ? statSync(join(t.dir, f)).size : 0); let grown = 0;
  for (const f of changed.filter(isCode)) { const was = size(before, f), now = size(after, f); if (now > BIG && was <= BIG) { grown++; bad(`file:${f}`, `${f} is ${kb(now)}${was ? `, up from ${kb(was)}` : " and new"}. Over ${kb(BIG)} a file is usually doing several jobs: split it by job`); } else if (was > BIG && now > was * (1 + LIMIT)) notes.push(`${f} was already too big and grew: ${kb(was)} → ${kb(now)}`); else if (was > BIG && now <= BIG && now) better.push(`${f} is no longer over ${kb(BIG)}`); }
  row("file sizes", `${grown} newly over ${kb(BIG)}`);
  const dropped = Object.keys(before.sums).filter((f) => isTest(f) && !after.sums[f]); for (const f of dropped) bad(`gone:${f.slice(6, -8)}`, `test file deleted: ${f}`);
  const left = real.filter((f) => !picked.includes(f)).map((f) => f.slice(6, -8)), stems = about.filter((s) => s.length > 3), near = left.filter((n) => stems.some((s) => n.toLowerCase().replace(/^bench/, "").startsWith(s)));
  const order = ["types", "tests", "designs", "cost", "download", "file sizes", "engine"]; rows.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  return { changed, problems, notes, better, rows, unsure, left, near };
}

// ---- the two jobs ----
async function save(o) {
  await takeTurn(); say("Copying the folder as it is now…"); const t = tree("now", new Map(filesNow().map((f) => [f, join(ROOT, f)]))), at = where(o.as), fresh = `${at}.new-${process.pid}`;
  mkdirSync(join(fresh, "files"), { recursive: true }); for (const f of Object.keys(t.sums)) copy(f === "scripts/judge/designs.ts" ? join(ROOT, f) : join(t.dir, f), join(fresh, "files", f));
  say("Measuring it…"); const [ty, te, de, co, pa] = await Promise.all([types(t), tests(t, []), designs(t, DESIGNS.join()), costs(t), pages(t)]);
  const cant = [ty, te, de, co, pa].map((x) => x.cant).filter(Boolean); if (cant.length) throw new CantTell(cant.join("; "));
  const failing = Object.values(te.tests).filter((v) => v.is === "failed").length, state = { types: ty.list.length, failing, designs: de.broken ? "don't build" : Object.keys(de.all).length - 1, builds: !pa.broken };
  let commit = ""; try { commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).toString().trim(); } catch { /* no commits yet */ }
  writeFileSync(join(fresh, "info.json"), JSON.stringify({ name: o.as, at: new Date().toISOString(), commit, state })); const old = `${at}.old-${process.pid}`; if (existsSync(at)) renameSync(at, old); renameSync(fresh, at); rmSync(old, { recursive: true, force: true });
  const says = `Saved "${o.as}": ${Object.keys(t.sums).length} files, ${state.types} type errors, ${failing} quick tests failing, ${state.designs} designs, the app ${state.builds ? "builds" : "DOESN'T BUILD"}.`; console.log(o.json ? JSON.stringify({ saved: o.as, ...state }) : says + (de.broken || pa.broken ? `\nA baseline that doesn't build can't judge much. ${de.broken ?? pa.broken}` : "")); return 0;
}
async function judge(o) {
  const base = baseline(o.against), t0 = Date.now(); let from;
  const now = new Map(filesNow().map((f) => [f, join(ROOT, f)]));
  if (!o.mine) from = now;
  else {
    const all = new Set([...base.from.keys(), ...now.keys()]); from = new Map(base.from);
    for (const m of o.mine) { const p = relative(ROOT, isAbsolute(m) ? m : resolve(m)).replace(/\/$/, ""), hit = [...all].filter((f) => f === p || f.startsWith(p + "/")); if (p.startsWith("..") || !p || !hit.length) throw new CantTell(`"${m}" isn't a file or folder in the project that this looks at`); for (const f of hit) if (now.has(f)) from.set(f, now.get(f)); else from.delete(f); }
  }
  await takeTurn(); const before = tree("before", base.from), after = tree("after", from), when = new Date(base.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  if (!Object.keys({ ...before.sums, ...after.sums }).some((f) => before.sums[f] !== after.sums[f])) { console.log(o.json ? JSON.stringify({ verdict: "same", changed: [] }) : `NOTHING TO JUDGE: ${o.mine ? "those files are" : "the folder is"} the same as the "${base.name}" baseline from ${when}.`); return 0; }
  say(`Measuring ${o.mine ? "your files" : "everything that changed"} against "${base.name}"${o.full ? ", all of it. This takes many minutes" : ""}…`); const r = await compare(before, after, o);
  const meant = (id) => o.meant.some((m) => new RegExp("^" + m.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$").test(id)), waved = r.problems.filter((p) => !p.firm && meant(p.id)), open = r.problems.filter((p) => !waved.includes(p));
  const verdict = open.length ? "bad" : r.unsure.length ? "unsure" : "good", secs = Math.round((Date.now() - t0) / 1000);
  if (o.json) { console.log(JSON.stringify({ verdict, baseline: base.name, saved: base.at, full: o.full, changed: r.changed, problems: open, meant: waved, better: r.better, notes: r.notes, unsure: r.unsure, checks: Object.fromEntries(r.rows), notRun: o.full ? [] : r.left, seconds: secs }, null, 1)); return { good: 0, bad: 1, unsure: 2 }[verdict]; }
  const list = (head, l, f = (x) => x, n = 25) => { if (!l.length) return; console.log(`\n${head}`); for (const x of l.slice(0, n)) console.log("  " + f(x)); if (l.length > n) console.log(`  and ${l.length - n} more (use --json to see them all)`); };
  console.log(`${{ good: "GOOD", bad: "NOT GOOD YET", unsure: "CAN'T TELL" }[verdict]}: ${open.length ? `${open.length} thing${open.length > 1 ? "s" : ""} to fix or confirm` : verdict === "good" ? (waved.length ? `nothing got worse beyond the ${waved.length} you meant` : "nothing got worse") : "part of it couldn't be measured"}. ${r.changed.length} changed file${r.changed.length > 1 ? "s" : ""}, against "${base.name}" from ${when}, ${secs} s.`);
  list("To fix or confirm", open, (p) => `[${p.id}] ${p.says}`); if (open.some((p) => !p.firm)) console.log(`\n  If you meant one of these, say so: --meant '${open.find((p) => !p.firm).id}'${open.some((p) => p.firm) ? ". Type errors, failing tests and broken builds can't be waved through" : ""}`);
  list("Couldn't be measured", r.unsure); list("You said you meant", waved, (p) => `[${p.id}] ${p.says}`); list("Better", r.better); list("Worth knowing", r.notes, undefined, 10);
  list("Checked", r.rows, ([n, s]) => n.padEnd(11) + s); if (o.mine) list("Files judged", r.changed, undefined, 12);
  if (!o.full) console.log(`\nNot run: ${r.left.length} slower test files and the other designs.${r.near.length ? ` Closest to your change: --tests ${r.near.slice(0, 4).join(",")}.` : ""} Use --full before publishing.`);
  return { good: 0, bad: 1, unsure: 2 }[verdict];
}

try { const o = options(process.argv.slice(2)); if (o.do === "help") { console.log(HELP); process.exit(0); } process.exitCode = await (o.do === "save" ? save(o) : judge(o)); }
catch (e) { console.log(e instanceof CantTell ? `CAN'T TELL: ${e.message}` : `CAN'T TELL: the judge itself broke. ${e.stack}`); process.exitCode = 2; }
process.stdout.write("", () => process.exit()); // Only once everything has been read, or a program reading this gets half of it.
