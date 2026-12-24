# The Bench

An engineering toolkit for local AI, so it can design and build anything.

> **Heavy work in progress.** Things change daily, some are half built, and some answers will be wrong. The simulations are models. Before anything has to hold a person up, or could hurt one, test the real thing.

![A cargo drone in The Bench, designed from one sentence](docs/bench.jpg)

## The idea

The idea is that with a capable enough harness, even a small language model can design what you want.

The work is shared out. A small model on your own computer is good at reading what you say and answering narrow questions, so that's its job. The code around it is the engineer: it works out sizes, strength, joints, wiring and checks.

Three things make that work:

- **Simulation.** A design is tested before you're told it works: motion, strength, vibration, air, heat, fields, radio and circuits. The heavy sums are in a physics engine written in Rust.
- **Computational design and optimisation.** The Bench works a shape out from the job it has to do and the loads on it. It tries many versions, and takes out material that isn't earning its place.
- **Design for manufacture, with your equipment.** You get a guide, a shopping list, drawings, files to print and cut, wiring and code. The aim is that every part is made a way your own tools can manage. You can already tick the tools you have, but the designer that works each part out to suit them is still being built and is switched off for now.

The goal is anything. Today it has a go at drones, planes, robots, arms, furniture, gadgets, computer chips, antennas, radio transmitters and everyday things such as a bag or a bottle. Some are far better than others.

You can also change, test and make designs with no model at all.

## How much you steer

Under a design there's a dial: **Who decides**.

- **The Bench.** Say what you want. It makes the choices, and puts right what a change breaks.
- **Both of us.** You get the main settings, and it suggests and checks.
- **Me.** You get every setting, and the outline of any flat piece that was drawn, to pull about by hand. It checks, and changes nothing by itself.

Press a part to change only that part, in words or with its own settings. **Analyse** colours the whole design by stress, air, heat or radio waves. Those pictures are a quick look: the careful checks, listed beside them, decide whether something holds.

## Run it in a browser

You need Node 22.19 or later, and [pnpm](https://pnpm.io/installation).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Then open the address it prints, with `/bench.html` on the end.

## The Mac app

```sh
pnpm install --frozen-lockfile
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
| `pnpm test` | The quick checks: types and the fast tests. For after every change. |
| `pnpm test:full` | Every test that needs no model, all the builds, and the Rust. For before a merge or a release. |
| `pnpm build` | Checks the types and builds the pages into `dist/`. |
| `sh scripts/build-engine.sh` | Builds the physics engine again, after changing `engine/`. |
| `node scripts/judge/judge.mjs --mine <files>` | Says whether a change made things better or worse. See [docs/judge.md](docs/judge.md). |
| `sh scripts/release.sh` | Builds a release into `dist-desktop/new`. The version number is at the top of `src/bench/version.ts`. |

| Folder | What's in it |
| --- | --- |
| `src/bench/` | The Bench itself |
| `engine/` | The physics, in Rust with no outside crates |
| `desktop/` | The Mac app, in Rust with no outside crates |

## Licence

[MIT, except that Anthropic may not use the code](LICENSE). That makes it source available rather than open source in the strict sense.

## Other people's work

This keeps its own licence. `public/runtime/` has ONNX Runtime, Transformers.js and the licence for Liquid AI's models, and `public/assets/` has the fonts. Their licences are beside them. The lettering on drawings is [osifont](https://github.com/hikikomori82/osifont) (LGPL 3 with the font exception, [licence](src/bench/isofont.LICENSE.txt)), and the 3D lettering is made from Barlow (Open Font Licence). The people in the test scene were made with [MakeHuman](https://static.makehumancommunity.org/about/license.html), whose bodies and clothes are free for anybody to use (CC0). `scripts/make-people.py` says how they were put together.
