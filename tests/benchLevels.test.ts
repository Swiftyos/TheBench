// The three levels: which tools each one offers, which level suits which model, and what the MCP server does with one. No model is needed.
import { beforeAll, describe, expect, it } from "vitest";
import { taste } from "../src/bench/mcp/http";
import { HOW, INFO } from "../src/bench/mcp/info";
import { main } from "../src/bench/mcp/main";
import { line, server, type Taste } from "../src/bench/mcp/wire";
import { canDraw } from "../src/bench/studio/drawers";
import { isLevel, levelFor, levelOf, LEVELS, type LevelId } from "../src/bench/studio/levels";
import { memory, toolbox } from "../src/bench/studio/tools";
import type { Tool } from "../src/bench/tools/tool";
import { tools as modeller } from "./machineKit";

// Listing the tools never opens the shop, so there's no need to load the modeller.
let tools: Tool[]; beforeAll(() => { tools = toolbox(async () => ({ store: memory(), site: "", python: "/here/bench.py" }) as never); });
const q = (t: string) => taste(new URLSearchParams(t)), names = (l: LevelId) => levelOf(l).tools ?? tools.map((t) => t.name);

describe("three ways of building", () => {
  it("has a name and one plain sentence for each, and tools that are really there", () => {
    expect(LEVELS.map((l) => l.id)).toEqual(["guided", "tuned", "full"]); for (const l of LEVELS) { expect(l.says).toMatch(/^[A-Z][^.!?]+\.$/); expect(l.says.length).toBeLessThan(110); for (const t of l.tools ?? []) expect(tools.some((x) => x.name === t), t).toBe(true); }
    /* Each has all that the one before it has, and more room. */ for (const [a, b] of [["guided", "tuned"], ["tuned", "full"]] as const) { expect(names(b)).toEqual(expect.arrayContaining([...names(a)])); expect(names(b).length).toBeGreaterThan(names(a).length); expect(levelOf(b).room).toBeGreaterThan(levelOf(a).room); }
    expect(names("guided")).not.toContain("draw_design"); expect(names("tuned")).toContain("improve_design"); expect(names("tuned")).not.toContain("script_design"); expect(names("full")).toContain("script_design"); expect(isLevel("full")).toBe(true); expect(isLevel("fuller")).toBe(false); expect(isLevel(null)).toBe(false);
  });
  it("suggests one by the model's name and where it is", () => {
    const here = "http://127.0.0.1:1234/v1", web = "https://api.example.com/v1", want: [name: string, at: string | undefined, level: LevelId][] = [["qwen3-4b", here, "guided"], ["smollm2-360m-instruct", here, "guided"], ["gemma-3-1b", web, "guided"], ["llama-3.1-8b-instruct", here, "tuned"], ["qwen3.6-35b-a3b", here, "tuned"], ["llama-3.3-70b", here, "full"], ["qwen3-235b-a22b", web, "full"], ["some-model", here, "guided"], ["some-model", undefined, "guided"], ["some-model", web, "full"], ["some-model-mini", web, "tuned"], ["another-flash-lite", web, "tuned"], ["gemini-pro", web, "full"], ["minimax-m3", web, "full"]]; for (const [n, baseUrl, l] of want) expect(levelFor(n, { baseUrl }), `${n} at ${baseUrl}`).toBe(l);
    /* What the server says about it counts for more than its name. */ expect(levelFor("some-model", { baseUrl: here, params: 3.2e9 })).toBe("guided"); expect(levelFor("some-model", { baseUrl: here, params: 120e9 })).toBe("full");
    /* Who can draw hasn't changed. */ expect(["qwen3.6-35b-a3b", "gemma-3-27b", "llama-3-8b", "some-model"].map(canDraw)).toEqual([true, true, false, false]);
  });
});

