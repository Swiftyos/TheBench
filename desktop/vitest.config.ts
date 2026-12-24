// Runs tests/benchMcp.test.ts, unchanged, against the Mac app's listener. Only the two files that answer requests are swapped, and only for that test; see standin.ts.
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
const root = resolve(import.meta.dirname, "..");
export default defineConfig({ root, plugins: [{ name: "stand-in", enforce: "pre", resolveId: (id, from) => (/\/src\/bench\/mcp\/(http|links)$/.test(id) && /benchMcp\.test\.ts$/.test(from ?? "") ? resolve(import.meta.dirname, "standin.ts") : undefined) }], test: { environment: "node", include: ["tests/benchMcp.test.ts"], testNamePattern: /over HTTP on this machine|linking a web page/ } });
