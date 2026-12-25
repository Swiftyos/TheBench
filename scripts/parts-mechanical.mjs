#!/usr/bin/env node
// Builds src/bench/parts/mechanical.json from step.parts (github.com/earthtojake/step.parts).
// It adds standard fasteners, gears, pulleys, bearings, spacers, motion parts and small servos and stepper motors.
// Files carrying another source's licence marker are left out, but that is only a rough filter, not proof of licence: each part keeps a link to its page for its upstream licence. Sizes are measured from the STEP files.
// Run: GITHUB_TOKEN=$(gh auth token) node scripts/parts-mechanical.mjs
// Downloads and measurements are kept in node_modules/.cache/parts-catalog/mechanical, so running it again is quick.
// Pass --refresh to fetch the part list and the files anew.
import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const CACHE = path.join(ROOT, "node_modules/.cache/parts-catalog/mechanical");
const OUT = path.join(ROOT, "src/bench/parts/mechanical.json");
const REPO = "earthtojake/step.parts";
const BRANCH = "main";
const UA = { "user-agent": "the-bench-parts-catalogue" };

const CATEGORIES = ["fastener", "power-transmission", "bearing", "spacer", "motion", "mechanical-hardware"];
const ACTUATORS = new Set(["nema-stepper-motor", "generic-servo", "emax", "futaba", "springrc", "high-torque", "haitai", "generic", "mjbots"]);
const CATEGORY_NAMES = {
  fastener: "Fasteners",
  "power-transmission": "Gears and pulleys",
  bearing: "Bearings",
  spacer: "Spacers and standoffs",
  motion: "Linear motion",
  "mechanical-hardware": "Hardware",
  actuator: "Motors and servos",
};
const THIRD_PARTY = /SPDX-License|CC-BY|Creative Commons|KiCad|FreeCAD|SparkFun|licensed under/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (f) => fs.existsSync(f);
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const writeJson = (f, value) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(value));
};

/** Runs up to n jobs at a time, calling fn on each item. */
async function pool(items, n, fn) {
  let at = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (at < items.length) await fn(items[at++]);
    }),
  );
}

async function fetchRetry(url, headers = {}, binary = false, timeoutMs = 60000) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(timeoutMs) });
      if (res.status === 404) return { status: 404, body: null };
      if (!res.ok) throw new Error("HTTP " + res.status);
      return { status: res.status, body: binary ? new Uint8Array(await res.arrayBuffer()) : await res.text() };
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(700 * (attempt + 1));
    }
  }
}

/** Measures a list of STEP files with one OCCT instance. Run in a child by the main script. */
async function measureMany(listFile) {
  const occtimportjs = (await import("occt-import-js")).default;
  const occt = await occtimportjs();
  const rows = fs.readFileSync(listFile, "utf8").trim().split("\n").filter(Boolean);
  for (const row of rows) {
    const [id, file] = row.split("\t");
    let out;
    try {
      const bytes = new Uint8Array(await fsp.readFile(file));
      const r = occt.ReadStepFile(bytes, null);
      if (!r?.success || !r.meshes?.length) throw new Error("no shape");
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const m of r.meshes) {
        const a = m.attributes?.position?.array;
        if (!a?.length) continue;
        for (let i = 0; i + 2 < a.length; i += 3)
          for (let k = 0; k < 3; k++) {
            const v = a[i + k];
            if (v < lo[k]) lo[k] = v;
            if (v > hi[k]) hi[k] = v;
          }
      }
      const ext = hi.map((v, k) => Math.round((v - lo[k]) * 10) / 10);
      if (!ext.every((v) => Number.isFinite(v) && v > 0)) throw new Error("no size");
      // STEP files run x left to right, y front to back, z up.
      out = { size: [ext[1], ext[0], ext[2]] };
    } catch (e) {
      out = { error: e instanceof Error ? e.message : String(e) };
    }
    process.stdout.write(JSON.stringify([id, out]) + "\n");
  }
}

function colourFor(category, family, name) {
  const t = (family + " " + name).toLowerCase();
  if (/servo|motor|actuator/.test(t)) return "#2f5fa8";
  if (/brass|bronze/.test(t)) return "#b08a3e";
  if (category === "bearing") return "#a6adb5";
  if (category === "power-transmission") return "#a38b63";
  if (category === "fastener") return "#9aa3ad";
  return "#7d868f";
}

