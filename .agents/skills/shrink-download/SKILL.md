---
name: shrink-download
description: Make the Bench's pages, offline copy and Mac app smaller and quicker to open. Use when bundles grow, a page is slow to load for the first time, or the judge reports a bigger download.
---
# Shrink the download

1. **Measure:** `npm run test:full -- --only build`, then list `node_modules/.cache/check/dist/assets` by size. Compare compressed sizes, since those are what people wait for.
2. **Find out what's in the biggest file.** Build with source maps into a temporary folder and add up the sources in the map.
3. **Load it later.** Anything not needed for the first screen goes behind `import()` or `lazy()`, as `src/bench/Bench.tsx` does for its rooms. One ordinary import anywhere in the first screen's code pulls the whole thing back in.
4. **Look for copies.** The page and its worker are bundled apart, so big tables can be in both.
5. **Check what's saved for offline use.** The service worker in `vite.config.ts` fetches every file in the build on the first visit, `public/runtime/` included.
6. **Prove it:** run the judge, then open the built page, visit each room, and do it again offline.

## Known places to look

Measured on 23 December 2026, before compression. Measure again before relying on them.

- The first script of `bench.html` was 9.9 MB and the worker 10.2 MB. They share a lot.
- `public/runtime/` is about 80 MB, and only a model running inside the browser needs it.

Never drop a licence file, a source for a number, or a safety note to save space.