describe("--level", () => {
  it("sets the same things as the other options, and they win over it", () => {
    expect(q("")).toEqual({}); expect(q("level=guided")).toEqual({ room: 3000, data: "off", only: [...levelOf("guided").tools!] }); expect(q("level=tuned")).toEqual({ room: 8000, only: [...levelOf("tuned").tools!] }); expect(q("level=full")).toEqual({ room: 30000, scripts: true });
    expect(q("level=guided&room=5000&data=words&only=start_design,work_out")).toEqual({ room: 5000, data: "words", only: ["start_design", "work_out"] }); expect(q("pictures=off&level=full&room=0")).toEqual({ room: 0, scripts: true, pictures: false }); for (const t of ["level=", "level=huge", "level=Full"]) expect(() => q(t)).toThrow("level must be one of guided, tuned, full.");
  });
  it("offers only that level's tools, and tells only a very capable model about scripts", async () => {
    const s = server(tools, { ...INFO, says: `${INFO.says} ${HOW}` }), ask = async (t: Taste) => { const c = { line: line(), ...t }, begin = (await s.take({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, c)) as any, l = (await s.take({ jsonrpc: "2.0", id: 2, method: "tools/list" }, c)) as any; return { says: begin.result.instructions as string, tools: l.result.tools.map((x: Tool) => x.name) as string[] }; };
    const none = await ask({}); expect(none.tools).toEqual([...tools.map((t) => t.name), "more"]); expect(none.says).toBe(`${INFO.says} ${HOW}`);
    for (const { id } of LEVELS) { const got = await ask(q(`level=${id}`)); expect(got.tools.sort()).toEqual([...names(id), "more"].sort()); expect(got.says.includes("script_design")).toBe(id === "full"); /* Some clients stop reading there. */ expect(got.says.length).toBeLessThan(2000); }
  });
  it("never sends a model to a tool it isn't offered, and leaves the rest of what it says alone", async () => {
    const kit = await modeller(), store = memory(), real = toolbox(async () => ({ ...kit, store, site: "http://localhost/bench.html" })), told = "It holds. read_design lists its parts, 1.5 mm at a time. The Bench has a catalogue of parts.\n1. Thinner.\n   improve_design {\"id\":\"a\",\"words\":\"Thin. Light.\"}\nNext: check_design runs it. See \"catalogue\" for more. Or draw_design.", odd: Tool = { name: "odd", title: "Odd", description: "Says a lot.", input: { type: "object", properties: {}, additionalProperties: false }, run: () => ({ say: told, pieces: [{ type: "text", text: "improve_design, by itself." }] }) };
    const s = server([...real, odd], { ...INFO, says: `${INFO.says} ${HOW}` }), ask = async (t: Taste, method: string, params: Record<string, unknown> = {}) => ((await s.take({ jsonrpc: "2.0", id: 1, method, params }, { line: line("2025-11-25"), pictures: false, ...t })) as any).result, call = async (t: Taste, name: string, args: Record<string, unknown> = {}) => (await ask(t, "tools/call", { name, arguments: args })).content.map((x: { text: string }) => x.text).join("\n") as string, open = { protocolVersion: "2025-11-25" };
    for (const id of ["guided", "tuned"] as const) {
      const t = q(`level=${id}`), hidden = real.map((x) => x.name).filter((n) => !names(id).includes(n)), named = new RegExp(`\\b(?:${hidden.filter((n) => n.includes("_")).join("|")})\\b${hidden.includes("catalogue") ? '|"catalogue"|see catalogue' : ""}`), begin = (await ask(t, "initialize", open)).instructions as string; expect(begin).not.toMatch(named); expect(begin).toContain("make_files writes everything needed to build it."); expect(JSON.stringify((await ask(t, "tools/list")).tools)).not.toMatch(named);
      const made = await call(t, "start_design", { words: "a small stool for my kitchen", thing: "stool" }); expect(made).toContain("It's finished."); expect(made).not.toMatch(named); if (id === "guided") { expect(await call(t, "check_design", { id: "stool" })).not.toMatch(named); expect(await call(t, "start_design", { words: "a flibbertigibbet", thing: "flibbertigibbet" })).not.toMatch(named); } else expect(made).toContain("improve_design searches for");
    }
    const some: Taste = { only: ["odd", "check_design"], data: "words" }, answer = await ask(some, "tools/call", { name: "odd", arguments: {} }); expect(answer.content.map((x: { text: string }) => x.text)).toEqual(["It holds. The Bench has a catalogue of parts.\n1. Thinner.\nNext: check_design runs it."]); /* With everything on offer, not a letter is changed. */ expect(await call({}, "odd")).toBe(`${told}\nimprove_design, by itself.`);
  }, 60000);
  it("is an option of the program, which says what's wrong with one it doesn't know", async () => {
    const said: string[] = [], had = process.stderr.write, code = process.exitCode; process.stderr.write = ((t: string) => (said.push(t), true)) as typeof had; try { await main(["--level", "huge"], tools); await main(["--level"], tools); } finally { process.stderr.write = had; process.exitCode = code; } expect(said.join("")).toContain("level must be one of guided, tuned, full."); expect(said.join("")).toContain("--level needs a value.");
  });
  it("says how to write a script, where the file is, and runs nothing", async () => {
    const t = tools.find((x) => x.name === "script_design")!, said = await t.run({}, {}); expect(t.reads).toBe(true); expect(said.say).toContain("The file it uses is /here/bench.py."); expect(said.data).toMatchObject({ file: "/here/bench.py" }); expect(said.say.length).toBeLessThan(levelOf("full").room);
  });
});
