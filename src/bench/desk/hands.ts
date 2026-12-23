// The tools, in the program that desktop/src/hands.rs starts for them. One line in for each job, and a line out for each thing there is to say about it.
import { native, on } from "./world";
import "./node";
import { work } from "../mcp/crew";
import { tools } from "./tools";
// A job that's deep in a sum can't hear anything, but it can ask. Rust keeps the list of what has been stopped, on another thread.
work(tools, { on: (_, f) => on("call", (line: string) => { const m = JSON.parse(line); f("stop" in m ? m : { ...m, flag: { get up() { return native("stopped", m.n); } } }); }), /** Lists of numbers would come out of JSON as something else, so they go as plain ones. */ postMessage: (b) => native("say", JSON.stringify(b, (_, v) => (ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : v))) });
(globalThis as any).list = () => JSON.stringify(tools.map(({ name, title, description, input, reads, writes }) => ({ name, title, description, input, reads, writes })));
