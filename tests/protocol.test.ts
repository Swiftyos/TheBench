import { describe, expect, it } from "vitest";
import { parseToolBlocks, serializeToolCall } from "../src/agent/protocol";

describe("parseToolBlocks", () => {
  it("splits prose from a write_file block and trims the body", () => {
    const reply = 'Here is your brief.nd<tool name="write_file" path="brief.md">\n# Brief\n\nGoal: water reminder\n</tool>';
    const parsed = parseToolBlocks(reply);
    expect(parsed.text).toBe("Here is your brief.nd");
    expect(parsed.calls).toEqual([{ name: "write_file", args: { path: "brief.md", content: "# Brief\n\nGoal: water reminder" } }]);
  });

  it("parses self-closing tool tags with single or double quotes", () => {
    const parsed = parseToolBlocks(`<tool name='read_file' path='brief.md'/><tool name="list_files"></tool>`);
    expect(parsed.calls).toEqual([
      { name: "read_file", args: { path: "brief.md" } },
      { name: "list_files", args: {} },
    ]);
    expect(parsed.text).toBe("");
  });

  it("handles aliases, attribute aliases and an unclosed final block", () => {
    const parsed = parseToolBlocks('<tool name="list"></tool>\n<tool name="write" file="trade-study.csv">\noption,score\nA,3');
    expect(parsed.calls[0]).toEqual({ name: "list_files", args: {} });
    expect(parsed.calls[1]).toEqual({ name: "write_file", args: { path: "trade-study.csv", content: "option,score\nA,3" } });
  });

  it("strips a code fence around a tool-only reply and falls back to JSON calls", () => {
    expect(parseToolBlocks('```xml\n<tool name="list_files"></tool>\n```')).toEqual({ text: "", calls: [{ name: "list_files", args: {} }] });
    const json = parseToolBlocks('Sure. {"name": "write_file", "arguments": {"path": "notes.md", "content": "hi"}}');
    expect(json.calls).toEqual([{ name: "write_file", args: { path: "notes.md", content: "hi" } }]);
    expect(json.text).toBe("Sure.");
  });

  it("keeps unknown tools and ignores plain prose", () => {
    expect(parseToolBlocks("What size should it be?")).toEqual({ text: "What size should it be?", calls: [] });
    expect(parseToolBlocks('<tool name="browse" url="x"></tool>').calls[0].name).toBe("browse");
  });

  it("round-trips through serializeToolCall", () => {
    const block = serializeToolCall("write_file", { path: "a.md", content: "line 1\nline 2" });
    expect(parseToolBlocks(block).calls).toEqual([{ name: "write_file", args: { path: "a.md", content: "line 1\nline 2" } }]);
    expect(parseToolBlocks(serializeToolCall("read_file", { path: "bom.csv" })).calls[0]).toEqual({ name: "read_file", args: { path: "bom.csv" } });
  });
});
