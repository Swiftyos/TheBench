// Builds the three things the Mac app carries: its pages, the door's script and the tools' script. scripts/build-desktop.sh runs this once for each, with PART saying which.
// It's apart from the project's own vite.config.ts because that one always writes into dist/, which belongs to the web version.
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
const root = resolve(import.meta.dirname, ".."), part = process.env.PART ?? "page", desk = (f: string) => resolve(root, "src/bench/desk", f);
/** The page's worker does its slowest sum, the wind tunnel, through the app when there is one. The page itself doesn't have to know. */
const swap: Plugin = { name: "native-tunnel", enforce: "pre", transform(code, id) { if (!/\/src\/bench\/studio\/study\.ts$/.test(id)) return; const from = /import \{([^}]*\bTunnel\b[^}]*)\} from "\.\.\/sim\/engine";/.exec(code); if (!from) return; const rest = from[1].split(",").map((x) => x.trim()).filter((x) => x && x !== "Tunnel"); return { code: code.replace(from[0], `${rest.length ? `import { ${rest.join(", ")} } from "../sim/engine";` : ""}import { Tunnel } from "../desk/tunnel";`), map: null }; } };
/** Puts what joins the page to the app in front of it. The web version is built without this. */
const join: Plugin = { name: "desk-start", enforce: "pre", transform: (code, id) => (/\/src\/bench\/main\.tsx$/.test(id) ? { code: `import "./desk/start";${code}`, map: null } : undefined) };
const shared = { root, logLevel: "warn" as const, define: { "import.meta.vitest": "undefined" } }, out = process.env.OUT ?? resolve(import.meta.dirname, "target/web");
export default defineConfig(part === "page"
  ? { ...shared, base: "./", plugins: [react(), swap, join], publicDir: "public", worker: { format: "es", plugins: () => [swap] }, build: { outDir: resolve(out, "page"), emptyOutDir: true, copyPublicDir: false, assetsDir: "build", target: "safari17", reportCompressedSize: false, chunkSizeWarningLimit: 5000, rolldownOptions: { input: { bench: resolve(root, "bench.html"), panel: resolve(import.meta.dirname, "panel.html") } } } }
  : { ...shared, plugins: [swap], publicDir: false, resolve: { alias: [{ find: /^node:(crypto|fs|os|path|http|net|stream|worker_threads|module)$/, replacement: desk("node.ts") }] }, define: { ...shared.define, "import.meta.url": JSON.stringify("bench://script/") },
      build: { outDir: out, emptyOutDir: false, target: "safari17", assetsInlineLimit: () => true, reportCompressedSize: false, lib: { entry: desk(part === "door" ? "gate.ts" : "hands.ts"), formats: ["iife"], name: "bench", fileName: () => `${part}.js` } } });
