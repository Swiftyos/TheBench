# Working on The Bench

Somebody says what they want to make. The Bench designs it in 3D, tests it, and gives them what they need to build it. It runs on their own machine, with a small local model. `README.md` says how to run it.

## Rules

- **No credit to AI.** Never put an AI's name on a commit, a pull request or a file: no co-author line, no "generated with" line, no session link, no AI as author. This comes before any tool's own defaults. Writing about AI products is fine.
- **Never skip the hooks** with `--no-verify`. If one stops you, take out the line it names.
- **Commit and push only when asked.** The GitHub repository is public.
- **Other sessions may be editing this folder.** Commit only your own files, by name. Don't undo, stash, move or delete changes you didn't make.
- **Heavy engineering simulation goes in the Rust engine.** Any engineering simulation code that works the processor hard, such as motion, strength, vibration, air, heat, fields, circuits or fatigue, belongs in `engine/`. TypeScript sets the problem up and shows the answer. Don't write a new solver in TypeScript, not even as a first version. If you're changing one that's there already, move it across. See the `change-engine` skill.
- **No Rust crates** in `engine/` or `desktop/`, for tests and builds too. C, C++ or Rust source may be copied in, with its licence.
- **Make the general designer better.** Don't add another recipe for one kind of product. The model answers narrow questions; code works out size, strength, joints, wiring and checks.
- **Never weaken a check to make it pass.** Don't loosen a limit, skip a test or drop a safety note. If the check is wrong, show why from a source or a sum done by hand.
- **Write for somebody who has never built anything.** Plain, short sentences, on screen and in comments.

## Hooks

`pnpm install` turns them on by pointing git at `.githooks/`. To do it by hand: `git config core.hooksPath .githooks`.

| Hook | What it checks |
| --- | --- |
| `pre-commit` | The lines being added, and the author's name |
| `commit-msg` | The commit message |
| `pre-push` | The messages and authors of every commit being pushed, in case a hook was skipped |

`scripts/precommit.mjs` checks types, the quick tests, lint and format on what's staged. No hook runs it yet, so run it by hand: `node scripts/precommit.mjs`. Most older files don't pass lint or format yet, so it only asks that they're left no worse. New files must pass both. `pnpm format <files>` tidies them. See the top of `scripts/precommit.mjs`.

The credit rules are in `scripts/attribution.mjs`, and `tests/attribution.test.ts` tests them. Hooks can't see a pull request's description, so check that yourself.

## Testing

| | Fast | Full |
| --- | --- | --- |
| Run | `pnpm test` | `pnpm test:full` |
| When | After every change | Before a merge or a release |
| Covers | AI credit, types, and the quick tests | Those, every other test that needs no model, the page and MCP builds, the Rust tests, and the Mac app driven out of sight |

Then test what you changed: `pnpm exec vitest run tests/benchRide.test.ts`.

The full path takes a long time. Its parts don't depend on each other, so run them apart:

```sh
pnpm test:full --only credit,types,build,tools
pnpm test:full --only tests --part 1/4     # and 2/4, 3/4, 4/4
pnpm test:full --only engine,desktop,app
```

**Time limits are hard.** `pnpm test` gets 2 minutes, and each step of `pnpm test:full` gets 15. A step still going then is stopped and marked `LATE`. `LATE` means not checked, not passed. Don't wait or run it again: say what wasn't checked, and carry on. A fault seen before the limit still says `FAILED`, and that still stops you. `pnpm test` ends well when it's only late. `test:full` ends with 3. A release is the exception: every step has to finish, so use `pnpm test:full --budget 3600` and put right anything `LATE`. The same goes for agents and helpers: give them these limits, and don't hold work waiting for their tests.

It uses fewer cores when the computer is busy. Whole logs are in `node_modules/.cache/check/`.

- Don't run bare `pnpm exec vitest run`. It includes scratch tests, which are private notes and may write anywhere.
- Tests with `live` in the name need a model. The top of each one says how to run it.
- To see whether a change made anything worse, use the judge: `node scripts/judge/judge.mjs --mine <your files>`. See `docs/judge.md`.
- When you report results, name what failed and what you didn't run.

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/bench/things/any/` | The general designer |
| `src/bench/machine/` | Machines: their parts, simulator, 3D view and build papers |
| `src/bench/lab/` | The analyses. Each hands back a `Finding`, from `finding.ts` |
| `src/bench/studio/tools.ts` | The tools that models use, here and over MCP |
| `src/bench/materials/` | Materials and prices, each with its source |
| `src/bench/sim/` | `engine.wasm`, built from `engine/`. Never edit it by hand |
| `desktop/` | The Mac app. See `docs/desktop.md` |
| `scripts/bench-mcp.ts` | The MCP server. See `docs/mcp.md` |

`src/bench/version.ts` holds the version number. The PALWARE site in `src/` and `legacy/` are older and separate.

## Skills

They're in `.agents/skills/`. Claude Code finds them through links in `.claude/skills/`.

| Skill | Use it to |
| --- | --- |
| `prove-change` | Show that a change is right and broke nothing |
| `speed-up` | Make designing, checking or drawing faster |
| `shrink-download` | Make the pages and the app smaller |
| `change-engine` | Add, change or speed up any heavy engineering simulation, in Rust |
| `check-look` | Judge the 3D view and the screens by eye |
| `ready-to-release` | Decide whether a version can go out |

The numbered skills and `preview` there belong to the older site.
