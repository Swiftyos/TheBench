import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "@earendil-works/pi-agent-core";
import { createDesignAgent } from "../src/agent/agent";
import { createWorkspace, workspace } from "../src/agent/workspace";
import type { ChatTurn, LocalModelClient } from "../src/lib/localModel";

/** A scripted stand-in for the worker-backed local model. */
function fakeModel(replies: string[]) {
  const seen: ChatTurn[][] = [];
  const client = {
    ready: true,
    async stream(_type: string, messages: ChatTurn[], handlers: { onChunk?: (delta: string) => void }) {
      seen.push(messages);
      const reply = replies.shift() ?? "All done.";
      for (let i = 0; i < reply.length; i += 17) handlers.onChunk?.(reply.slice(i, i + 17));
      return reply;
    },
  } as unknown as LocalModelClient;
  return { client, seen };
}

describe("pi Agent wired to the local model", () => {
  beforeEach(async () => { await workspace.clear(); });

  it("uses Pi research results before saving a page", async () => {
    const { client, seen } = fakeModel(['<tool name="web_search" query="solar power"></tool>', "Solar\nCells: Convert sunlight to electricity [1]."]);
    const approve = vi.fn(async () => true);
    vi.stubGlobal("fetch", async () => Response.json({ query: { search: [{ title: "Solar energy", pageid: 42, snippet: "Sun power" }] } }));
    try {
      const design = createDesignAgent(client, workspace, "Roof prototype", [], approve);
      design.beginPrompt();
      const tools: string[] = [];
      design.agent.subscribe(e => { if (e.type === "tool_execution_start") tools.push(e.toolName); });
      await design.agent.prompt("Can you make an HTML page about solar cells using online sources?");
      expect(approve).toHaveBeenCalledOnce();
      expect(tools).toEqual(["web_search", "write_file"]);
      expect(seen[1][0].content).toContain("Roof prototype");
      expect(seen[1].at(-1)?.content).toContain("Sun power");
      expect((await workspace.read("page.html"))?.content).toContain("electricity [1]");
    } finally { vi.unstubAllGlobals(); }
  });

  it("does not invent a researched page after a declined search", async () => {
    const { client } = fakeModel(['<tool name="web_search" query="solar panels"></tool>']);
    const approve = vi.fn(async () => false);
    const { agent } = createDesignAgent(client, workspace, "", [], approve);
    await agent.prompt("Search the web for solar panels and create an HTML page");
    expect(approve).toHaveBeenCalledOnce();
    expect(await workspace.list()).toEqual([]);
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [expect.objectContaining({ text: expect.stringContaining("offline") })] });
  });

  it("converts a prior answer without a second inference or overwrite", async () => {
    await workspace.write("page.html", "Keep");
    const { client, seen } = fakeModel(["Drive belts transfer torque between shafts."]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Explain belts");
    await agent.prompt("Save that as HTML");
    expect(seen).toHaveLength(1);
    expect((await workspace.read("page-2.html"))?.content).toContain("transfer torque");
    expect((await workspace.read("page.html"))?.content).toBe("Keep");
  });

  it("expands an outline one section at a time", async () => {
    const { client, seen } = fakeModel(["Drives\n1. Belts\n2. Gears", "Belts need tension.", "Gears need clearance."]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Build a web page comparing drives");
    expect(seen).toHaveLength(3);
    expect((await workspace.read("comparison.html"))?.content).toContain("Gears need clearance.");
  });

  it("requests online research rather than starting an unsolicited brief", async () => {
    const { client, seen } = fakeModel([]);
    const approve = vi.fn(async () => false);
    const { agent } = createDesignAgent(client, workspace, "", [], approve);
    await agent.prompt("Can you find the recommended engineering process online and what artifacts to produce");
    expect(approve).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(0);
    expect(await workspace.list()).toEqual([]);
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [expect.objectContaining({ text: expect.stringContaining("No online sources") })] });
  });

  it("saves only a finished draft and does not overwrite it", async () => {
    const { client, seen } = fakeModel(["I will create it.", "# Test brief\n\nTBD: load.\nEND"]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Create a Markdown concept brief in brief.md. Separate known requirements from open questions.");
    await agent.prompt("Draft a document in brief.md");
    expect((await workspace.read("brief.md"))?.content).toBe("# Test brief\n\nTBD: load.");
    expect(seen).toHaveLength(2);
  });

  it("never confirms a failed save", async () => {
    const { client } = fakeModel(["# Test brief\n\nTBD: load.\nEND"]);
    const ws = createWorkspace("fail");
    vi.spyOn(ws, "write").mockRejectedValue(new Error("Quota exceeded"));
    const { agent } = createDesignAgent(client, ws);
    await agent.prompt("Create brief.md");
    expect(agent.state.messages.at(-1)).toMatchObject({ stopReason: "error", errorMessage: expect.stringContaining("Could not verify") });
    expect(await ws.list()).toEqual([]);
  });

  it("saves the reported engineering process request without relying on Omni commands", async () => {
    const { client, seen } = fakeModel(["I'll create the brief first."]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Create a static HTML comparison of the design options in concepts.html, with inline CSS.Explaining the engineering process");
    const file = await workspace.read("concepts.html");
    expect(file?.content).toContain("Verify and validate");
    expect(file?.content).toContain("<style>");
    expect(seen).toHaveLength(0);
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [expect.objectContaining({ text: expect.stringContaining("Saved concepts.html") })] });
  });

  it("retries a promise, escapes structured content and refuses to overwrite the result", async () => {
    const { client, seen } = fakeModel(["I will make it.", "Drives\nBelt | Easy & quiet\nGear | Clearance < 2 mm\nEND"]);
    const { agent } = createDesignAgent(client);
    const ask = "Create a static HTML comparison of drives in options.html, with inline CSS.";
    await agent.prompt(ask);
    expect((await workspace.read("options.html"))?.content).toContain("Clearance &lt; 2 mm");
    await agent.prompt(ask);
    expect(seen).toHaveLength(2);
  });

  it("executes streamed function tags to list and read files", async () => {
    await workspace.write("brief.md", "Design goals");
    const { client, seen } = fakeModel([
      "Let me load it. <tool_call> <function=list_files> </function> </tool_call>",
      "Reading it.<tool_call> <function=read_file> <parameter=path> brief.md </parameter> </function> </tool_call>",
      "Done.",
    ]);
    const { agent } = createDesignAgent(client);
    let visible = "";
    agent.subscribe(e => {
      if (e.type === "message_update" && e.assistantMessageEvent.type === "text_delta") visible += e.assistantMessageEvent.delta;
    });
    await agent.prompt("List files and read brief.md.");
    expect(visible).toBe("Let me load it. Reading it.Done.");
    expect(seen[1].at(-1)?.content).toContain('<tool_result name="list_files">');
    expect(seen[2].at(-1)?.content).toContain("FILE: brief.md");
  });

  it("retries stray closing tags without displaying them and saves a complete HTML reply", async () => {
    const html = "<html><style>body{color:navy}</style><body>Concepts</body></html>";
    const { client, seen } = fakeModel([
      "Let me start.\n\n" + "</tool>\n\n".repeat(6),
      '<tool name="write_file" path="concepts.html">' + html + '</tool>',
      "Saved concepts.html.",
    ]);
    const { agent } = createDesignAgent(client);
    let visible = "";
    agent.subscribe(e => {
      if (e.type === "message_update" && e.assistantMessageEvent.type === "text_delta") visible += e.assistantMessageEvent.delta;
    });
    await agent.prompt("Create concepts.html with inline CSS.");
    expect(visible).not.toContain("<");
    expect(seen).toHaveLength(2); // Pi confirms the verified save, not the model.
    expect((await workspace.read("concepts.html"))?.content).toBe(html);
  });

  it("stops after one failed format retry without creating a file", async () => {
    const { client, seen } = fakeModel(["</tool>", "</tool_call>"]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Create concepts.html");
    expect(seen).toHaveLength(2);
    expect(agent.state.messages.at(-1)).toMatchObject({ stopReason: "error", errorMessage: expect.stringContaining("after retrying") });
    expect(await workspace.list()).toEqual([]);
  });

  it("lists files, writes an artifact into the workspace and reports tool events", async () => {
    const { client, seen } = fakeModel([
      '<tool name="list_files"></tool>',
      '<tool name="write_file" path="brief.md">\n# Concept brief\n\nA desk water reminder.\n</tool>',
      "Saved brief.md. What is the one job it must do well?",
    ]);
    const { agent } = createDesignAgent(client);
    const events: string[] = [];
    const toolEnds: { toolName: string; isError: boolean }[] = [];
    agent.subscribe((event: AgentEvent) => {
      events.push(event.type);
      if (event.type === "tool_execution_end") toolEnds.push({ toolName: event.toolName, isError: event.isError });
    });

    await agent.prompt("List the files, then save a concept brief for a desk water reminder.");

    expect(toolEnds).toEqual([
      { toolName: "list_files", isError: false },
      { toolName: "write_file", isError: false },
    ]);
    expect(events).toContain("agent_end");
    expect((await workspace.read("brief.md"))?.content).toBe("# Concept brief\n\nA desk water reminder.");
    expect(seen).toHaveLength(3);

    // First call: system prompt + user turn.
    expect(seen[0][0].role).toBe("system");
    expect(seen[0][0].content).toContain("WORKSPACE FILES NOW: (empty)");
    expect(seen[0][1]).toEqual({ role: "user", content: "List the files, then save a concept brief for a desk water reminder." });

    // Second call: the file list came back as a tool result.
    const toolResult = seen[1].at(-1)!;
    expect(toolResult.role).toBe("user");
    expect(toolResult.content).toContain('<tool_result name="list_files">');

    // Third call: the model sees the write_file call it made, the result and the new workspace file.
    expect(seen[2].at(-2)!.content).toContain('<tool name="write_file" path="brief.md">');
    expect(seen[2][0].content).toContain("WORKSPACE FILES NOW: brief.md");

    const final = agent.state.messages.at(-1) as { role: string; stopReason?: string };
    expect(final.role).toBe("assistant");
    expect(final.stopReason).toBe("stop");
  });

  it("does not execute examples or truncated writes", async () => {
    const { client } = fakeModel([
      '<tool name="write_file" path="brief.md">Original</tool>',
      'Example: <tool name="delete_file" path="brief.md"></tool>',
      '<tool name="write_file" path="brief.md">Cut off',
    ]);
    const { agent } = createDesignAgent(client);
    await agent.prompt("Write a brief");
    await agent.prompt("Revise it");
    expect((await workspace.read("brief.md"))?.content).toBe("Original");
  });

  it("uses only the selected robotics project and keeps other projects untouched", async () => {
    const project = createWorkspace("arm");
    const { client, seen } = fakeModel(['<tool name="write_file" path="arm.html"><h1>Arm</h1></tool>', "Saved."]);
    const design = createDesignAgent(client, project, "Robotics · 100 g payload");
    design.beginPrompt();
    await design.agent.prompt("Compare options");
    expect(seen[0][0].content).toContain("100 g payload");
    expect(seen[1][0].content).toContain("WORKSPACE FILES NOW: arm.html");
    expect((await project.read("arm.html"))?.content).toBe("<h1>Arm</h1>");
    expect(await workspace.list()).toEqual([]);
  });

  it("requests consent for an arXiv search and returns numbered preprints to Pi", async () => {
    let decide!: (value: boolean) => void;
    const approve = vi.fn(() => new Promise<boolean>(resolve => { decide = resolve; }));
    const fetch = vi.fn().mockResolvedValue(Response.json({ results: [{ title: "Grippers",
      locations: [{ landing_page_url: "http://arxiv.org/abs/2203.03254" }], abstract_inverted_index: { robotics: [1], Soft: [0] } }] }));
    vi.stubGlobal("fetch", fetch);
    try {
      const { client, seen } = fakeModel(['<tool name="search_arxiv" query="soft robotics"></tool>', "Found [1]."]);
      const run = createDesignAgent(client, workspace, "", [], approve).agent.prompt("Find a paper");
      await vi.waitFor(() => expect(approve).toHaveBeenCalledWith(expect.stringContaining("OpenAlex"), "soft robotics", expect.anything(), undefined));
      expect(fetch).not.toHaveBeenCalled();
      decide(true);
      await run;
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(seen[1].at(-1)?.content).toContain("[1] Grippers — arXiv preprint · Soft robotics (https://arxiv.org/abs/2203.03254)");
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([undefined, async () => false])("declines network access without consent (%s)", async approve => {
    const { client, seen } = fakeModel(['<tool name="web_search" query="motor efficiency"></tool>', "Offline."]);
    await createDesignAgent(client, workspace, "", [], approve).agent.prompt("Research motors");
    expect(seen[1].at(-1)?.content).toContain("Search declined");
  });

  it("reports a failed tool to the model instead of crashing", async () => {
    const { client, seen } = fakeModel([
      '<tool name="read_file" path="missing.md"></tool>',
      "Sorry, I could not find that file.",
    ]);
    const { agent } = createDesignAgent(client);
    const toolEnds: boolean[] = [];
    agent.subscribe((event: AgentEvent) => { if (event.type === "tool_execution_end") toolEnds.push(event.isError); });
    await agent.prompt("Read missing.md");
    expect(toolEnds).toEqual([true]);
    expect(seen[1].at(-1)!.content).toContain("No file");
  });

  it("suppresses successful repeat reads only within the current request", async () => {
    const list = '<tool name="list_files"></tool>';
    const { client, seen } = fakeModel([list, list, "Empty.", list, "Still empty."]);
    const { agent } = createDesignAgent(client);
    let reads = 0;
    agent.subscribe(e => { if (e.type === "tool_execution_start") reads++; });
    await agent.prompt("List files");
    expect(reads).toBe(1);
    expect(seen[2].at(-1)?.content).toContain("already received");
    await agent.prompt("Check again");
    expect(reads).toBe(2);
  });

  it("stops a runaway tool loop after the turn limit", async () => {
    const replies = Array.from({ length: 30 }, () => '<tool name="list_files"></tool>');
    const { client } = fakeModel(replies);
    const { agent } = createDesignAgent(client);
    let turns = 0;
    agent.subscribe((event: AgentEvent) => { if (event.type === "turn_start") turns++; });
    await agent.prompt("loop forever");
    expect(turns).toBeLessThanOrEqual(11);
  });
});


it('logs repeated search calls and declines without printing the query', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const call = '<tool name="web_search" query="private-query"></tool>';
    const { client } = fakeModel([call, call, 'Offline.']);
    const approve = vi.fn(async () => false);
    await createDesignAgent(client, workspace, '', [], approve).agent.prompt('Research');
    expect(approve).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('[Pal] Repeated search', expect.objectContaining({ tool: 'web_search', previousCallId: expect.any(String) }));
    expect(warn).toHaveBeenCalledWith('[Pal] Tool not run', expect.objectContaining({ message: expect.stringContaining('Search declined') }));
    expect(JSON.stringify(warn.mock.calls)).not.toContain('private-query');
  } finally { warn.mockRestore(); }
});

