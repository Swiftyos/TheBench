# Protoran Bench

Say what you want to make. The Bench designs it in 3D, tests it, and gives you what you need to build it: a guide, a shopping list, drawings, files to print and cut, wiring and code.

It runs on your own machine, with a small local model reading what you type. You can also change, test and make designs with no model at all.

![A drone in the Bench, being changed in plain words](docs/bench.jpg)

It designs drones, planes, robots, arms, furniture, gadgets, computer chips, antennas, radio transmitters and everyday things such as a bag or a bottle.

> The simulations are models. Before anything has to hold a person up, or could hurt one, test the real thing.

## Run it in a browser

You need Node 22.12 or later.

```sh
npm ci
npm run dev
```

Then open the address it prints, with `/bench.html` on the end.

## The Mac app

```sh
npm ci
sh scripts/build-desktop.sh
```

That makes `dist-desktop/Bench.app`. It needs a Mac with Apple silicon, macOS 14 or later, Rust and Xcode's command line tools. The app isn't notarised, so another Mac will warn before opening it. [docs/desktop.md](docs/desktop.md) covers that, and how to give it a model.

## Use it from another AI app

The Bench's tools speak the Model Context Protocol, so Claude, Cursor, LM Studio and others can design with them. The Mac app has them built in. For one file that runs on Node 22:

```sh
sh scripts/build-mcp.sh
```

See [docs/mcp.md](docs/mcp.md).

## Work on it

[AGENTS.md](AGENTS.md) has the rules, for people and for coding agents.

| Command | What it does |
| --- | --- |
| `npm test` | The quick checks: types and the fast tests. For after every change. |
| `npm run test:full` | Every test that needs no model, all the builds, and the Rust. For before a merge or a release. |
| `npm run build` | Checks the types and builds the pages into `dist/`. |
| `sh scripts/build-engine.sh` | Builds the physics engine again, after changing `engine/`. |
| `node scripts/judge/judge.mjs --mine <files>` | Says whether a change made things better or worse. See [docs/judge.md](docs/judge.md). |
| `sh scripts/release.sh` | Builds a release into `dist-desktop/new`. The version number is at the top of `src/bench/version.ts`. |

| Folder | What's in it |
| --- | --- |
| `src/bench/` | The Bench itself |
| `engine/` | The physics, in Rust with no outside crates |
| `desktop/` | The Mac app, in Rust with no outside crates |
| `src/`, `index.html`, `studio.html`, `stickers.html` | The PALWARE site and Pal, an earlier design agent |
| `workbench/` | A small Mac helper for Pal |
| `hardware/` | Pip and the Micro Duck, two robot designs on paper. Neither has been built |
| `legacy/` | The first version of the site, kept for reference |

## Other people's work

`public/runtime/` has ONNX Runtime, Transformers.js and the licence for Liquid AI's models, and `public/assets/` has three fonts. Their licences are beside them.
