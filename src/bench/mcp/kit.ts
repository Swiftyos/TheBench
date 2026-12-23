// The solid modeller and the physics engine, loaded once, for tools that run outside the page. Both come with the program, so nothing is fetched.
import { loadKernel, type Kernel } from "../geometry";
import { Engine } from "../sim/engine";
import engineWasm from "../sim/engine.wasm?url&inline";
let had: Promise<{ k: Kernel; e: Engine }> | undefined;
export const kit = () => (had ??= Promise.all([loadKernel(), Engine.load(engineWasm)]).then(([k, e]) => ({ k, e })));
