#!/bin/sh
# Makes dist-mcp/bench-mcp.mjs: one file with the tools, the solid modeller and the physics engine in it. It needs Node 22 and nothing else.
# Give it a folder to put the file somewhere else.
set -e
cd "$(dirname "$0")/.."
OUT="${1:-dist-mcp}" node --input-type=module - <<'JS'
import { chmodSync, readFileSync, statSync } from "node:fs";
import { build } from "vite";
const out = process.env.OUT, from = performance.now(), wasm = readFileSync("node_modules/manifold-3d/manifold.wasm");
// The solid modeller looks for its .wasm file next to itself. Here there's nothing next to it, so it's handed the bytes.
const swap = (code, was, now) => { if (!code.includes(was)) throw new Error(`manifold.js has changed, so "${was}" isn't in it any more. Look at scripts/build-mcp.sh.`); return code.replaceAll(was, now); };
const inside = { name: "wasm-inside", enforce: "pre", transform(code, id) { if (!/manifold-3d\/manifold\.js$/.test(id)) return; return { code: swap(code, "fs.readFileSync(", "readWasm(") + `\nfunction readWasm() { return Buffer.from("${wasm.toString("base64")}", "base64"); }\n`, map: null }; } };
await build({ configFile: false, logLevel: "warn", publicDir: false, plugins: [inside], ssr: { noExternal: true }, define: { "import.meta.vitest": "undefined" },
  build: { ssr: "scripts/bench-mcp.ts", target: "node22", outDir: out, emptyOutDir: false, copyPublicDir: false, minify: true, assetsInlineLimit: () => true, reportCompressedSize: false,
    rolldownOptions: { output: { format: "es", entryFileNames: "bench-mcp.mjs", codeSplitting: false, banner: "#!/usr/bin/env node" } } } });
const file = `${out}/bench-mcp.mjs`; chmodSync(file, 0o755); console.log(`${file}: ${(statSync(file).size / 1e6).toFixed(2)} MB in ${((performance.now() - from) / 1000).toFixed(1)} s`);
JS
# The file that Python scripts use goes beside it, so that script_design can say where it is.
cp python/bench.py "${1:-dist-mcp}/bench.py"
