# Is this change good?

One command measures the code with your change and without it, and says which is better.

```bash
node scripts/judge/judge.mjs --mine src/bench/lab/stack.ts src/bench/machine/blocks/worn
```

It answers `GOOD`, `NOT GOOD YET` or `CAN'T TELL`. The exit code is 0, 1 or 2.

## How to use it

1. **List every file you changed, added or deleted after `--mine`.** Folders work too. Your files are put on top of the saved baseline, so nobody else's half-finished edits count for or against you.
2. **Fix what it lists, or confirm it.** Each problem has an id in brackets. If you meant a change, say so: `--meant 'design:furniture/*'`. Only confirm what you can explain, and tell the person you're working for what you confirmed.
3. **Before publishing, run it with `--full` and without `--mine`.** That judges everything together, with every real test and every design. The first time that can take an hour or two on a busy Mac. Results are kept as it goes, so you can stop it and carry on later.

If you share a file with somebody else, their saved edits in it are judged with yours. To leave them out, keep a baseline of your own from before you start:

```bash
node scripts/judge/judge.mjs save --as my-name
```

Then judge with `--against my-name`.

## What it checks

| Check | Not good when |
|---|---|
| Types | there's a new type error outside the scratch tests |
| Tests | a test newly fails, twice, and passes without your change; or a passing test is skipped or gone |
| Designs | a design comes out different, can't be built, or fails more of its own checks |
| Cost | a design takes over 5% more processor instructions, or over 5% and 10 MB more memory, and still does when both versions are measured side by side, up to five times |
| Download | a page's compressed code grows over 5%, or the app doesn't build |
| File sizes | a file newly goes over 100 KB |
| Engine | an engine test newly fails, or `engine.wasm` wasn't rebuilt. Only runs when `engine/` changed |

Type errors, failing tests and broken builds can't be confirmed away. Everything else can.

A quick run covers 25 fast test files, 16 designs, and the rest of any sort whose file you changed (`ride.ts` adds every ride). It names the slower tests closest to your change. Run those with `--tests benchRide`.

## What it can't tell you

- Whether the change is what was asked for, or looks right on screen.
- Whether new code is tested. A new feature with no test can still be `GOOD`.
- Anything in the scratch tests or the live-model tests. It never runs them.

## The baseline

The shared baseline is a copy of the folder at one moment, kept in `node_modules/.cache/judge`. Whoever publishes a version should save a new one straight after:

```bash
node scripts/judge/judge.mjs save
```

Don't save over it to make a problem go away. It says how many type errors and failing tests it holds when you save it.

## Good to know

- It works in temporary copies and never changes the project's files.
- It runs at low priority. When the Mac is busy, one run goes at a time and the others wait.
- An ordinary run took 2½ minutes on a busy Mac. A change to `engine/` adds several more, because the engine is compiled for its tests.
- Results are kept, so judging the same code again takes seconds.
- `--json` gives the full result for a program to read.
