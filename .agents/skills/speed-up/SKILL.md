---
name: speed-up
description: Measure and speed up the Bench's TypeScript - designing, checking, geometry, 3D drawing, opening a project, or slow tests. Use when something is slow, freezes the page or uses too much memory. For the Rust physics use change-engine; for download size use shrink-download.
---
# Speed something up

Measure, change one thing, measure again. Keep nothing that doesn't show up in the numbers.

1. **Name the slow thing** as one action on one design, such as "opening the robot dog". Write down its time now.
2. **Find where the time goes.**
   - Work with no screen: `node --cpu-prof`, on a bundled script or a single test.
   - The page: a performance recording in the browser, of a built page. `npm run dev` is slower and misleads.
   - Drawing: `tests/look/places.html` with `&time=40` times that many frames in each place.
3. **If it's engineering simulation, move it to Rust.** Heavy solvers belong in `engine/`, so use `change-engine` and don't tune them here.
4. **Otherwise fix the biggest cost first.** In this order:
   1. Work done twice, or done for something nobody can see.
   2. A sum repeated in a loop that could be done once before it.
   3. A loop over every pair of parts. Rule out most pairs with their boxes first.
   4. Solid cuts and joins in the geometry kernel. Do fewer, and together.
   5. Long work on the page's own thread. Move it to the worker.
5. **Free what the kernel makes.** `manifold-3d` objects live outside JavaScript's memory and must be deleted by hand.
6. **Prove the answer is the same:** `node scripts/judge/judge.mjs --mine <files>`. It counts processor instructions, which a busy computer doesn't distort as it does seconds.

## Don't

- Trade accuracy for speed quietly. A coarser mesh or fewer tries changes answers, so show by how much and ask.
- Add a cache without saying what empties it. A stale answer about strength is dangerous.
- Quote one timing. Take the best of several, before and after, on the same computer.

Report the action, the design, before, after, and how it was measured.
