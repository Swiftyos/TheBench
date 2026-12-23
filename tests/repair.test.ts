import { describe, expect, it } from "vitest";
import { repairReply } from "../src/agent/repair";

describe("read-only response repair", () => {
  it("recovers a bare function for a workspace read", () => {
    const reply = repairReply("<function=read_file><parameter=path>brief.md</parameter></function>");
    expect(reply.calls).toEqual([{ name: "read_file", args: { path: "brief.md" } }]);
  });

  it("merges equivalent workspace reads without changing prose", () => {
    const reply = repairReply('Reading. <tool name="read_file" path="brief.md"/><tool name="read_file" file="brief.md"/>');
    expect(reply.text).toBe("Reading.");
    expect(reply.calls).toEqual([{ name: "read_file", args: { path: "brief.md" } }]);
  });

  it.each([
    '<function=delete_file><parameter=path>notes.md</parameter></function>',
    '<function=write_file><parameter=path>notes.md</parameter><parameter=content>new</parameter></function>',
    '<function=web_search><parameter=query>example</parameter></function>',
    'Example: <tool name="delete_file" path="notes.md"></tool>',
  ])("does not infer actions from %s", raw => {
    expect(repairReply(raw).calls).toEqual([]);
  });
});
