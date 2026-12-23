import { parseAgentReply, type ParsedReply, type ParsedToolCall } from "./protocol";

// Only local, read-only operations can be reconstructed or coalesced.
const reads = new Set(["list_files", "read_file"]);
export function readKey({ name, args }: ParsedToolCall): string | undefined {
  if (!reads.has(name)) return;
  return JSON.stringify([name, args.path]);
}

/** Never rewrite input and reparse it as a mutation. Only accept known read shapes. */
export function repairReply(raw: string, completed = new Set<string>()): ParsedReply & { repeated?: boolean } {
  let parsed = parseAgentReply(raw);
  if (parsed.retry) {
    if (/^<function=[\w.-]+>[\s\S]*<\/function>$/i.test(raw.trim())) {
      const wrapped = parseAgentReply("<tool_call>" + raw.trim() + "</tool_call>");
      if (wrapped.calls.length === 1 && reads.has(wrapped.calls[0].name)) parsed = wrapped;
    }
  }
  if (!parsed.calls.length) return parsed;
  const seen = new Set(completed);
  const calls: ParsedToolCall[] = [];
  for (const call of parsed.calls) {
    const key = readKey(call);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    calls.push(call);
  }
  if (!calls.length) return { text: "", calls, retry: true, repeated: true };
  return { ...parsed, calls };
}
