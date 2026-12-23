#!/usr/bin/env node
// Packs the library of things people make into the one file the app loads.
//   node scripts/things.mjs            reads src/bench/draw/things/<kind>/<name>.scad and writes src/bench/draw/things.json
//   node scripts/things.mjs --check    writes nothing, and fails when the file is out of date
// To add a thing, put its drawing in a folder. The first line is its name, the next its other names ("// also: a, b"), then what it is in a sentence or two.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = join(dirname(fileURLToPath(import.meta.url)), "../src/bench/draw"), from = join(here, "things"), to = join(here, "things.json");
/** What the lines at the top of a drawing say, and the drawing without them. */
export function read(text) {
  const lines = text.split("\n"), top = []; while (lines.length && (lines[0].startsWith("//") || !lines[0].trim())) { const l = lines.shift().replace(/^\/\/\s?/, "").trim(); if (l) top.push(l); }
  const also = top.find((l) => /^also:/i.test(l)); return { name: top[0] ?? "", also: also ? [...new Set(also.slice(5).split(",").map((w) => w.trim()).filter(Boolean))] : [], works: top.slice(1).filter((l) => l !== also).join(" "), prog: `${lines.join("\n").trim()}\n` };
}
export function library() {
  const out = [], wrong = [], ids = new Map();
  for (const kind of readdirSync(from, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) for (const f of readdirSync(join(from, kind)).filter((n) => n.endsWith(".scad")).sort()) {
    const id = f.slice(0, -5), t = read(readFileSync(join(from, kind, f), "utf8")), say = (w) => wrong.push(`${kind}/${f}: ${w}`);
    if (ids.has(id)) say(`there's one with this name in ${ids.get(id)} too`); ids.set(id, kind); if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) say("the file's name wants small letters, numbers and dashes only"); if (!t.name) say("the first line should be its name"); if (!t.works) say("it doesn't say what it is"); if (!/\bpiece\s*\(/.test(t.prog)) say("there are no pieces in it");
    out.push({ id, name: t.name, also: t.also, works: t.works, kind: kind.replace(/-/g, " "), prog: t.prog });
  }
  return { things: out, wrong };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { things, wrong } = library(), text = `[\n${things.map((t) => JSON.stringify(t)).join(",\n")}\n]\n`; let had = ""; try { had = readFileSync(to, "utf8"); } catch { /* There isn't one yet. */ }
  for (const w of wrong) console.error(w);
  if (process.argv.includes("--check")) { if (had !== text) { console.error("src/bench/draw/things.json is out of date: run node scripts/things.mjs"); process.exit(1); } } else if (had !== text) writeFileSync(to, text);
  console.log(`${things.length} things in ${new Set(things.map((t) => t.kind)).size} kinds, ${Math.round(text.length / 1024)} kB`); if (wrong.length) process.exit(1);
}
