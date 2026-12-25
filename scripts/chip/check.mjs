#!/usr/bin/env node
// Runs the wind tunnel on this computer's graphics chip, in a hidden browser, and holds it to Rust and to the published answers.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
const HELP = `Runs the wind tunnel on this computer's graphics chip, in a hidden browser.

  node scripts/chip/check.mjs                    everything, in Chrome
  node scripts/chip/check.mjs --in mac           in a hidden Mac web view, which is what Safari uses
                                                 A busy Mac hardly runs a page nobody can see, so this can stand still for minutes. Give it a longer --wait.
  node scripts/chip/check.mjs --only same,bar    some of it: card same long bar ball cube corner rod body road odd falls rocket plane
  --engine <file.wasm>    another build of the engine
  --wait <minutes>        give up after this long (20)

Exit code: 0 all good, 1 something is off, 2 couldn't tell.`;
const arg = (k, or) => {
  const i = process.argv.indexOf(k);
  return i < 0 ? or : process.argv[i + 1];
};
if (process.argv.includes("--help")) {
  console.log(HELP);
  process.exit(0);
}
const root = resolve(import.meta.dirname, "../.."),
  where = arg("--in", "chrome"),
  jobs = [
    "card",
    ...arg("--only", "same,long,bar,ball,cube,corner,rod,body,road,odd,falls,rocket,plane")
      .split(",")
      .filter((j) => j !== "card"),
  ],
  wasm = resolve(arg("--engine", join(root, "src/bench/sim/engine.wasm")));
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (where === "chrome" && !existsSync(chrome)) {
  console.error("Chrome isn't here. Set CHROME to where it is.");
  process.exit(2);
}
const out = mkdtempSync(join(tmpdir(), "bench-chip-"));
let going,
  bad = 0,
  seen = 0,
  sent = 0,
  finish;
const over = new Promise((ok) => (finish = ok));
try {
  const { build } = await import("vite");
  await build({
    configFile: false,
    root,
    base: "./",
    logLevel: "error",
    publicDir: false,
    cacheDir: join(out, "cache"),
    define: { "import.meta.vitest": "undefined" },
    worker: { format: "es" },
    build: { outDir: join(out, "page"), target: "es2022", reportCompressedSize: false, chunkSizeWarningLimit: 9000, rollupOptions: { input: join(root, "scripts/chip/page.ts"), output: { entryFileNames: "page.js" } } },
  });
  writeFileSync(join(out, "page/index.html"), '<!doctype html><title>check</title><script type="module" src="page.js"></script>');
  const p = (x) => `${(x * 100).toPrecision(2)}%`;
  const hear = (m) => {
    if (m.done) {
      sent = m.sent;
      return finish(true);
    }
    if (m.note) return console.log(`  ${m.note}`);
    const row = m.row ?? m.same ?? m.time;
    if (row) {
      seen++;
      if (!row.ok) bad++;
    }
    const mark = row?.ok ? "ok " : "BAD";
    if (m.row)
      console.log(
        `${mark} ${m.row.name.padEnd(48)} ${Number(m.row.got ?? NaN)
          .toFixed(4)
          .padStart(9)}   wanted ${m.row.want} (${m.row.limit})`,
      );
    if (m.same) console.log(`${mark} ${m.same.name.padEnd(48)} push off by ${p(m.same.first)} in 48 steps, ${p(m.same.all)} in 300; wind off by ${p(m.same.wind)}. Step 48: ${m.same.push.map((v) => v.toPrecision(8)).join(" against ")}`);
    if (m.time) console.log(`${mark} ${m.time.name.padEnd(8)} study: ${(m.time.chip / 1000).toFixed(1)} s by the ${m.time.by}${m.time.why ? ` (${m.time.why})` : ""}, ${(m.time.wasm / 1000).toFixed(1)} s in WebAssembly. ${m.time.N.toFixed(3)} N against ${m.time.was.toFixed(3)} N`);
    if (m.held && !m.held.frames.count) return; // nobody draws a hidden Mac view, so there's nothing to time
    if (m.held) console.log(`  held up, ${m.held.name}: the page ${m.held.page.most.toFixed(0)} ms at most (${m.held.page.late} times over 34), the screen ${m.held.frames.most.toFixed(0)} ms at most (${m.held.frames.late} of ${m.held.frames.count} over 34, usually ${m.held.frames.middle.toFixed(1)})`);
  };
  const KIND = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm" },
    server = createServer((q, a) => {
      if (q.method === "POST") {
        let t = "";
        q.on("data", (d) => (t += d));
        q.on("end", () => {
          a.end();
          hear(JSON.parse(t));
        });
        return;
      }
      const path = new URL(q.url, "http://x").pathname,
        file = path.endsWith("/engine.wasm") ? wasm : join(out, "page", path === "/" ? "index.html" : path);
      if ((!file.startsWith(out) && file !== wasm) || !existsSync(file)) {
        a.statusCode = 404;
        return a.end();
      }
      a.setHeader("Content-Type", KIND[extname(file)] ?? "application/octet-stream");
      a.setHeader("Cache-Control", "no-store");
      a.end(readFileSync(file));
    });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://localhost:${server.address().port}/?jobs=${jobs.join(",")}`;
  if (where === "mac") {
    const view = join(out, "view"),
      made = spawnSync("swiftc", ["-O", join(root, "scripts/chip/view.swift"), "-o", view], { encoding: "utf8" });
    if (made.status) throw new Error(made.stderr);
    going = spawn(view, [url], { stdio: "ignore" });
  } else going = spawn(chrome, ["--headless=new", `--user-data-dir=${join(out, "chrome")}`, "--no-first-run", "--no-default-browser-check", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", url], { stdio: "ignore" });
  going.on("exit", () => finish(false));
  const t = setTimeout(() => finish(false), Number(arg("--wait", "20")) * 60000),
    all = await over;
  clearTimeout(t);
  server.close();
  server.closeAllConnections();
  if (!all) {
    console.log("It stopped before the end.");
    process.exitCode = 2;
  } else if (!seen || seen !== sent) {
    console.log(`${seen ? `Only ${seen} of ${sent} results arrived` : `None of ${sent} results arrived`}, so this says nothing.${bad ? ` ${bad} of them are off.` : ""}`);
    process.exitCode = 2;
  } else {
    console.log(bad ? `${bad} of ${seen} are off.` : `All ${seen} are good.`);
    process.exitCode = bad ? 1 : 0;
  }
} catch (x) {
  console.error(x.message ?? x);
  process.exitCode = 2;
} finally {
  if (going && going.exitCode === null) {
    going.removeAllListeners("exit");
    going.kill();
    await new Promise((ok) => {
      going.on("exit", ok);
      setTimeout(ok, 5000);
    });
  }
  rmSync(out, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
