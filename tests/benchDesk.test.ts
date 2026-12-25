// The Mac app. The first half needs nothing but Node. The second half drives the app itself, with its windows kept off the screen and a home of its own, and is skipped unless the copy for tests has been made: PROBE=1 scripts/build-desktop.sh desktop/target/probe
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OPEN } from "../src/bench/core/ways";
import { bundle, clients, offers, unsettled } from "../src/bench/desk/clients";
import { desk, fresh, inside, read as opened, saveKit, showKit, type Desk, type Filed } from "../src/bench/desk/desk";
import { forApp } from "../src/bench/desk/send";
import { mind, options, PORTS, pretty, sort, why, type Mac } from "../src/bench/desk/mind";
import { KEY, sync, ticked } from "../src/bench/desk/sync";
import { loadTools, SHED } from "../src/bench/materials/workshop";
import { shed } from "../src/bench/mcp/disk";
import { kit } from "../src/bench/mcp/kit";
import { READY } from "../src/bench/projects";
import { Tunnel } from "../src/bench/sim/engine";
import { encodeSpec } from "../src/bench/spec";
import type { ChipPlan } from "../src/bench/studio/chips";
import { encodeChip, encodePlan } from "../src/bench/studio/keep";
import type { Plan } from "../src/bench/studio/plan";
import { memory, toolbox } from "../src/bench/studio/tools";
import type { Said } from "../src/bench/tools/tool";

const SITE = "http://127.0.0.1:23624/bench.html", store = memory(), box = toolbox(async () => ({ ...(await kit()), store, site: SITE })), call = (name: string, args: object) => Promise.resolve(box.find((t) => t.name === name)!.run(args as Record<string, unknown>, {})) as Promise<Said>;
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)), tidy: (() => unknown)[] = []; afterAll(async () => { for (const f of tidy.reverse()) await f(); });
const until = async <T>(f: () => T | Promise<T>, ms = 15000): Promise<T> => { for (const end = Date.now() + ms; ; await nap(20)) { let bad: unknown; try { const v = await f(); if (v) return v; } catch (e) { bad = e; } if (Date.now() > end) throw bad ?? new Error(`It never happened: ${f}`); } };
let zip: Plan, mole: Plan, core: ChipPlan; const lamp = READY[0].spec; beforeAll(async () => { await call("start_design", { words: "a small racing drone", name: "Zip" }); await call("start_design", { words: "a small rover for the garden", name: "Mole" }); await call("start_design", { words: "a RISC-V computer", name: "Core" }); zip = store.read("zip") as Plan; mole = store.read("mole") as Plan; core = store.read("core") as ChipPlan; }, 30000);