it('logs stream failure details without credentials or the prompt', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const client = { stream: async () => { throw Error('Failure Bearer private-key https://host/?token=private-token'); } } as unknown as LocalModelClient;
    await createDesignAgent(client, workspace).agent.prompt('private-request');
    expect(log).toHaveBeenCalledWith('[Pal] Stream failed', expect.objectContaining({ message: 'Failure [credential] [URL]', stack: expect.any(String) }));
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-');
  } finally { log.mockRestore(); }
});


it('runs a repeated Pi search once per request, including duplicates in one reply', async () => {
  const query = 'Raspberry Pi 4 Model B connector height mounting hole position heat output datasheet';
  const search = (q: string) => '<tool name="web_search" query="' + q + '"></tool>';
  const call = search(query);
  const approve = vi.fn(async () => true);
  const fetch = vi.fn(async () => Response.json({ results: [], query: { search: [{ title: 'Unrelated', pageid: 42, snippet: 'Unrelated paper' }] }, message: { items: [] } }));
  vi.stubGlobal('fetch', fetch);
  try {
    const { client, seen } = fakeModel([call + call, search(query.toUpperCase().replaceAll(' ', '  ')), call, call, 'Done.']);
    const { agent } = createDesignAgent(client, workspace, '', [], approve);
    await agent.prompt('try agai');
    expect(approve).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    // Unrelated results must never be sent back to the model for synthesis.
    expect(seen).toHaveLength(1);
    expect(agent.state.messages.at(-1)).toMatchObject({ stopReason: 'stop', content: [{ type: 'text', text: expect.stringContaining('couldn’t verify') }] });
    await agent.prompt('Please search again');
    expect(approve).toHaveBeenCalledTimes(2);
  } finally { vi.unstubAllGlobals(); }
});