const titleCase = (s) =>
  s
    .split(/[-_ ]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
const aboutOf = (p) => {
  const s = String(p.description || "")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > 180 ? s.slice(0, 177).replace(/\s+\S*$/, "") + "..." : s;
};

async function main() {
  if (process.argv[2] === "--measure-batch") {
    await measureMany(process.argv[3]);
    return;
  }
  const refresh = process.argv.includes("--refresh");
  const t0 = Date.now();
  for (const d of ["steps", "sizes"]) fs.mkdirSync(path.join(CACHE, d), { recursive: true });

  const shaFile = path.join(CACHE, "commit.json");
  let sha;
  if (!refresh && exists(shaFile)) sha = readJson(shaFile).sha;
  else {
    const headers = { accept: "application/vnd.github+json" };
    if (process.env.GITHUB_TOKEN) headers.authorization = "Bearer " + process.env.GITHUB_TOKEN;
    const r = await fetchRetry("https://api.github.com/repos/" + REPO + "/commits/" + BRANCH, headers);
    sha = JSON.parse(r.body).sha;
    writeJson(shaFile, { sha });
  }
  console.log(REPO + " at " + sha.slice(0, 7));

  const listFile = path.join(CACHE, "parts.json");
  let all;
  if (!refresh && exists(listFile)) all = readJson(listFile);
  else {
    const r = await fetchRetry("https://raw.githubusercontent.com/" + REPO + "/" + sha + "/catalog/parts.json", {}, false, 120000);
    all = JSON.parse(r.body);
    await fsp.writeFile(listFile, r.body);
  }
  const picked = all.filter((p) => CATEGORIES.includes(p.category) || (p.category === "actuator" && ACTUATORS.has(p.family)));
  console.log(picked.length + " mechanical parts in the source list");

  // Download each STEP file, then drop anything that carries another source's licence marker.
  let downloaded = 0,
    bad = 0,
    skipped = 0;
  const good = [];
  await pool(picked, 24, async (p) => {
    const f = path.join(CACHE, "steps", p.id + ".step");
    if (!exists(f) || refresh) {
      const url = "https://media.githubusercontent.com/media/" + REPO + "/" + sha + "/catalog/step/" + encodeURIComponent(p.id) + ".step";
      const r = await fetchRetry(url, {}, true, 120000).catch(() => ({ status: 0, body: null }));
      if (r.status !== 200 || !r.body) {
        skipped++;
        return;
      }
      await fsp.writeFile(f, r.body);
      downloaded++;
      if (downloaded % 200 === 0) console.log("  downloaded: " + downloaded + "/" + picked.length);
    }
    const head = fs.readFileSync(f).subarray(0, 6000).toString("latin1");
    if (THIRD_PARTY.test(head)) {
      bad++;
      return;
    }
    good.push({ p, file: f });
  });
  console.log("STEP files ready: " + good.length + " (" + downloaded + " downloaded, " + bad + " third-party skipped, " + skipped + " missing)");

  // Sizes, measured in a few child processes at once. A file that won't read keeps its place with no size.
  const todo = good.filter((g) => refresh || !exists(path.join(CACHE, "sizes", g.p.id + ".json")));
  if (todo.length) {
    const n = Math.max(1, Math.min(6, os.cpus().length - 1));
    const chunks = Array.from({ length: n }, () => []);
    todo.forEach((g, i) => chunks[i % n].push(g));
    let done = 0;
    await Promise.all(
      chunks.map(async (chunk, i) => {
        if (!chunk.length) return;
        const lf = path.join(CACHE, "measure-" + i + ".txt");
        fs.writeFileSync(lf, chunk.map((g) => g.p.id + "\t" + g.file).join("\n"));
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--measure-batch", lf], { stdio: ["ignore", "pipe", "inherit"] });
        let buf = "";
        child.stdout.on("data", (d) => {
          buf += d;
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            try {
              const [id, m] = JSON.parse(line);
              writeJson(path.join(CACHE, "sizes", id + ".json"), m);
              done++;
              if (done % 500 === 0) console.log("  measured: " + done + "/" + todo.length);
            } catch {}
          }
        });
        await new Promise((resolve) => child.on("close", resolve));
      }),
    );
  }
  console.log("sizes measured: " + good.filter((g) => exists(path.join(CACHE, "sizes", g.p.id + ".json"))).length + " of " + good.length);

  const parts = [];
  for (const { p } of good) {
    const mf = path.join(CACHE, "sizes", p.id + ".json");
    const m = exists(mf) ? readJson(mf) : {};
    const kinds = [CATEGORY_NAMES[p.category] ?? titleCase(p.category), titleCase(p.family ?? ""), ...(p.tags ?? []), ...(p.standard ? [p.standard.designation] : [])].filter(Boolean);
    parts.push({
      id: p.id,
      name: p.name,
      maker: p.standard?.body ?? "Standard",
      sku: p.standard?.designation ?? "",
      kinds: [...new Set(kinds)].slice(0, 10),
      about: aboutOf(p),
      path: "catalog/step/" + p.id + ".step",
      colour: colourFor(p.category, p.family ?? "", p.name),
      ...(m.size ? { size: m.size } : {}),
    });
  }
  parts.sort((a, b) => a.id.localeCompare(b.id));
  writeJson(OUT, {
    from: "step.parts: github.com/earthtojake/step.parts (project files filtered for third-party markers; each part keeps its upstream licence on its page), sizes measured from the STEP files",
    repo: REPO,
    commit: sha,
    parts,
  });
  const noSize = parts.filter((p) => !p.size).length;
  console.log("wrote " + parts.length + " parts to " + path.relative(ROOT, OUT) + " (" + noSize + " without a size) in " + Math.round((Date.now() - t0) / 1000) + " s");
}

await main();