describe("what to paste into an AI app", () => {
  const odd = `/Users/a/My "Stuff"/it's $HOME/Bench.app/Contents/MacOS/Bench`, plain = "/Applications/Bench.app/Contents/MacOS/Bench";
  it("names this copy of the app, whatever its folder is called", () => {
    for (const app of [plain, odd]) for (const c of clients(app, 4321, "TOKEN")) {
      if (c.how === "run") { const out = spawnSync("/bin/sh", ["-c", `for a in ${c.text}; do printf '%s\\n' "$a"; done`], { encoding: "utf8" }).stdout.split("\n"); expect(out, c.name).toContain(app); expect(out).toContain("--mcp"); }
      else if (c.text.startsWith("{")) { const o = JSON.parse(c.text), s = Object.values(Object.values(o)[0] as object)[0]; if (s.url) expect([s.url, s.headers.Authorization]).toEqual(["http://127.0.0.1:4321/mcp", "Bearer TOKEN"]); else { expect(s.command, c.name).toBe(app); expect(s.args[0]).toBe("--mcp"); } }
      else if (c.id === "goose") expect(JSON.parse(/cmd: (.*)/.exec(c.text)![1])).toBe(app); else expect([app, "TOKEN"]).toContain(c.text);
    }
  });
  it("asks an app to add this copy, in the form that app takes", () => {
    for (const app of [plain, odd]) {
      const l = offers(app), config = (id: string) => JSON.parse(Buffer.from(new URL(l[id]).searchParams.get("config")!, "base64").toString()); expect(l["vs-code"]).toMatch(/^vscode:mcp\/install\?/); expect(JSON.parse(decodeURIComponent(l["vs-code"].split("?")[1]))).toEqual({ name: "bench", command: app, args: ["--mcp"] });
      expect(l.cursor).toMatch(/^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?name=bench&config=/); expect(config("cursor")).toEqual({ command: app, args: ["--mcp"] }); expect(l["lm-studio"]).toMatch(/^lmstudio:\/\/add_mcp\?name=bench&config=/); expect(config("lm-studio")).toEqual({ command: app, args: ["--mcp", "--room", "3000", "--data", "off"] });
      const f = bundle(app, "1.2.3", "Designs."), m = JSON.parse(f["manifest.json"]); expect(m).toMatchObject({ manifest_version: "0.3", name: "bench", version: "1.2.3", description: "Designs.", author: { name: "The Bench" }, server: { type: "binary", entry_point: "bench.sh", mcp_config: { command: "/bin/sh", args: ["${__dirname}/bench.sh"] } } }); expect(spawnSync("/bin/sh", ["-c", f["bench.sh"].replace("exec ", "printf '%s\\n' ")], { encoding: "utf8" }).stdout).toBe(`${app}\n--mcp\n`);
    }
    // Every app that has words for it can be asked, and no other.
    expect(clients(plain, 1, "t").filter((c) => c.asks).map((c) => c.id).sort()).toEqual([...Object.keys(offers(plain)), "claude-desktop"].sort());
  });
  it("covers the same apps as docs/mcp.md", () => { const l = clients(plain, 1, "t").slice(0, -2).map((c) => c.name), part = /\n## Connect a client\n([\s\S]*?)\n## /.exec(readFileSync("docs/mcp.md", "utf8"))![1], docs = [...part.matchAll(/^### (.*)$|^\| ([^|]+?) \|/gm)].map((m) => m[1] ?? m[2]).filter((n) => !["Others", "Client", "---"].includes(n)); expect(l.sort()).toEqual(docs.sort()); });
  it("says when the app is somewhere it won't stay", () => { expect(unsettled(plain)).toBe(""); expect(unsettled("/Users/a/Applications/Bench.app/Contents/MacOS/Bench")).toBe(""); expect(unsettled("/Users/a/Downloads/Bench.app/Contents/MacOS/Bench")).toContain("Applications folder"); expect(unsettled("/private/var/folders/x/AppTranslocation/y/d/Bench.app/Contents/MacOS/Bench")).toContain("temporary place"); });
});

describe("one list of tools for the page and the AI tools", () => {
  const box = (text?: string) => { const m = new Map(text === undefined ? [] : [[SHED, text]]); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; }, file = (text = "") => { const o = { text, wrote: 0, full: false, read: async () => o.text, write: async (t: string) => { if (o.full) throw new Error("The disk is full."); o.text = t; o.wrote++; } }; return o; }, quiet = () => { throw new Error("Nothing should be said."); };
  it("puts what was ticked in a file, and goes by the file from then on", async () => {
    // Nobody has ticked anything yet, so there's nothing to keep.
    const b = box(), f = file(), tick = await ticked(f, b, quiet); expect(f.wrote).toBe(0); expect(b.m.size).toBe(0); tick('["rule","diodelaser"]'); await nap(0); expect(f.text).toBe('["rule","diodelaser"]'); expect(loadTools(b)).toEqual(["rule", "diodelaser"]);
    // Ticked before there was a file: it moves over. Later the file counts, and a page that had something else takes it.
    const g = file(); await ticked(g, box('["rule","lathe"]'), quiet); expect(g.text).toBe('["rule","lathe"]'); const late = box('["rule"]'); await ticked(g, late, quiet); expect(late.getItem(SHED)).toBe('["rule","lathe"]'); expect(g.wrote).toBe(1);
    // Having nothing at all is a list too. Rubbish isn't, and never gets into either.
    const none = box('["rule"]'); await ticked(file("[]"), none, quiet); expect(loadTools(none)).toEqual([]); const odd = file("oh no"); await ticked(odd, box("{}"), quiet); expect(odd.wrote).toBe(0);
  });
  it("says when it can't keep them, and the page still knows", async () => { const f = file(), b = box(), said: string[] = [], tick = await ticked(f, b, (w) => said.push(w)); f.full = true; tick('["rule"]'); await nap(0); expect(said).toEqual(["Your tools couldn't be saved. The disk is full."]); expect(loadTools(b)).toEqual(["rule"]); });
  it("is what the AI tools read, and only tools there are", () => {
    const d = mkdtempSync(join(tmpdir(), "bench-shed-")); tidy.push(() => rmSync(d, { recursive: true, force: true })); expect(shed(d)).toBeUndefined(); writeFileSync(join(d, "workshop.json"), '["diodelaser","rule","teleporter"]'); expect(shed(d)).toEqual(["rule", "diodelaser"]); writeFileSync(join(d, "workshop.json"), "[]"); expect(shed(d)).toEqual([]); writeFileSync(join(d, "workshop.json"), '{"rule":1}'); expect(shed(d)).toBeUndefined();
  });
});

describe("one list of designs for the page and the AI tools", () => {
  /** Files that only exist here, a browser's storage, and a page that reads its list and writes it back. */
  const start = async (more: Filed[] = [], left: unknown[] | null = null) => {
    const files = new Map<string, Filed>([["zip", { id: "zip", at: 2000, plan: zip }], ["mole", { id: "mole", at: 1000, plan: mole }], ...more.map((f): [string, Filed] => [f.id, f])]), did: string[] = [], bad: string[] = [], o = { full: false }; const d: Desk["designs"] = { list: async () => structuredClone([...files.values()]).sort((a, b) => b.at - a.at), write: async (id, x, fresh) => { if (o.full) throw new Error("The disk is full."); did.push(`${fresh ? "new" : "write"} ${id}`); files.set(id, { id, at: Date.now(), ...x }); }, picture: async (id, png) => void did.push(`picture ${id} ${png.length}`), remove: async (id) => { did.push(`remove ${id}`); files.delete(id); }, changed: () => () => {} };
    const kept = new Map(left ? [[KEY, JSON.stringify({ projects: left })]] : []), y = await sync(d, { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) }, async (p) => new Uint8Array(p.length), (w) => bad.push(w)), save = async (l: unknown[]) => { y.setItem(JSON.stringify({ projects: l })); await y.settled(); }, read = () => JSON.parse(y.getItem()!).projects as any[], name = (id: string) => inside(files.get(id)!).name;
    return { files, did, bad, o, kept, y, save, read, name, /** Loads the page: it reads its list and at once writes back what it read. */ async load() { const l = read(); await save(l); return l; } };
  };
  const all = (): Filed[] => [{ id: "core", at: 1500, chip: core }, { id: "lamp.gadget", at: 500, spec: lamp }];
  it("shows machines, chips and gadgets, newest first, and writes nothing until something changes", async () => { const s = await start(all()), l = await s.load(); expect(l.map((p) => p.id)).toEqual(["zip", "core", "mole", "lamp.gadget"]); expect([l[1].chip, l[3].spec]).toEqual([core, lamp]); expect(s.did).toEqual([]); expect(await s.y.look()).toBeNull(); });
  it("writes a change to its file once, with its picture, and gives a new design a name of its own", async () => {
    const s = await start(all()), l = await s.load(), next = [{ id: "k3f9", at: 9000, plan: mole }, { id: "c7", at: 9000, chip: core }, { id: "g2", at: 9000, spec: { ...lamp, name: "Lamp" }, pic: "data:abcd" }, { ...l[0], plan: { ...zip, name: "Zap" }, pic: "data:abc" }, ...l.slice(1)]; await s.save(next);
    expect(s.did.sort()).toEqual(["new core-2", "new lamp-2.gadget", "new mole-2", "picture lamp-2.gadget 9", "picture zip 8", "write zip"]); expect(["k3f9", "c7", "g2"].map(s.y.file)).toEqual(["mole-2", "core-2", "lamp-2.gadget"]); expect(s.name("zip")).toBe("Zap"); await s.save(next); expect(s.did).toHaveLength(6); expect(await s.y.look()).toBeNull();
    // A gadget and a chip are changed like anything else, and somebody else's change to one is seen.
    await s.save([{ ...l[1], chip: { ...core, name: "Heart" } }, { ...l[3], spec: { ...lamp, name: "Lantern" } }, ...next.filter((p) => !["core", "lamp.gadget"].includes(p.id))]); expect(s.did.slice(6).sort()).toEqual(["write core", "write lamp.gadget"]); s.files.set("core", { id: "core", at: Date.now(), chip: core }); s.files.delete("lamp.gadget"); expect((await s.y.look())!.changed.sort()).toEqual(["core", "lamp.gadget"]);
  });
  it("keeps the page's own names for things however often the list is read", async () => {
    const s = await start(), l = await s.load(); await s.save([{ id: "k3f9", at: 9000, plan: { ...mole, name: "Vole" } }, ...l]); s.files.set("bat", { id: "bat", at: Date.now() + 9, plan: { ...zip, name: "Bat" } }); expect(await s.y.look()).toEqual({ changed: [], more: true }); const held = await s.load(); expect(held.map((p) => p.id).sort()).toEqual(["bat", "k3f9", "mole", "zip"]);
    // Two versions of one design are two things to the page, and the one it knew keeps its name.
    s.files.set("zip", { id: "zip", at: 5000, plan: { ...zip, name: "Theirs" } }); await s.y.look(); await s.save([{ id: "zip", at: 1, plan: { ...zip, name: "Ours" } }, ...held.filter((p) => p.id !== "zip")]); const now = await s.load(), by = (n: string) => now.find((p) => p.plan.name === n).id; expect([by("Ours"), by("Theirs")]).toEqual(["zip", "zip+"]); expect([s.y.file("zip"), s.y.file("zip+")]).toEqual(["ours", "zip"]); expect(now).toHaveLength(5);
  });
  it("gives gadgets left in the browser's storage files of their own, once", async () => { const s = await start([], [{ id: "g1", at: 1500, spec: lamp, pic: "data:abc" }, { id: "x" }, null]), id = `${fresh(lamp.name, () => false)}.gadget`; expect(s.did).toEqual([`new ${id}`, `picture ${id} 8`]); expect(JSON.parse(s.kept.get(KEY)!)).toEqual({ projects: [] }); expect((await s.load()).map((p) => p.id).sort()).toEqual([id, "mole", "zip"].sort()); expect(s.did).toHaveLength(2); });
  it("removes only what somebody removed, and puts it back if they think again", async () => { const s = await start(), l = await s.load(); await s.save([]); expect(s.did).toEqual([]); s.read(); await s.save([l[0]]); /* The first list after loading is only what the page read. */ expect(s.did).toEqual([]); await s.load(); await s.save([l[0]]); expect(s.did).toEqual(["remove mole"]); await s.save(l); expect(s.did).toEqual(["remove mole", "new mole"]); expect(s.files.size).toBe(2); });
  it("keeps both when both sides changed the same design", async () => {
    const s = await start(), l = await s.load(); s.files.set("zip", { id: "zip", at: 5000, plan: { ...zip, name: "Theirs" } }); expect(await s.y.look()).toEqual({ changed: ["zip"], more: false }); await s.save([{ ...l[0], plan: { ...zip, name: "Ours" } }, l[1]]); expect(s.name("zip")).toBe("Theirs"); expect(s.name("ours")).toBe("Ours"); expect(s.did).toEqual(["new ours"]);
    s.files.delete("mole"); expect((await s.y.look())!.changed).toContain("mole"); await s.save([{ ...l[0], plan: { ...zip, name: "Ours" } }, l[1]]); expect(s.files.has("mole")).toBe(false); // What somebody else took away doesn't come back by itself.
  });
  it("says once that it can't save, and saves when it can", async () => { const s = await start(), l = await s.load(); s.o.full = true; for (const name of ["A", "B"]) await s.save([{ ...l[0], plan: { ...zip, name } }, l[1]]); expect(s.bad).toEqual(["That couldn't be saved. The disk is full."]); expect(await s.y.look()).toBeNull(); s.o.full = false; expect(await s.y.look()).toBeNull(); expect(s.name("zip")).toBe("B"); expect(s.did).toEqual(["write zip"]); });
  it("reads back exactly what it wrote", () => { for (const d of [{ plan: zip }, { plan: mole }, { plan: core }, { spec: lamp }]) expect(JSON.stringify(inside(opened(JSON.stringify(d))!))).toBe(JSON.stringify(d.plan ?? d.spec)); for (const no of ["{}", "null", '{"plan":{}}', '{"spec":{}}', '{"plan":{"chip":1}}']) expect(opened(no), no).toBeNull(); expect(fresh("  Émile's 2nd Duck!! ", () => false)).toBe("e-mile-s-2nd-duck"); expect(fresh("鴨", (x) => x === "design")).toBe("design-2"); expect(desk()).toBeNull(); });
});

describe("a finished kit", () => {
  /** The app's side of it, for a page that thinks it's in the app. */
  const inApp = async (chosen: string, f: () => Promise<void>) => { const did: [string, string][] = []; vi.stubGlobal("location", { protocol: "app:" }); vi.stubGlobal("fetch", async (u: string, o: { method: string; headers: Record<string, string>; body?: Uint8Array | string }) => { const at = new URL(u, "app://localhost/"), q = Object.fromEntries(at.searchParams), verb = at.pathname.replace("/~/", ""); expect([o.method, o.headers.Bench]).toEqual(["POST", "1"]); did.push([verb, [q.in, q.name, q.path, o.body && Buffer.from(o.body as Uint8Array).toString()].filter(Boolean).join(" ")]); return new Response(verb === "choose" ? chosen : verb === "save/new" ? `${q.in}/${q.name}` : ""); }); try { await f(); } finally { vi.unstubAllGlobals(); } return did; };
  it("goes into a folder somebody chose, with its own folders in it, and can be shown there", async () => {
    const zip = zipSync({ "START-HERE.html": strToU8("hello"), "parts/": new Uint8Array(), "parts/leg.stl": strToU8("solid") }); expect(await inApp("/Users/a/Desktop", async () => { const to = await saveKit("My duck", zip); expect(to).toBe("/Users/a/Desktop/My duck"); await showKit(to!); })).toEqual([["choose", ""], ["save/new", "/Users/a/Desktop My duck"], ["save/file", "/Users/a/Desktop/My duck START-HERE.html hello"], ["save/file", "/Users/a/Desktop/My duck parts/leg.stl solid"], ["reveal", "/Users/a/Desktop/My duck"]]);
  });
  it("goes nowhere if they'd rather not, or if this is only a browser", async () => { expect(await inApp("", async () => { expect(await saveKit("My duck", { "a.txt": "a" })).toBeNull(); })).toEqual([["choose", ""]]); expect(await saveKit("My duck", { "a.txt": "a" })).toBeNull(); await showKit("/etc"); });
});

const HELP = "-m,    --model FNAME\n--host HOST\n--port PORT\n--jinja, --no-jinja\n--offline   Offline mode\n--ui,  --webui, --no-ui, --no-webui\n--slots, --no-slots\n--cors-origins ORIGINS\n--sleep-idle-seconds SECONDS\n-cms,  --checkpoint-min-step N\n";
describe("a small model on this Mac", () => {
  const GB = 1e9, one = (what: string, ...rest: (string | number)[]) => [what, ...rest].join("\x1f"), file = (name: string, gb: number, kind = "llama", dir = "/m/") => one("file", name.slice(0, 12), dir + name, name, gb * GB, kind);
  const HAS = [one("memory", 32 * GB), one("program", "/opt/homebrew/bin/llama-server"), one("app", "Homebrew"), file("LFM3-1.7B-Q4_K_M.gguf", 1.1), file("Nanbeige4.3-3B-Q4_K_M.gguf", 2.79)];
  /** A Mac with these things on it, and these servers: a port, and what it answers for a page and for anybody. */
  const pretend = (has: string[], ports: Record<number, { page?: [number, boolean, string]; any?: [number, string] }> = {}, patience = 20000) => { const did = { started: [] as string[][], stopped: 0, over: (_: string) => {}, told: 0, dialled: new Set<number>() }, mac: Mac = { look: async () => has.join("\n"), help: async () => HELP, start: (p, args, over) => { did.started.push([p, ...args]); did.over = over; }, stop: () => void did.stopped++, dial: async (port, _, origin) => { did.dialled.add(port); const s = ports[port], [status, lets, body] = !s ? [0, false, ""] : origin && s.page ? s.page : [s.any?.[0] ?? s.page![0], false, s.any?.[1] ?? s.page![2]]; return { status, lets, body } as never; } }; return { ports, did, m: mind(mac, { folder: "/Users/a/Library/Application Support/Bench/models", pages: () => ["app://localhost", "https://bench.example"], tell: () => void did.told++, every: 1, patience }) }; };
  const list = (...ids: string[]) => JSON.stringify({ data: ids.map((id) => ({ id })) });
  it("looks at the ports the page looks at", () => { const src = readFileSync("src/bench/localServer.ts", "utf8"); expect(JSON.parse(/const PORTS[^=]*= (.*);/.exec(src)![1])).toEqual(PORTS); });
  it("picks files that write, that fit, and Nanbeige first", () => {
    const l = sort([...HAS, file("Qwen3-Embedding-0.6B-Q8_0.gguf", 0.6), file("mmproj-BF16.gguf", 0.9, "clip"), file("bge-m3-Q8_0.gguf", 0.6, "bert"), file("flux1-dev-Q4_0.gguf", 6, "flux"), file("gemma-4-12B-it-Q4_K_M.gguf", 7), file("Qwen4-35B-Q4_K_XL-00002-of-00002.gguf", 12), file("Qwen4-35B-Q4_K_XL-00001-of-00002.gguf", 12), file("Nanbeige4.3-3B-Q4_K_M.gguf", 2.79, "llama", "/other/")].join("\n")); expect(l.files.map((f) => f.name)).toEqual(["Nanbeige4.3-3B-Q4_K_M.gguf", "gemma-4-12B-it-Q4_K_M.gguf", "LFM3-1.7B-Q4_K_M.gguf"]); expect(l.big).toBe(1);
    expect(sort([one("memory", 64 * GB), file("Qwen4-35B-Q4_K_XL-00001-of-00002.gguf", 12), file("Qwen4-35B-Q4_K_XL-00002-of-00002.gguf", 12)].join("\n")).files.map((f) => [f.name, f.size / GB])).toEqual([["Qwen4-35B-Q4_K_XL-00001-of-00002.gguf", 24]]);
    for (const [a, b] of [["Nanbeige4.3-3B-Q4_K_M.gguf", "Nanbeige4.3 3B"], ["Qwen3.6-35B-A3B-UD-Q5_K_M.gguf", "Qwen3.6 35B A3B"], ["Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf", "Qwen4 35B A3B"], ["nanbeige/nanbeige4.3-3b", "nanbeige4.3 3b"], ["qwen3:4b", "qwen3:4b"]]) expect(pretty(a)).toBe(b);
  });
  it("starts it for this Mac and these pages only, and leaves out what an older one doesn't know", () => {
    const f = sort(HAS.join("\n")).files[0], a = options(HELP, f, 8080, ["app://localhost", "https://bench.example"]); for (const [k, v] of [["-m", f.path], ["--host", "127.0.0.1"], ["--port", "8080"], ["-a", "Nanbeige4.3-3B-Q4_K_M"], ["--cors-origins", "app://localhost,https://bench.example"], ["-cms", "0"]]) expect(a[a.indexOf(k) + 1]).toBe(v); for (const k of ["--offline", "--no-ui", "--no-slots", "--jinja", "--sleep-idle-seconds"]) expect(a).toContain(k);
    const old = options("--host HOST\n--port PORT\n--no-webui   no page\n--slots-more X", f, 9931, ["app://localhost"]); expect(old).toContain("--no-webui"); for (const k of ["--offline", "--no-ui", "--no-slots", "--cors-origins", "--slots", "-cms"]) expect(old).not.toContain(k);
  });
  it("starts one, says how it's going, and stops only that", async () => {
    const { m, did, ports } = pretend(HAS); expect(await m.look()).toMatchObject({ state: "able", name: "Nanbeige4.3 3B", brew: true, says: "It's on this Mac already, 2.8 GB. It stops when you quit the Bench.", files: [{ name: "Nanbeige4.3 3B", says: "2.8 GB, Q4_K_M" }, { name: "LFM3 1.7B" }] });
    expect(await m.stop()).toMatchObject({ state: "able" }); expect(did.stopped).toBe(0); expect((await m.start()).state).toBe("starting"); await m.start(); await until(() => did.started.length); await nap(20); expect(m.now().state).toBe("starting"); expect(did.started).toHaveLength(1); expect(did.started[0]).toContain("9931"); ports[9931] = { page: [200, true, list("Nanbeige4.3-3B-Q4_K_M")] }; await until(() => m.now().state === "ready"); expect(await m.look()).toMatchObject({ state: "ready", at: { url: "http://127.0.0.1:9931/v1", id: "Nanbeige4.3-3B-Q4_K_M", app: "llama.cpp" } });
    delete ports[9931]; expect(await m.stop()).toMatchObject({ state: "able", trouble: "" }); expect(did.stopped).toBe(1); did.over("late news of the one that was stopped"); await nap(5); expect(m.now().trouble).toBe("");
    // The one that was picked, on the second port when something else has the first.
    ports[9931] = { any: [404, "<html>"] }; await m.start("LFM3-1.7B-Q4"); await until(() => did.started.length > 1); expect(did.started[1]).toEqual(expect.arrayContaining(["/m/LFM3-1.7B-Q4_K_M.gguf", "8080"])); did.over("0.00.1 I load\n0.00.2 E llama_model_load: error loading model architecture: unknown model architecture: 'lfm3'"); await until(() => m.now().state === "able"); expect(m.now().trouble).toMatch(/^LFM3 1\.7B didn't start\. This copy of llama\.cpp doesn't know that model/);
    ports[8080] = { any: [200, "hello"] }; await m.start(); await until(() => m.now().trouble.startsWith("Ports")); expect(m.now().trouble).toBe("Ports 9931 and 8080 are both taken by other programs. Quit one of them and try again."); expect(did.started).toHaveLength(2); expect(did.stopped).toBe(1);
  });
  it("gives up on one that never gets there, and says when one stops by itself", async () => {
    const { m, did, ports } = pretend(HAS, {}, 300); await m.start(); await until(() => m.now().trouble); expect(m.now()).toMatchObject({ state: "able", trouble: "Nanbeige4.3 3B was still loading after four minutes, so it was stopped." }); expect(did.stopped).toBe(1);
    await m.start(); ports[9931] = { page: [200, true, list("x")] }; await until(() => m.now().state === "ready"); delete ports[9931]; did.over("ggml_metal: error: command buffer failed: Insufficient Memory"); await until(() => m.now().state === "able"); expect(m.now().trouble).toBe("Nanbeige4.3 3B stopped by itself. There isn't enough free memory for it. Close something big, or use a smaller model."); expect(why("", 9931)).toBe("llama-server ended without saying why.");
  });
  it("leaves a model alone that somebody else started", async () => {
    const { m, did } = pretend(HAS, { 11434: { page: [200, true, list("qwen3:4b", "nomic-embed-text")] }, 9931: { page: [200, true, list("/x/Nanbeige4.3-3B-Q4_K_M.gguf")] } }); expect(await m.look()).toMatchObject({ state: "here", name: "Nanbeige4.3 3B", at: { url: "http://127.0.0.1:9931/v1", id: "/x/Nanbeige4.3-3B-Q4_K_M.gguf", app: "llama.cpp" }, says: "Running in llama.cpp. The Bench didn't start it, so it won't stop it." }); await m.start(); await m.stop(); expect(did).toMatchObject({ started: [], stopped: 0 });
    expect((await pretend(HAS, { 9931: { page: [503, true, '{"error":{"message":"Loading model"}}'] } }).m.look()).state).toBe("loading");
    // Running, and no use: it keeps pages out, or has nothing loaded.
    for (const [port, says] of [[1234, /Turn on Enable CORS/], [11434, /OLLAMA_ORIGINS to app:\/\/localhost/], [9931, /keeps pages out/]] as const) expect(await pretend(HAS, { [port]: { page: [port === 9931 ? 403 : 200, false, port === 9931 ? "{}" : list("a")], any: [200, list("a")] } }).m.look()).toMatchObject({ state: "able", shut: expect.stringMatching(says) }); expect((await pretend(HAS, { 1234: { page: [200, true, list()] } }).m.look()).shut).toBe("LM Studio is running, but has no model loaded."); expect((await pretend(HAS, { 8080: { page: [200, true, "<html>a site of somebody's</html>"] } }).m.look()).shut).toBe("");
  });
  it("says plainly what's missing", async () => {
    const look = (...has: string[]) => pretend([one("memory", 16 * GB), ...has]).m.look(), program = HAS[1], model = HAS[4]; expect(await look()).toMatchObject({ state: "lacking", lacks: ["program", "file"], brew: false, page: "https://huggingface.co/Nanbeige/Nanbeige4.3-3B", folder: "/Users/a/Library/Application Support/Bench/models" }); expect(await look(program)).toMatchObject({ lacks: ["file"], says: "The program that runs models is here. A model isn't." }); expect(await look(model, one("app", "LM Studio"))).toMatchObject({ lacks: ["program"], says: "The model is here. The program that runs it isn't.", shut: "LM Studio is on this Mac too. A model running in that works just as well." });
    expect((await look(program, file("Qwen3.8-27B-Q4_K_XL.gguf", 17))).says).toContain("too big for its memory"); expect(pretend(HAS).did.dialled.size).toBe(0);
  });
});

it("has no crates, and keeps its unsafe code in one file", () => {
  const toml = readFileSync("desktop/Cargo.toml", "utf8"); expect(/\[dependencies\]\n([^[]*)/.exec(toml)![1].trim()).toBe('bench-engine = { path = "../engine" }'); expect(toml).not.toMatch(/(build|dev)-dependencies|\[target/); expect([...readFileSync("desktop/Cargo.lock", "utf8").matchAll(/^name = "(.*)"/gm)].map((m) => m[1])).toEqual(["bench-desktop", "bench-engine"]);
  for (const f of readdirSync("desktop/src")) if (f !== "cocoa.rs") expect(readFileSync(`desktop/src/${f}`, "utf8"), f).not.toMatch(/\bunsafe\s*(\{|fn|impl|extern)/);
});

const BIN = process.env.BENCH_APP ?? resolve("desktop/target/probe/Bench.app/Contents/MacOS/Bench"), there = process.platform === "darwin" && existsSync(BIN);
/** A home of its own, no Node in the PATH, and neither the models on this Mac nor the ports they answer on. */
const world = () => { const home = mkdtempSync(join(tmpdir(), "bench-desk-")), bench = join(home, "bench"), bin = join(home, "bin"); mkdirSync(bench); mkdirSync(bin); tidy.push(() => rmSync(home, { recursive: true, force: true })); return { home, bench, bin, env: { PATH: "/usr/bin:/bin", HOME: home, CFFIXED_USER_HOME: home, TMPDIR: tmpdir(), BENCH_HOME: bench, BENCH_PORT: "0", BENCH_SITE: SITE, BENCH_LLAMA: bin, BENCH_MODEL_PORTS: "0,0,0,0" } }; };
/** The app itself, driven through its input and output, a line at a time. */
function probe(env: Record<string, string>, args: string[] = [], bin = BIN) {
  const p = spawn(bin, ["--probe", ...args], { env, stdio: ["pipe", "pipe", "inherit"] }), waits: ((l: string) => void)[] = [], gone = new Promise<number | string | null>((r) => p.on("exit", (code, sign) => r(code ?? sign))); createInterface({ input: p.stdout }).on("line", (l) => waits.shift()?.(l)); const say = (line: string) => new Promise<string>((ok) => { waits.push(ok); p.stdin.write(line + "\n"); }); tidy.push(async () => { p.stdin.end(); await gone; });
  /** Runs something in the page or the panel and waits for its answer. A page that's loaded again in the meantime forgets the question, and that's said at once. */
  const js = async (code: string, which = "main") => {
    const run = async (t: string) => { const l = await say(`js ${which} ${t.replace(/\n/g, " ")}`); if (l.includes('"! ')) throw new Error(l); return JSON.parse(l.slice(3)) as string; }; await run(`globalThis.__v = '-'; (async () => { ${code} })().then((x) => { __v = JSON.stringify(x ?? null) }, (e) => { __v = JSON.stringify('refused: ' + e.message) }); 1`);
    for (const end = Date.now() + 15000; Date.now() < end; await nap(20)) { const t = await run("globalThis.__v ?? 'gone'"); if (t === "gone") throw new Error(`The page was loaded again during: ${code}`); if (t !== "-") return JSON.parse(t); } throw new Error(`No answer to: ${code}`);
  };
  const words = () => js("return document.querySelector('.d-in')?.innerText ?? ''", "panel") as Promise<string>, sees = (t: string) => until(async () => (await words()).includes(t)), press = async (t: string) => { const r = await js(`const b = [...document.querySelectorAll('.d-in button, .d-in a, .d-in summary, .d-in label')].find((b) => b.innerText.includes(${JSON.stringify(t)})); if (!b) return document.querySelector('.d-in').innerText; b.click(); return 'pressed'`, "panel"); if (r !== "pressed") throw new Error(`There's no ${t} in: ${r}`); };
  return { p, gone, say, js, words, sees, press, leave: () => (p.stdin.end(), gone) };
}
/** What an AI app does: starts Bench --mcp and talks over its input and output. */
function client(env: Record<string, string>, args: string[] = [], how = [BIN, "--mcp"]) { const p = spawn(how[0], [...how.slice(1), ...args], { env, stdio: "pipe" }), waits = new Map<number, (m: any) => void>(), gone = new Promise<number | null>((r) => p.on("exit", r)); let n = 0; createInterface({ input: p.stdout }).on("line", (l) => { const m = JSON.parse(l); waits.get(m.id)?.(m.result ?? m); }); const ask = (method: string, params: object = {}) => new Promise<any>((ok) => { waits.set(++n, ok); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: n, method, params }) + "\n"); }); return { ask, use: (name: string, args: object = {}) => ask("tools/call", { name, arguments: args }), hello: () => ask("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "A test", version: "1" } }), leave: () => (p.stdin.end(), gone) }; }

describe.skipIf(!there)("the app itself", () => {
  const w = there ? world() : (null as unknown as ReturnType<typeof world>); let port = 0, say: ReturnType<typeof probe>["say"], js: ReturnType<typeof probe>["js"], slow: Promise<number>;
  /** One request, letter by letter, and everything that came back before the other side hung up. */
  const raw = (text: string, wait = 4000) => new Promise<string>((ok) => { let got = ""; const s = connect(port, "127.0.0.1", () => s.write(text)), end = () => { clearTimeout(t); s.destroy(); ok(got); }, t = setTimeout(() => { got += "(still open)"; end(); }, wait); s.on("data", (d) => (got += d)).on("error", end).on("close", end); }), get = (path: string, head = `Host: 127.0.0.1:${port}`, how = "GET") => raw(`${how} ${path} HTTP/1.1\r\n${head}\r\nConnection: close\r\n\r\n`), status = (r: string) => Number(/^HTTP\/1\.1 (\d+)/.exec(r)?.[1] ?? 0);
  beforeAll(async () => {
    ({ say, js } = probe(w.env));
    port = await until(() => Number(/at http:\/\/127\.0\.0\.1:(\d+)/.exec(readFileSync(join(w.bench, "log.txt"), "utf8"))?.[1])); const from = Date.now(); slow = raw("GET / HTTP/1.1\r\nHost: 127", 20000).then(() => Date.now() - from); await until(() => js("return !!document.querySelector('.u-home')"));
  }, 30000);

  it("answers an AI app without Node, and gives what the tools give here", async () => {
    const c = client(w.env); expect((await c.hello()).serverInfo.name).toBeTruthy(); expect((await c.ask("tools/list")).tools.map((t: any) => t.name).sort()).toEqual([...box.map((t) => t.name), "more"].sort());
    for (const [name, args] of [["start_design", { words: "a small racing drone", name: "Zip" }], ["check_design", { id: "zip" }], ["work_out", { sum: "beam" }]] as const) { const r = await c.use(name, args), here = await toolbox(async () => ({ ...(await kit()), store: name === "start_design" ? memory() : store, site: SITE })).find((t) => t.name === name)!.run(args as Record<string, unknown>, {}); expect(r.content[0].text, `${name}, or the copy of the app is older than the tools and needs building again`).toBe((here as Said).say); }
    expect(await c.leave()).toBe(0); const odd = client(w.env, ["--colour", "red"]); expect(await odd.leave()).toBe(2);
  }, 30000);
  it("shows the page what an AI made, and an AI what the page changed", async () => {
    const at = join(w.bench, "designs"), on = (id: string) => JSON.parse(readFileSync(join(at, `${id}.json`), "utf8")), home = () => js("return document.querySelector('.u-home')?.innerText ?? ''"); await until(async () => (await home()).includes("Zip")); const c = client(w.env); await c.hello(); await js(`const l = JSON.parse(localStorage.getItem('${KEY}')).projects; l[0].plan.name = 'Zap'; localStorage.setItem('${KEY}', JSON.stringify({ projects: l }))`);
    await until(async () => (await c.use("list_designs")).structuredContent.designs[0].name === "Zap"); expect(on("zip").plan.name).toBe("Zap");
    // A chip goes both ways too, and a gadget gets a file that the tools leave alone.
    await c.use("start_design", { words: "a RISC-V computer", name: "Core" }); await until(async () => (await home()).includes("Core")); await js(`const l = JSON.parse(localStorage.getItem('${KEY}')).projects; l.find((p) => p.chip).chip.name = 'Heart'; l.unshift({ id: 'g1', at: Date.now(), spec: ${JSON.stringify(lamp)} }); localStorage.setItem('${KEY}', JSON.stringify({ projects: l }))`); const g = `${fresh(lamp.name, () => false)}.gadget`;
    await until(() => on("core").plan.name === "Heart" && existsSync(join(at, `${g}.json`))); expect(on(g).spec).toEqual(lamp); expect((await c.use("list_designs")).structuredContent.designs.map((d: any) => d.name).sort()).toEqual(["Heart", "Zap"]); await c.leave();
    // Somebody else's change to it shows up, and it opens from the panel like the rest.
    writeFileSync(join(at, `${g}.json`), JSON.stringify({ v: 1, id: g, spec: { ...lamp, name: "Lantern" } })); await js("benchDesk.look()"); await until(async () => (await home()).includes("Lantern")); for (const [id, name] of [[g, "Lantern"], ["core", "Heart"], ["zip", "Zap"]]) { await say(`open ${id}`); await until(() => js(`return (document.querySelector('.bench')?.innerText ?? '').includes(${JSON.stringify(name)}) && !document.querySelector('.u-home') && !!history.state?.open`)); expect(await js("return history.state.open")).toBe(id); } await js("document.querySelector('.u-back').click()"); await until(() => js("return !!document.querySelector('.u-home')"));
  }, 60000);
  it("designs for the tools that are ticked on the page", async () => {
    const at = join(w.bench, "workshop.json"); expect(existsSync(at)).toBe(false); await js(`localStorage.setItem('${SHED}', '["rule","tape","scissors"]')`); await until(() => existsSync(at)); expect(shed(w.bench)).toEqual(["rule", "tape", "scissors"]); expect(await js(`return localStorage.getItem('${SHED}')`)).toBe('["rule","tape","scissors"]');
    /* A rule and scissors can't make a trebuchet, and it says so instead of going by what most people have. Nothing is worked out for anybody's tools until there's a way of making parts. */ if (OPEN.length) { const c = client(w.env); await c.hello(); const r = await c.use("start_design", { words: "a trebuchet that throws 5 m" }); await c.leave(); expect(r.content[0].text).toContain("nothing you've ticked can do that"); }
    /* Nor can anything but a list of names get in there. */ expect(await js("const r = await fetch('/~/tools/put', { method: 'POST', headers: { Bench: '1' }, body: '{\"a\":\"<b>\"}' }); return r.status")).toBe(400); expect(shed(w.bench)).toHaveLength(3);
  }, 30000);
  it("never interrupts a design that's being made", async () => {
    // The page is given a model that never answers, so the design stays half made while an AI adds one of its own.
    await js("const real = globalThis.fetch; globalThis.fetch = (u, o) => (String(u).includes(':59999') ? new Promise(() => {}) : real(u, o)); history.pushState({ open: null, mode: 'design' }, ''); document.querySelector('.u-home').className = 'gone'; globalThis.mark = 1"); const c = client(w.env); await c.hello(); await c.use("start_design", { words: "a small racing drone", name: "Later" }); await c.leave(); await js("await benchDesk.look()"); await nap(300); expect(await js("return globalThis.mark ?? 0")).toBe(1);
    // Back on the front page the new one is there. The page reads its list again by itself, so nothing was lost by loading it again.
    await js("document.querySelector('.gone').className = 'u-home'; history.pushState({ open: null, mode: 'design' }, '')"); await until(() => js("return document.querySelector('.u-home')?.innerText.includes('Later')")); expect(await js("return globalThis.mark ?? 0")).toBe(1);
  }, 30000);
  it("lets only its own page reach the Mac, and only what that page is for", async () => {
    const post = (path: string, head = "{ Bench: '1' }", which = "main") => js(`const r = await fetch('${path}', { method: 'POST', headers: ${head} }); return r.status + ' ' + (await r.text()).slice(0, 60)`, which); expect(await post("/~/about")).toContain("200 {");
    for (const head of ["{}", "{ Bench: 'yes' }"]) expect(await post("/~/about", head)).toBe("403 "); for (const p of ["quit", "open", "panel/copy", "nothing", "save/new?name=x&in=/etc", "save/file?in=/tmp&name=x", "reveal?path=/etc/passwd", "design/put?id=../../x", "design/gone?id=../token", "tunnel.run?1,2,x", "tunnel.new?100000,100000,100000"]) expect(await post(`/~/${p}`), p).toMatch(/^400 /);
    for (const p of ["/~/about", "/~/designs/..%2f..%2ftoken.png", "/../token", "/%2e%2e/token", "/nothing.js"]) expect(await js(`return (await fetch('${p}')).status`), p).toBe(404); await say("chose bar"); await until(() => js("return !!document.querySelector('.d-in')", "panel")); for (const p of ["design/put?id=x", "save/new?name=x", "tunnel.new?4,4,4"]) expect(await post(`/~/${p}`, undefined, "panel"), p).toMatch(/^400 There's no/); await say("chose panel.hide");
    // Nor can anything on the network, because these addresses aren't on it.
    for (const p of ["/~/about", "/~/designs"]) expect(status(await get(p, `Host: 127.0.0.1:${port}\r\nBench: 1\r\nReferer: app://localhost/`)), p).toBe(404);
  }, 30000);
  it("saves a design's files where it may, and never over anything", async () => {
    const go = "const d = 'POST', h = { Bench: '1' }, to = await (await fetch('/~/save/new?name=My%20duck', { method: d, headers: h })).text(); const put = async (n, t) => { const r = await fetch('/~/save/file?' + new URLSearchParams({ in: to, name: n }), { method: d, headers: h, body: t }); return r.status }; return { to, a: await put('parts/leg.stl', 'solid'), again: await put('parts/leg.stl', 'other'), up: await put('../out.txt', 'x'), root: await put('/tmp/out.txt', 'x'), hid: await put('.zshrc', 'x') }", a = await js(go), b = await js(go);
    expect(a.to).toBe(join(w.home, "Documents/Bench/My duck")); expect(b.to).not.toBe(a.to); expect(readFileSync(join(a.to, "parts/leg.stl"), "utf8")).toBe("solid"); expect([a.a, a.again, a.up, a.root, a.hid]).toEqual([200, 400, 400, 400, 400]); expect(existsSync(join(w.home, "Documents/Bench/out.txt"))).toBe(false);
  });
  it("never leaves the page", async () => {
    const was = await js("return location.href"); for (const to of ["https://example.com/", "file:///etc/passwd", "app://localhost/panel.html", "data:text/html,x", "javascript:document.title='x'"]) { await js(`location.href = ${JSON.stringify(to)}`); await nap(150); expect(await js("return location.href"), to).toBe(was); }
    expect(await js("await import('https://example.com/x.js')")).toContain("refused"); expect(await js("try { return eval('1 + 1') } catch { return 'refused' }")).toBe("refused"); expect(existsSync(join(w.home, "Downloads"))).toBe(false);
  });
  it("gives the page to a browser on this Mac, and nothing else of the person's", async () => {
    const page = await get("/bench.html"); expect(status(page)).toBe(200); expect(page).toMatch(/content-security-policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'/i); expect(page).toMatch(/x-frame-options: deny/i); const script = /src="\.?(\/build\/[^"]+\.js)"/.exec(page)![1]; expect(await get(script)).toMatch(/^HTTP\/1\.1 200[\s\S]*content-security-policy: default-src 'none'; script-src/i);
    for (const h of ["evil.example", `evil.example:${port}`, "127.0.0.1.evil.example", `192.168.1.5:${port}`]) expect(status(await get("/bench.html", `Host: ${h}`)), h).toBe(403); for (const p of ["/../token", "/%2e%2e/token", "/build/../../token", "//token", "/bench.html/..", "/tools.json", "/.DS_Store", "/token"]) { const r = await get(p); expect([400, 404], `${p}: ${r.slice(0, 40)}`).toContain(status(r)); expect(r).not.toContain(readFileSync(join(w.bench, "token"), "utf8").trim()); } expect(status(await get("/bench.html", undefined, "POST"))).toBeGreaterThanOrEqual(400);
  });
  it("refuses what two readers could take differently, and what's too big", async () => {
    const H = `Host: 127.0.0.1:${port}`; for (const [what, text] of Object.entries({ "two lengths": `POST /mcp HTTP/1.1\r\n${H}\r\nContent-Length: 4\r\nContent-Length: 5\r\n\r\nabcde`, "a length and chunks": `POST /mcp HTTP/1.1\r\n${H}\r\nContent-Length: 4\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n`, "a space before the colon": `GET / HTTP/1.1\r\n${H}\r\nX-A : 1\r\n\r\n`, "a folded line": `GET / HTTP/1.1\r\n${H}\r\nX-A: 1\r\n b\r\n\r\n`, "two hosts": `GET / HTTP/1.1\r\n${H}\r\nHost: evil.example\r\n\r\n`, "no host": "GET / HTTP/1.1\r\n\r\n", "another protocol": "\x16\x03\x01\x02\x00\x01\x00\x01\xfc\x03\x03\r\n\r\n", "an endless head": `GET / HTTP/1.1\r\n${H}\r\nX: ${"a".repeat(40000)}\r\n\r\n` })) { const r = await raw(text); expect(status(r), `${what}: ${r.slice(0, 60)}`).toBeGreaterThanOrEqual(400); expect(r, what).not.toContain("(still open)"); }
    // More visitors than there's room for, all at once, and it still answers the next one.
    const many = await Promise.all(Array.from({ length: 260 }, () => new Promise<ReturnType<typeof connect>>((ok) => { const s = connect(port, "127.0.0.1", () => ok(s)); s.on("error", () => ok(s)); }))); await nap(100); for (const s of many) s.destroy(); await until(async () => status(await get("/bench.html")) === 200, 5000);
  });
  it("lets a web page in with the code the panel shows, and not before", async () => {
    const v = "2026-07-28", m = { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": v, "io.modelcontextprotocol/clientCapabilities": {} } } }, post = (path: string, body: unknown, Origin: string, token?: string) => fetch(`http://127.0.0.1:${port}${path}`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Origin, ...(token ? { Authorization: `Bearer ${token}`, "MCP-Protocol-Version": v, "Mcp-Method": "tools/list" } : {}) }, body: JSON.stringify(body) });
    // Any page somewhere else, and the Bench's own page when it's open in a browser.
    for (const from of ["https://tools.example.com", `http://127.0.0.1:${port}`]) {
      expect((await post("/mcp", m, from, "guess")).status).toBeGreaterThanOrEqual(401); const { ask } = await (await post("/link/ask", { name: "Robot Club" }, from)).json(), code = String(await until(() => js("const c = document.querySelector('.d-code'); return c && c.textContent.replace(/\\D/g, '')", "panel"))); expect(code).toMatch(/^\d{6}$/); expect(await js("return document.querySelector('.d-in').innerText", "panel")).toContain(from.replace(/^https?:\/\//, ""));
      expect((await post("/link/code", { ask, code: code === "123456" ? "654321" : "123456" }, from)).status).toBe(403); const { token } = await (await post("/link/code", { ask, code }, from)).json(); expect((await (await post("/mcp", m, from, token)).json()).result.tools.length).toBeGreaterThan(10); expect((await post("/mcp", m, "https://evil.example", token)).status).toBe(403); await until(() => js("return !document.querySelector('.d-code')", "panel")); await say("chose panel.hide"); await nap(300);
    }
  }, 30000);
  it("hangs up on somebody who never finishes asking", async () => { const ms = await slow; expect(ms).toBeGreaterThan(8000); expect(ms).toBeLessThan(15000); }, 25000);
  it("blows the same wind as WebAssembly, to the last bit", async () => {
    const n: [number, number, number] = [30, 18, 17], on = new Uint8Array(n[0] * n[1] * n[2]); for (let z = 0, c = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, c++) on[c] = (x - 9) ** 2 + (y - 8) ** 2 + (z - 9) ** 2 < 14 ? 1 : 0; const t = new Tunnel((await kit()).e, { n, h: 1, lo: [0, 0, 0], count: 1, on }, 0.08, 2e-5, 0.12); const here = [t.run(30, 1), t.run(25, 1)], wind = [...t.wind(2)], skin = [...t.skin()]; t.free();
    const got = await js(`const ask = async (what, ...a) => { const r = await fetch('/~/' + what + '?' + a.filter((x) => typeof x === 'number').join(), { method: 'POST', headers: { Bench: '1' }, body: a.find((x) => typeof x === 'object') }); if (!r.ok) throw new Error(await r.text()); return [...new Float64Array(await r.arrayBuffer())]; }; const [id] = await ask('tunnel.new', ${n.join(", ")}, Uint8Array.from('${on.join("")}', Number), 0.08, 2e-5, 0.12, 0, 0); return { a: await ask('tunnel.run', id, 30), b: await ask('tunnel.run', id, 25), wind: await ask('tunnel.wind', id, 2), skin: await ask('tunnel.skin', id) }`), k = 1 / (0.5 * 0.08 ** 2);
    for (const [i, r] of [got.a, got.b].entries()) expect([r[1] * k, r[2] * k, r[3] * k]).toEqual([here[i].drag, here[i].side, here[i].lift]); expect(got.wind).toEqual(wind.map((x) => x || 0)); expect(got.skin).toEqual(skin); expect(skin.length).toBeGreaterThan(100);
  });
  it("blows a bigger wind on the graphics chip, much as WebAssembly does", async () => {
    const n = [48, 32, 30], ball = "(x - 16) ** 2 + (y - 15) ** 2 + (z - 16) ** 2 < 30 ? 1 : 0",
      fill = new Function("n", `const on = new Uint8Array(n[0] * n[1] * n[2]); for (let z = 0, c = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, c++) on[c] = ${ball}; return on;`),
      t = new Tunnel((await kit()).e, { n: n as [number, number, number], h: 1, lo: [0, 0, 0], count: 1, on: fill(n) }, 0.08, 2e-5, 0.12),
      here = t.run(100, 1),
      wind = t.wind(2);
    t.free();
    const got = await js(`const ask = async (what, a, body) => { const r = await fetch('/~/' + what + '?' + a.join(), { method: 'POST', headers: { Bench: '1' }, body }); if (!r.ok) throw new Error(await r.text()); return [...new Float64Array(await r.arrayBuffer())]; }; const n = [${n}], on = new Uint8Array(n[0] * n[1] * n[2]); for (let z = 0, c = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, c++) on[c] = ${ball}; const [id] = await ask('tunnel.new', [...n, 0.08, 2e-5, 0.12, 0, 0], on); const out = { run: await ask('tunnel.run', [id, 100]), wind: await ask('tunnel.wind', [id, 2]) }; await ask('tunnel.free', [id]); return out;`);
    expect(Math.abs((got.run[1] / (0.5 * 0.08 ** 2)) / here.drag - 1)).toBeLessThan(1e-5);
    expect(got.wind).toHaveLength(wind.length);
    expect(Math.max(...got.wind.map((v: number, i: number) => Math.abs(v - wind[i])))).toBeLessThan(1e-4);
  }, 60000);
  it("starts by itself when an AI app asks, once, and only in the top bar", async () => {
    const v = world(), a = client(v.env), b = client(v.env); tidy.push(() => { try { process.kill(Number(readFileSync(join(v.bench, "lock"), "utf8")), "SIGTERM"); } catch { /* It has gone already. */ } }); const from = performance.now(); await Promise.all([a.hello(), b.hello()]); expect(performance.now() - from).toBeLessThan(5000); expect(await a.leave()).toBe(0); expect(await b.leave()).toBe(0);
    const pid = Number(readFileSync(join(v.bench, "lock"), "utf8")); expect(() => process.kill(pid, 0)).not.toThrow(); expect(existsSync(join(v.bench, "window"))).toBe(false); 
    // One that was killed leaves nothing in the way of the next.
    process.kill(pid, "SIGKILL"); await nap(200); const c = client(v.env); await c.hello(); expect(await c.leave()).toBe(0); expect(Number(readFileSync(join(v.bench, "lock"), "utf8"))).not.toBe(pid);
  }, 20000);
});

describe.skipIf(!there)("the app, opened and closed", () => {
  const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } }, free = () => new Promise<number>((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => ok(port)); }); });
  /** The start of a model's file, as far as anybody reads who only wants to know what it is. */
  const gguf = (kind: string) => { const n = (x: number, size: 4 | 8) => { const b = Buffer.alloc(size); b.writeUInt32LE(x); return b; }, t = (s: string) => Buffer.concat([n(s.length, 8), Buffer.from(s)]); return Buffer.concat([Buffer.from("GGUF"), n(3, 4), n(0, 8), n(1, 8), t("general.architecture"), n(8, 4), t(kind), Buffer.alloc(900)]); };
  /** A pretend llama-server that does what version 1.2.0 did when it was tried: nobody answers until the model is loaded, and a page that isn't on its list is turned away. */
  const SERVER = `import { createServer } from "node:http"; import { writeFileSync } from "node:fs"; const a = process.argv.slice(2), at = (k) => a[a.indexOf(k) + 1]; if (a[0] === "--help") { console.log(${JSON.stringify(HELP)}); process.exit(0); } writeFileSync(process.env.HOME + "/started.json", JSON.stringify({ args: a, env: Object.keys(process.env), pid: process.pid })); const pages = at("--cors-origins").split(","); setTimeout(() => createServer((q, r) => { const o = q.headers.origin; if (o && !pages.includes(o)) { r.writeHead(403); return r.end(); } r.writeHead(200, { "Content-Type": "application/json", ...(o ? { "Access-Control-Allow-Origin": o } : {}) }); r.end(JSON.stringify({ data: [{ id: at("-a") }] })); }).listen(+at("--port"), "127.0.0.1"), 400);`;
  it("opens a design that a browser hands it, keeps one copy, and takes nothing else from an address", async () => {
    const v = world(), a = probe(v.env), names = () => (existsSync(join(v.bench, "designs")) ? readdirSync(join(v.bench, "designs")).filter((f) => f.endsWith(".json")).sort() : []), on = (file: string) => JSON.parse(readFileSync(join(v.bench, "designs", file), "utf8")), shows = (name: string) => until(() => a.js(`return (document.querySelector('.bench')?.innerText ?? '').includes(${JSON.stringify(name)}) && !!history.state?.open`)); expect([forApp("https://bench.example/#m=ab-_9"), forApp("https://bench.example/?x#b=ab"), forApp("https://bench.example/")]).toEqual(["bench-design:m=ab-_9", "bench-design:b=ab", null]);
    // It comes while the page is still loading, as it does when the link is what started the app, and later when it's open.
    const g = `${fresh(lamp.name, () => false)}.gadget.json`, link = (l: string) => a.say(`link ${forApp(`${SITE}#${l}`)}`); await link(`m=${encodePlan(zip)}`); await shows("Zip"); await until(() => names().includes("zip.json")); expect(on("zip.json").plan).toEqual(JSON.parse(JSON.stringify(zip))); await link(`c=${encodeChip(core)}`); await shows("Core"); await until(() => names().includes("core.json")); await link(`b=${encodeSpec(lamp)}`); await shows(lamp.name); await until(() => names().includes(g)); expect(on(g).spec).toEqual(lamp);
    await link(`m=${encodePlan(zip)}`); await shows("Zip"); await nap(500); expect(names()).toEqual(["core.json", g, "zip.json"].sort()); const was = await a.js("return location.href + history.state.open"); for (const no of ["bench-design:d=core", "bench-design:m=nonsense-nonsense');alert(1)//", "https://example.com/#m=abcdefghijkl"]) { await a.say(`link ${no}`); await nap(100); expect(await a.js("return location.href + history.state.open"), no).toBe(was); } expect(await a.leave()).toBe(0);
  }, 60000);
  it("starts a model with one button, and takes it along however it goes", async () => {
    const v = world(), port = await free(), env = { ...v.env, BENCH_MODEL_PORTS: `${port},0,0,0` }, on = () => JSON.parse(readFileSync(join(v.home, "started.json"), "utf8")) as { args: string[]; env: string[]; pid: number }; let a = probe(env, ["--quiet"]); await a.say("chose bar"); await a.sees("None yet"); await a.press("Model"); await a.sees("Two things are missing"); expect(await a.words()).toContain("huggingface.co/Nanbeige/Nanbeige4.3-3B"); await a.press("huggingface.co"); await until(() => readFileSync(join(v.bench, "browsed"), "utf8") === "https://huggingface.co/Nanbeige/Nanbeige4.3-3B"); await a.press("Show that folder"); await until(() => existsSync(join(v.bench, "models")));
    writeFileSync(join(v.bench, "models/Nanbeige4.3-3B-Q4_K_M.gguf"), gguf("llama")); writeFileSync(join(v.bench, "models/bge-small.gguf"), gguf("bert")); writeFileSync(join(v.home, "server.mjs"), SERVER); writeFileSync(join(v.bin, "llama-server"), `#!/bin/sh\nexec "${process.execPath}" "${join(v.home, "server.mjs")}" "$@"\n`, { mode: 0o755 }); await a.say("chose panel.hide"); await nap(300); await a.say("chose bar"); await a.sees("Not running"); await a.press("Model"); await a.sees("Start Nanbeige4.3 3B"); expect(await a.words()).not.toMatch(/bge|Another model/); await a.press("Start Nanbeige"); await a.sees("Starting Nanbeige4.3 3B"); await a.sees("Stop it");
    // It's for this Mac and the Bench's own pages only, and it's told nothing about the person's other programs.
    const one = on(), arg = (k: string) => one.args[one.args.indexOf(k) + 1]; expect([arg("--host"), arg("--port"), arg("-m"), arg("-a")]).toEqual(["127.0.0.1", String(port), join(v.bench, "models/Nanbeige4.3-3B-Q4_K_M.gguf"), "Nanbeige4.3-3B-Q4_K_M"]); expect(arg("--cors-origins").split(",").every((o) => /^(app:\/\/localhost|http:\/\/(127\.0\.0\.1|localhost):\d+)$/.test(o)), arg("--cors-origins")).toBe(true); expect(one.env.filter((k) => /BENCH|TOKEN|KEY/.test(k))).toEqual([]); await a.press("Back"); await a.sees("Nanbeige4.3 3B"); await a.press("Model"); await a.press("Stop it"); await until(() => !alive(one.pid)); await a.sees("Start Nanbeige");
    await a.press("Start Nanbeige"); await a.sees("Stop it"); const two = on().pid; expect(two).not.toBe(one.pid); expect(await a.leave()).toBe(0); await until(() => !alive(two), 3000); a = probe(env, ["--quiet"]); await a.say("chose bar"); await a.sees("Not running"); await a.press("Model"); await a.press("Start Nanbeige"); await a.sees("Stop it"); const three = on().pid; a.p.kill("SIGKILL"); await a.gone; await until(() => !alive(three), 3000);
  }, 60000);
  it("asks other apps to add it, opens its page, and starts at login only when told", async () => {
    const v = world(), a = probe({ ...v.env, BENCH_CAN: "claude-desktop,vs-code" }, ["--quiet"]), browsed = () => until(() => { const f = join(v.bench, "browsed"), t = readFileSync(f, "utf8"); rmSync(f); return t; }), to = async (name: string) => { await a.press("AI apps"); await a.press(name); }, home = async () => { while (!(await a.words()).includes("Open the Bench")) await a.press("‹"); }; await a.say("chose bar"); await a.sees("Connect one");
    await to("VS Code"); await a.press("Add it to VS Code"); expect(JSON.parse(decodeURIComponent((await browsed()).split("?")[1]))).toEqual({ name: "bench", command: BIN, args: ["--mcp"] }); await a.sees("VS Code is asking now"); await home(); await to("Cursor"); expect(await a.words()).not.toContain("Add it to"); await home();
    // What Claude is given is a whole bundle, and what's in it starts the Bench's tools.
    await to("Claude Desktop"); await a.press("Add it to Claude Desktop"); const file = await browsed(); expect(file).toBe(join(v.bench, "Bench.mcpb")); const f = unzipSync(new Uint8Array(readFileSync(file))); expect(Object.keys(f).sort()).toEqual(["bench.sh", "manifest.json"]); const m = JSON.parse(Buffer.from(f["manifest.json"]).toString()); writeFileSync(join(v.home, "bench.sh"), f["bench.sh"]); const c = client(v.env, [], [m.server.mcp_config.command, ...m.server.mcp_config.args.map((x: string) => x.replace("${__dirname}", v.home))]); expect((await c.hello()).serverInfo.name).toBeTruthy(); expect((await c.ask("tools/list")).tools.length).toBeGreaterThan(10); await a.sees("Connected now"); expect(await c.leave()).toBe(0); await home();
    // An app that's connected is shown by the name people use for it, and isn't offered as the next thing to do.
    const d = client(v.env); await d.ask("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "claude-ai", version: "0.1.0" } }); await a.sees("Claude Desktop is connected"); await a.press("AI apps"); await until(async () => /Claude Desktop\s+Connected/.test(await a.words())); await a.press("Claude Desktop"); await a.sees("Add it again"); expect(await d.leave()).toBe(0); await a.sees("Add it to Claude Desktop"); await home();
    await a.press("In your browser"); await a.press("Open the page"); expect(await browsed()).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/bench\.html$/); await home(); const set = join(v.bench, "login"); expect(existsSync(set)).toBe(false); await a.press("Settings"); await a.press("Start when I log in"); await until(() => existsSync(set)); await until(() => a.js("return document.querySelector('.d-check input').checked", "panel")); await a.press("Start when I log in"); await until(() => !existsSync(set)); expect(await a.leave()).toBe(0);
  }, 40000);
  it("shows its window when it's opened twice, and asks when the second one is another copy", async () => {
    const v = world(), a = probe(v.env, ["--quiet"]), main = async () => /main=(\w+)/.exec(await a.say("state"))![1], asked = join(v.bench, "asked"); expect(await main()).toBe("none"); await nap(5200); /* For its first five seconds a copy that an AI app started takes this for another AI app. */ expect(await probe(v.env).gone).toBe(0); await until(async () => (await main()) !== "none"); expect(existsSync(asked)).toBe(false);
    const app = join(v.home, "New/Bench.app"), bin = join(app, "Contents/MacOS/Bench"); mkdirSync(join(v.home, "New")); expect(spawnSync("/bin/cp", ["-R", resolve(BIN, "../../.."), app]).status).toBe(0); expect(await probe({ ...v.env, BENCH_NO: "1" }, [], bin).gone).toBe(0); expect(readFileSync(asked, "utf8")).toMatch(/^Use this copy of the Bench instead\? Another one is open already, in .*This one is newer\./); expect(a.p.exitCode).toBeNull();
    // An AI app is never kept waiting by the question, and yes means that the open one leaves tidily and this one takes its place.
    rmSync(asked); const c = client(v.env, [], [bin, "--mcp"]); await c.hello(); expect(await c.leave()).toBe(0); expect(existsSync(asked)).toBe(false); const b = probe(v.env, [], bin); expect(await a.gone).toBe(0); expect(await b.say("state")).toContain("main="); expect(Number(readFileSync(join(v.bench, "lock"), "utf8"))).toBe(b.p.pid); expect(await b.leave()).toBe(0);
  }, 40000);
  it("really puts that question, before the app has got going, and starts properly after it", async () => {
    // The question is transparent here, takes no clicks, and answers itself with the first button, or with the second if BENCH_NO is there.
    const v = world(), a = probe(v.env, ["--quiet"]), app = join(v.home, "New/Bench.app"), bin = join(app, "Contents/MacOS/Bench"), main = async (p: ReturnType<typeof probe>) => /main=(\w+)/.exec(await p.say("state"))![1]; expect(await main(a)).toBe("none"); await nap(5200); mkdirSync(join(v.home, "New")); expect(spawnSync("/bin/cp", ["-R", resolve(BIN, "../../.."), app]).status).toBe(0);
    expect(await probe({ ...v.env, BENCH_ASK: "1", BENCH_NO: "1" }, [], bin).gone).toBe(0); await until(async () => (await main(a)) === "up"); expect(a.p.exitCode).toBeNull();
    const b = probe({ ...v.env, BENCH_ASK: "1" }, [], bin); expect(await a.gone).toBe(0); await until(async () => (await main(b)) === "up"); expect(Number(readFileSync(join(v.bench, "lock"), "utf8"))).toBe(b.p.pid); expect(await b.leave()).toBe(0);
  }, 60000);
  it("fetches a newer version, says so beside the number, and only puts it in after a yes", async () => {
    const v = world(), feed = join(v.home, "feed"), app = join(v.home, "Applications/Bench.app"), bin = join(app, "Contents/MacOS/Bench"), image = join(v.home, "image/Bench.app"), old = join(v.home, "Applications/Bench (before update).app"), log = () => (existsSync(join(v.bench, "log.txt")) ? readFileSync(join(v.bench, "log.txt"), "utf8") : "");
    const run = (cmd: string, ...args: string[]) => { const r = spawnSync(cmd, args, { encoding: "utf8" }); expect(r.status, r.stderr).toBe(0); return r.stdout.trim(); }, version = () => run("/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", "-o", "-", join(app, "Contents/Info.plist"));
    for (const d of ["feed", "Applications", "image"]) mkdirSync(join(v.home, d));
    for (const to of [app, image]) run("/usr/bin/ditto", resolve(BIN, "../../.."), to);
    run("/usr/bin/plutil", "-replace", "CFBundleShortVersionString", "-string", "99.0.0", join(image, "Contents/Info.plist")); run("/usr/bin/codesign", "--force", "--sign", "-", image); run("/usr/bin/hdiutil", "create", "-quiet", "-srcfolder", join(v.home, "image"), join(feed, "new.dmg"));
    writeFileSync(join(feed, "releases.json"), JSON.stringify([{ tag_name: "v99.0.0", draft: false, assets: [{ name: "new.dmg", browser_download_url: `file://${feed}/new.dmg` }] }]));
    const had = version(), env = { ...v.env, BENCH_UPDATES: feed }, badge = "return document.querySelector('.u-ver .u-new')?.textContent ?? ''";
    // Later changes nothing, and the badge stays.
    const a = probe({ ...env, BENCH_NO: "1" }, [], bin); await until(() => log().includes("is ready to install"), 60000); await until(async () => (await a.js(badge)) === "Update available");
    await a.say("chose app.update"); await until(() => existsSync(join(v.bench, "offered"))); await nap(500); expect(version()).toBe(had); await a.leave();
    rmSync(join(v.bench, "log.txt"));
    const b = probe(env, [], bin); await until(() => log().includes("is ready to install"), 60000); b.p.stdin.write("chose app.update\n"); expect(await b.gone).toBe(0); expect(version()).toBe("99.0.0"); expect(existsSync(old)).toBe(true);
    // The old copy goes once the new one has opened.
    const c = probe(v.env, [], bin); await until(() => !existsSync(old)); await c.leave();
  }, 180000);
});