it('recovers a brief review on retry, forces approval and never saves candidate values', async () => {
  const ws = createWorkspace('review');
  const content = '# Acme X2 case\n\n## Design boundaries\n\n**Connector height** — TBD\n\n**Budget** — TBD';
  await ws.write('brief.md', content);
  const { client } = fakeModel(['ASK', 'Acme X2', 'Invented X9']);
  const approve = vi.fn(async () => true);
  const fetch = vi.fn(async () => Response.json({ results: [{ title: 'Acme X2 connector height datasheet', url: 'https://acme.com/x2.pdf', description: 'height 6 mm' }], query: { search: [] }, message: { items: [] } }));
  vi.stubGlobal('fetch', fetch);
  try {
    const { agent } = createDesignAgent(client, ws, '', [], approve);
    await agent.prompt('@brief.md Can we update the TBDs');
    await agent.prompt('try again');
    expect(approve).toHaveBeenCalledWith(expect.any(String), 'Acme X2 Connector height specifications', expect.anything(), true);
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [{ text: expect.stringContaining('not verified specifications') }] });
    await agent.prompt('try agai');
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [{ text: expect.stringContaining('No changes to brief.md') }] });
    expect(approve).toHaveBeenCalledTimes(1);
    expect((await ws.read('brief.md'))?.content).toBe(content);
  } finally { vi.unstubAllGlobals(); }
});

it('caps distinct searches at two and never runs a tool from the final synthesis', async () => {
  const ws = createWorkspace('bounded');
  const approve = vi.fn(async () => true);
  const calls = ['motor torque', 'motor power', 'motor efficiency'].map(query => '<tool name="web_search" query="' + query + '"></tool>');
  const { client } = fakeModel([...calls, '<tool name="write_file" path="fiction.md"># Fiction</tool>']);
  vi.stubGlobal('fetch', async () => Response.json({ results: [], query: { search: [{ title: 'motor torque power', pageid: 42, snippet: 'motor efficiency' }] }, message: { items: [] } }));
  try {
    const { agent } = createDesignAgent(client, ws, '', [], approve);
    await agent.prompt('Research motors');
    expect(approve).toHaveBeenCalledTimes(2);
    expect(await ws.list()).toEqual([]);
    expect(agent.state.messages.at(-1)).toMatchObject({ stopReason: 'stop' });
  } finally { vi.unstubAllGlobals(); }
});
