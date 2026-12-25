---
name: change-engine
description: Change, extend or speed up the Bench's Rust physics engine in engine/ - motion, strength, vibration, air, heat, fields and waves. Use for any edit under engine/, any new or existing engineering simulation that works the processor hard, moving a TypeScript solver to Rust, or when engine.wasm must be rebuilt.
---
# Change the engine

One Rust library, run two ways: as WebAssembly in the page and MCP server, and natively in the Mac app. It has no outside crates, and must stay that way.

## What belongs here

All engineering simulation code that works the processor hard. That means solvers, time-stepping, meshes, big matrices, and sweeps that run a simulation many times.

TypeScript keeps the rest: turning a design into the engine's inputs, one-line textbook sums, and turning the answer into a `Finding` and a picture. Send the whole problem over in one call. Crossing back and forth inside a loop loses the gain.

To move a TypeScript solver here, keep the old one until the new one matches it and a known answer. Then delete the old one, so there's only one.

## Steps

1. **Start from a known answer.** Add a test in `engine/tests/` against a published result or an exact formula, with its source, before changing the code. Give the error allowed and why.
2. **Change it.** What the page can call is in `engine/src/abi.rs`, and its other side is `src/bench/sim/engine.ts`. Change both together.
3. **Test:** `cargo test --release --manifest-path engine/Cargo.toml`. Add `--test solid` for one file.
4. **Rebuild:** `sh scripts/build-engine.sh`. With `check` it runs the known-answer tests and refreshes the proof table shown in the app. Commit `engine.wasm` with the source it came from.
5. **Test the Mac app's copy:** `cargo test --release --manifest-path desktop/Cargo.toml`. The wind tunnel must match to the last bit.
6. **If you changed the wind tunnel** (`fluid.rs`), make the same change in `chip.rs`, which holds its sums for graphics chips. Then run `node scripts/chip/check.mjs`, and again with `--in mac`. It holds the chip to Rust and to the published answers.
7. **Judge it:** `node scripts/judge/judge.mjs --mine engine src/bench/sim`.

## Making it faster

- Profile a release build, natively. Then measure the WebAssembly too, because a gain in one can be a loss in the other.
- Try a better method first, then memory order and fewer allocations, then SIMD. The WebAssembly build has 128-bit SIMD on.
- Reordering sums changes the last digits. Show that the known answers still hold, and that running it twice gives the same result.
- Halve the mesh or time step and show the answer settles. A fast answer that hasn't settled is wrong.
