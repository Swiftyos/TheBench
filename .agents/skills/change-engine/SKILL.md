---
name: change-engine
description: Change, extend or speed up the Bench's Rust physics engine in engine/ - motion, strength, vibration, air, heat, fields and waves. Use for any edit under engine/, a new analysis that needs heavy sums, or when engine.wasm must be rebuilt.
---
# Change the engine

One Rust library, run two ways: as WebAssembly in the page and MCP server, and natively in the Mac app. It has no outside crates, and must stay that way.

1. **Start from a known answer.** Add a test in `engine/tests/` against a published result or an exact formula, with its source, before changing the code. Give the error allowed and why.
2. **Change it.** What the page can call is in `engine/src/abi.rs`, and its other side is `src/bench/sim/engine.ts`. Change both together.
3. **Test:** `cargo test --release --manifest-path engine/Cargo.toml`. Add `--test solid` for one file.
4. **Rebuild:** `sh scripts/build-engine.sh`. With `check` it runs the known-answer tests and refreshes the proof table shown in the app. A new test file has to be added to the list in that script. Commit `engine.wasm` with the source it came from.
5. **Test the Mac app's copy:** `cargo test --release --manifest-path desktop/Cargo.toml`. The wind tunnel must match to the last bit.
6. **Judge it:** `node scripts/judge/judge.mjs --mine engine src/bench/sim`.

## Making it faster

- Profile a release build, natively. Then measure the WebAssembly too, because a gain in one can be a loss in the other.
- Try a better method first, then memory order and fewer allocations, then SIMD. The WebAssembly build has 128-bit SIMD on.
- Reordering sums changes the last digits. Show that the known answers still hold, and that running it twice gives the same result.
- Halve the mesh or time step and show the answer settles. A fast answer that hasn't settled is wrong.
