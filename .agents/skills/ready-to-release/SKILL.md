---
name: ready-to-release
description: Decide whether a version of the Bench can go out, and build it to try. Use when asked to release, publish or cut a version, or whether it's ready.
---
# Ready to release?

Answer yes or no, with what's in the way. Publishing, pushing and swapping the running app each need the person's go-ahead.

1. **Take stock.** `git status`. Are other sessions still editing? If so, wait or ask. A release made halfway through somebody's edit can't be trusted.
2. **Run the full path** in parts, as `AGENTS.md` shows. Any failure means no, unless the person accepts it by name.
3. **Check that new simulation code is in `engine/`,** and not a heavy solver in TypeScript.
4. **Judge everything:** `node scripts/judge/judge.mjs --full`. The first time can take an hour or two. It keeps its results, so it can be stopped and carried on.
5. **Check what would be public:**
   - no keys, private paths or personal files in the files or the history being pushed
   - no credit to AI: `node scripts/attribution.mjs tree`
   - a licence for the project, and one beside everything borrowed
6. **Try it as a stranger.** Copy only the files git has into an empty folder, then follow the README from `pnpm install --frozen-lockfile`.
7. **Keep the README's picture true.** If the screens have changed, take `docs/bench.jpg` again from the version going out: a design that passes its checks, 1400 by 785.
8. **Write the news.** Add the version at the top of `src/bench/version.ts`, saying what a person would notice.
9. **Build:** `sh scripts/release.sh`. That makes it in `dist-desktop/new` and touches nothing in use. Open that copy: design something, change it, test it, and make its files.
10. **Ask, then swap:** `sh scripts/release.sh --swap` closes the open app and puts the new one in its place. Afterwards save a new baseline: `node scripts/judge/judge.mjs save`.

Safety comes first. A wrong strength, a missing warning or a dangerous thing it agrees to design stops a release, however small it looks.
