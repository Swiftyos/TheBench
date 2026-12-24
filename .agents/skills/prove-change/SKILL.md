---
name: prove-change
description: Show that a code change in the Bench is right and broke nothing else. Use after changing behaviour or fixing a bug, before calling work done, or when a test fails and it isn't clear whose fault it is.
---
# Prove a change

1. **Bug fix: make it fail first.** Write a test that fails for the reason reported, then fix the cause. Something shared by many designs should be fixed where it's shared.
2. **Check numbers against something outside the code:** a sum done by hand, a published example or a data sheet. Put the source in the test. A number copied from the code's own output proves nothing.
3. **Try the edges:** both ends of each slider, every extra on, none on, and words nobody planned for.
4. **Run `pnpm test`**, then the test files closest to the change.
5. **Judge it:** `node scripts/judge/judge.mjs --mine <every file you changed>`. It compares designs, cost, download and tests with and without your change. Pass `--meant` only for differences you can explain, and report each one.
6. **Before a merge, run the full path** in parts, as `AGENTS.md` shows.

## When a test fails

- Run that one test alone. If it passes alone, look for a time limit on a busy computer, or something shared between tests.
- To see if it failed before you, use the judge, which keeps a baseline. Don't stash or check out files: other sessions may be working here.
- If it's somebody else's, leave it and name it in your report.

## Report

Say what was wrong, what changed, which checks ran and their results, and what wasn't checked.
