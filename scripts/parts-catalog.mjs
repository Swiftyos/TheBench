#!/usr/bin/env node
// Builds src/bench/parts/catalog.json from Adafruit's CAD Parts repository (MIT licence) and their shop pages.
// Every product with a STEP file gets its name, price, weight, shop address and size measured from the STEP file.
// Run: GITHUB_TOKEN=$(gh auth token) node scripts/parts-catalog.mjs
// Downloads and measurements are kept in node_modules/.cache/parts-catalog, so running it again is quick.
// Pass --refresh to fetch the repository list and the shop pages anew.
import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const CACHE = path.join(ROOT, "node_modules/.cache/parts-catalog");
const OUT = path.join(ROOT, "src/bench/parts/catalog.json");
const REPO = "adafruit/Adafruit_CAD_Parts";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${REPO}/`;
const SHOP = "https://www.adafruit.com/product/";
const UA = { "user-agent": "the-bench-parts-catalogue" };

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
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (at < items.length) {
      const k = at++;
      await fn(items[k], k);
    }
  });
  await Promise.all(workers);
}

/** One part's size from its STEP file: deep, wide, tall in mm, as the Bench lays parts out. Run in a child by the main script. */
async function measureFile(file) {
  try {
    const occtimportjs = (await import("occt-import-js")).default;
    const occt = await occtimportjs();
    const bytes = new Uint8Array(await fsp.readFile(file));
    const r = occt.ReadStepFile(bytes, null);
    if (!r?.success || !r.meshes?.length) throw new Error("no shape");
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    let any = false;
    for (const m of r.meshes) {
      const a = m.attributes?.position?.array;
      if (!a?.length) continue;
      any = true;
      for (let i = 0; i + 2 < a.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = a[i + k];
          if (v < lo[k]) lo[k] = v;
          if (v > hi[k]) hi[k] = v;
        }
      }
    }
    if (!any) throw new Error("no points");
    const ext = hi.map((v, k) => Math.round((v - lo[k]) * 10) / 10);
    if (!ext.every((v) => Number.isFinite(v) && v > 0)) throw new Error("no size");
    // STEP files run x left to right, y front to back, z up.
    process.stdout.write(JSON.stringify({ size: [ext[1], ext[0], ext[2]] }));
  } catch (e) {
    process.stdout.write(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
  }
}

/** Gets one part's size from its STEP file, in a child process so several files are read at once. */
function measure(file, timeoutMs = 240000) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--measure", file], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (d) => {
      out += d;
    });
    child.stderr.on("data", (d) => {
      err += d;
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out));
      } catch {
        resolve({ error: (err || out || `exit ${code}`).trim().slice(-200) });
      }
    });
  });
}

async function fetchRetry(url, headers = {}, binary = false, timeoutMs = 30000) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(timeoutMs) });
      if (res.status === 404) return { status: 404, body: null };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { status: res.status, body: binary ? new Uint8Array(await res.arrayBuffer()) : await res.text() };
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(600 * (attempt + 1));
    }
  }
}

/** The repository's commit and every STEP file in it, kept in the cache. */
async function getTree(refresh) {
  const file = path.join(CACHE, "tree.json");
  if (!refresh && exists(file)) return readJson(file);
  const headers = { accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const commit = await fetchRetry(`https://api.github.com/repos/${REPO}/commits/${BRANCH}`, headers).catch((e) => {
    throw new Error(`Couldn't read the ${REPO} repository list (${e.message}). Set GITHUB_TOKEN, such as GITHUB_TOKEN=$(gh auth token).`);
  });
  const sha = JSON.parse(commit.body).sha;
  const tree = JSON.parse((await fetchRetry(`https://api.github.com/repos/${REPO}/git/trees/${sha}?recursive=1`, headers)).body);
  const files = tree.tree.filter((e) => e.type === "blob" && /\.(step|stp)$/i.test(e.path)).map((e) => ({ path: e.path, size: e.size, sha: e.sha }));
  const data = { sha, files };
  writeJson(file, data);
  return data;
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(Number.parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const strip = (s) =>
  decode(String(s).replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** The shop page's product name, price, weight, kinds and first sentence. */
function parsePage(html) {
  const title = decode((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] ?? "");
  const name = title
    .replace(/\s*:\s*Adafruit Industries.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const pm = html.match(/itemprop="price" content="([\d.]+)"/i);
  const price = pm ? Math.round(Number.parseFloat(pm[1]) * 100) / 100 : undefined;
  const wm = html.match(/Weight:\s*(?:<\/?[a-z][^>]*>\s*)*([\d.]+)\s*(grams?|g|kg|ounces?|oz)\b/i);
  let kg;
  if (wm) {
    const n = Number.parseFloat(wm[1]);
    const unit = wm[2].toLowerCase();
    kg = unit.startsWith("k") ? n : unit.startsWith("o") ? n * 0.0283495 : n / 1000;
    kg = Math.round(kg * 1e6) / 1e6;
  }
  const nav = (html.match(/<nav[^>]*class="[^"]*breadcrumbs[^"]*"[^>]*>([\s\S]*?)<\/nav>/i) || [])[1] ?? "";
  const kinds = [...nav.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => strip(m[1])).filter(Boolean);
  let about = "";
  const at = html.search(/id="tab-description-content"/i);
  if (at >= 0) {
    const body = html.slice(html.indexOf(">", at) + 1, html.indexOf(">", at) + 1 + 4000);
    const end = body.search(/<\/p>/i);
    const text = strip(end >= 0 ? body.slice(0, end) : body.slice(0, 900));
    const sentence = text.match(/^(.{12,180}?[.!?])(?:\s|$)/);
    about = sentence ? sentence[1] : `${text.slice(0, 170).replace(/\s+\S*$/, "")}${text.length > 170 ? "..." : ""}`;
  }
  return { name, price, kg, kinds, about };
}

const STOP = new Set("the a an and or of for with to in on at by from is are your this that it as adafruit".split(" "));
const tokens = (s) =>
  decode(s)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => w.replace(/([^s])s$/, "$1"));
/** Tokens with numbers in them, like bme280 or rp2040, say which file is the product's own. */
const tokenWeight = (w) => (/\d/.test(w) ? 3 : 1);

/** Picks one STEP file for a product: the one whose name best matches the product's name, then the biggest. */
function pickFile(files, name) {
  const want = new Set(tokens(name));
  const score = (f) => {
    const got = new Set(tokens(f.path.split("/").slice(1).join(" ")));
    let s = 0;
    for (const w of want) if (got.has(w)) s += tokenWeight(w);
    return s;
  };
  return [...files].sort((a, b) => score(b) - score(a) || b.size - a.size || a.path.localeCompare(b.path))[0];
}

function colourFor(name) {
  const t = name.toLowerCase();
  if (/oled|lcd|\bdisplay\b|\bscreen\b/.test(t)) return "#1b2a5e";
  if (/servo/.test(t)) return "#2f5fa8";
  if (/motor|stepper|solenoid/.test(t)) return "#3b3f45";
  if (/arcade|button/.test(t)) return "#d24a3a";
  if (/switch/.test(t)) return "#2b2b2b";
  if (/battery|charger|lipo|power|supply/.test(t)) return "#2f6f4e";
  if (/cable|wire|connector|header|socket|plug|adapter|terminal/.test(t)) return "#2b2b2b";
  if (/sensor|breakout|board|feather|wing|bonnet|shield|stemma|metro|trinket|pico|hat|module|driver/.test(t)) return "#7a3ea8";
  return "#4c5560";
}

async function main() {
  if (process.argv[2] === "--measure") {
    await measureFile(process.argv[3]);
    return;
  }
  const refresh = process.argv.includes("--refresh");
  const t0 = Date.now();
  for (const d of ["pages", "steps", "sizes"]) fs.mkdirSync(path.join(CACHE, d), { recursive: true });

  const tree = await getTree(refresh);
  console.log(`${REPO} at ${tree.sha.slice(0, 7)}: ${tree.files.length} STEP files`);

  // One group of STEP files for each product: the folder name starts with the shop's product number.
  const bySku = new Map();
  for (const f of tree.files) {
    const dir = f.path.split("/")[0];
    const sku = (dir.match(/^(\d+)\b/) || [])[1];
    if (!sku) continue;
    if (!bySku.has(sku)) bySku.set(sku, []);
    bySku.get(sku).push(f);
  }
  const skus = [...bySku.keys()].sort((a, b) => Number(a) - Number(b));
  console.log(`${skus.length} products with STEP files`);

  // The shop page for each product: name, price, weight and what kind of thing it is.
  const pages = new Map();
  let gotPages = 0;
  let skippedShop = 0;
  await pool(skus, 8, async (sku) => {
    const f = path.join(CACHE, "pages", `${sku}.html`);
    let html = null;
    if (!refresh && exists(f)) html = await fsp.readFile(f, "utf8");
    else {
      const r = await fetchRetry(SHOP + sku).catch(() => ({ status: 0, body: null }));
      if (r.status === 200 && r.body) {
        html = r.body;
        await fsp.writeFile(f, html);
      }
    }
    gotPages++;
    if (gotPages % 100 === 0) console.log(`  shop pages: ${gotPages}/${skus.length}`);
    if (!html) {
      skippedShop++;
      return;
    }
    const p = parsePage(html);
    if (!p.name || !p.price || !(p.price > 0)) {
      skippedShop++;
      return;
    }
    pages.set(sku, p);
  });
  console.log(`shop pages: ${pages.size} on sale, ${skippedShop} skipped`);

  // One file for each product, saved in the cache so reruns don't download again.
  const chosen = [];
  for (const [sku, p] of pages) {
    const f = pickFile(bySku.get(sku), p.name);
    chosen.push({ sku, page: p, file: f });
  }
  let downloaded = 0;
  const ready = [];
  await pool(chosen, 6, async (c) => {
    const f = path.join(CACHE, "steps", `${c.file.sha}.step`);
    if (!exists(f) || refresh) {
      const url = `${RAW}${tree.sha}/${c.file.path.split("/").map(encodeURIComponent).join("/")}`;
      const r = await fetchRetry(url, {}, true, 120000).catch(() => ({ status: 0, body: null }));
      if (r.status !== 200 || !r.body) return;
      await fsp.writeFile(f, r.body);
      downloaded++;
    }
    ready.push({ ...c, stepFile: f });
  });
  console.log(`STEP files ready: ${ready.length} (${downloaded} downloaded now)`);

  // Sizes, measured from each STEP file. A file that won't read keeps its place with no size.
  const workers = Math.max(2, Math.min(8, os.cpus().length - 1));
  let done = 0;
  let failed = 0;
  await pool(ready, workers, async (c) => {
    const f = path.join(CACHE, "sizes", `${c.file.sha}.json`);
    let m;
    if (exists(f) && !refresh) m = readJson(f);
    else {
      m = await measure(c.stepFile);
      writeJson(f, m);
    }
    done++;
    if (done % 25 === 0) console.log(`  measured: ${done}/${ready.length}`);
    if (m.error) {
      failed++;
      return;
    }
    c.size = m.size;
  });
  console.log(`sizes measured: ${ready.length - failed}, not read: ${failed}`);

  const parts = ready
    .sort((a, b) => Number(a.sku) - Number(b.sku))
    .map((c) => ({
      sku: c.sku,
      name: c.page.name,
      price: c.page.price,
      ...(c.page.kg !== undefined ? { kg: c.page.kg } : {}),
      ...(c.size ? { size: c.size } : {}),
      colour: colourFor(c.page.name),
      kinds: c.page.kinds,
      about: c.page.about,
      path: c.file.path,
    }));
  const out = {
    from: "Adafruit: CAD files from github.com/adafruit/Adafruit_CAD_Parts (MIT licence), names, prices and weights from adafruit.com shop pages",
    repo: REPO,
    commit: tree.sha,
    parts,
  };
  writeJson(OUT, out);
  const noSize = parts.filter((p) => !p.size).length;
  console.log(`wrote ${parts.length} parts to ${path.relative(ROOT, OUT)} (${noSize} without a size) in ${Math.round((Date.now() - t0) / 1000)} s`);
}

await main();
