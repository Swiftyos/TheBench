import { isSearch } from "./research";

// Tool-call protocol for the local model: simple XML-ish blocks that small models can emit reliably.
export type ParsedToolCall = { name: string; args: Record<string, unknown> };
export type ParsedReply = { text: string; calls: ParsedToolCall[]; retry?: boolean };

// Keep protocol fragments out of both live deltas and the final assistant text.
const protocolTag = /<\/?(?:tool(?:_call)?|function|parameter)\b/i;
export function visibleEnd(text: string): number {
  const index = text.search(protocolTag);
  if (index >= 0) return index;
  const tail = text.lastIndexOf("<");
  if (tail < 0) return text.length;
  const prefix = text.slice(tail).toLowerCase();
  return ["tool_call", "function", "parameter"].some(tag =>
    ("<" + tag).startsWith(prefix) || ("</" + tag).startsWith(prefix)) ? tail : text.length;
}

const ALIASES: Record<string, string> = {
  arxiv_search: "search_arxiv", standards_search: "search_standards", search_web: "web_search",
  write: "write_file", create_file: "write_file", save_file: "write_file", writefile: "write_file",
  read: "read_file", readfile: "read_file", open_file: "read_file",
  delete: "delete_file", remove_file: "delete_file", deletefile: "delete_file",
  list: "list_files", listfiles: "list_files", ls: "list_files",
};

function canonical(raw: string): string {
  const n = raw.trim().toLowerCase().replace(/^functions?[.:]/, "").replace(/-/g, "_");
  return ALIASES[n] || n;
}

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? "";
  return out;
}

export function normalizeCall(name: string, attrs: Record<string, string>, body: string): ParsedToolCall {
  const tool = canonical(name);
  const pick = (...keys: string[]) => { for (const k of keys) if (attrs[k] !== undefined && attrs[k] !== "") return attrs[k]; return undefined; };
  const content = body.replace(/^\r?\n/, "").replace(/\s+$/, "");
  if (tool === "write_file") {
    return { name: tool, args: { path: pick("path", "file", "filename", "name")?.trim() || "", content } };
  }
  if (tool === "read_file" || tool === "delete_file") {
    const path = pick("path", "file", "filename") || content.trim();
    return { name: tool, args: { path } };
  }
  if (tool === "list_files" || tool === "workbench_tools") return { name: tool, args: {} };
  if (tool === "run_workbench_tool") {
    const app = pick("app", "tool", "id") || "";
    let args: string[] = [];
    const rawArgs = pick("args");
    if (rawArgs) {
      try {
        const parsed = JSON.parse(rawArgs);
        if (Array.isArray(parsed)) args = parsed.map(String);
      } catch {
        args = rawArgs.split(/\s+/).filter(Boolean);
      }
    }
    const rawFiles = pick("files");
    const files = rawFiles ? rawFiles.split(",").map(s => s.trim()).filter(Boolean) : undefined;
    return { name: tool, args: files ? { app, args, files } : { app, args } };
  }
  if (isSearch(tool)) return { name: tool, args: { query: pick("query", "q") || content.trim() } };
  return { name: tool, args: { ...attrs } };
}

/** Extract tool blocks (and any stray prose) from a model reply. Tolerates an unclosed final block. */
export function parseToolBlocks(input: string): ParsedReply {
  let raw = String(input ?? "").replace(/\r/g, "");
  const calls: ParsedToolCall[] = [];
  let text = "";
  let i = 0;
  while (i < raw.length) {
    const start = raw.slice(i).search(/<tool(?:_call)?\b/i);
    if (start < 0) { text += raw.slice(i); break; }
    text += raw.slice(i, i + start);
    const openStart = i + start;
    const openEnd = raw.indexOf(">", openStart);
    if (openEnd < 0) break;
    if (/^<tool_call\s*>$/i.test(raw.slice(openStart, openEnd + 1))) {
      const close = raw.toLowerCase().indexOf("</tool_call>", openEnd + 1);
      if (close < 0) break;
      const block = raw.slice(openEnd + 1, close).trim();
      i = close + "</tool_call>".length;
      const fn = block.match(/^<function=([\w.-]+)>([\s\S]*?)<\/function>$/i);
      if (fn) {
        const params: Record<string, string> = Object.create(null);
        for (const p of fn[2].matchAll(/<parameter=([\w-]+)>([\s\S]*?)<\/parameter>/gi)) {
          params[p[1]] = p[2].trim();
        }
        calls.push(normalizeCall(fn[1], params, params.content ?? ""));
      } else if (block.startsWith("{") && block.endsWith("}")) {
        // Leave wrapped JSON to the existing fallback below.
        text += block;
      }
      continue;
    }
    let attrsRaw = raw.slice(openStart + 5, openEnd);
    const selfClosing = /\/\s*$/.test(attrsRaw);
    if (selfClosing) attrsRaw = attrsRaw.replace(/\/\s*$/, "");
    const attrs = parseAttrs(attrsRaw);
    // <tool name="..."> carries the tool name; <tool tool="..." name="..."> keeps name as an argument.
    const name = attrs.tool || attrs.name || "";
    delete attrs.tool;
    if (attrs.name !== undefined && attrs.name === name) delete attrs.name;
    if (selfClosing) {
      if (name) calls.push(normalizeCall(name, attrs, ""));
      i = openEnd + 1;
      continue;
    }
    const close = raw.toLowerCase().indexOf("</tool>", openEnd + 1);
    let body: string;
    if (close < 0) { body = raw.slice(openEnd + 1); i = raw.length; }
    else { body = raw.slice(openEnd + 1, close); i = close + 7; }
    if (name) calls.push(normalizeCall(name, attrs, body));
  }
  raw = text;
  if (!calls.length) {
    // Fallback: a JSON object {"name": "...", "arguments": {...}} somewhere in the reply.
    const first = raw.indexOf("{"), last = raw.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        const obj = JSON.parse(raw.slice(first, last + 1));
        const name = obj.name ?? obj.tool;
        const args = obj.arguments ?? obj.args ?? obj.parameters ?? {};
        if (typeof name === "string" && args && typeof args === "object" && !Array.isArray(args)) {
          const normalized = normalizeCall(name, Object.fromEntries(Object.entries(args).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])), "");
          const merged = tool8(normalized.name) ? { ...normalized, args: { ...normalized.args, ...args } } : { name: normalized.name, args };
          calls.push(merged as ParsedToolCall);
          raw = raw.slice(0, first) + raw.slice(last + 1);
        }
      } catch { /* not JSON */ }
    }
  }
  // Strip code-fence lines left around a tool-only reply.
  const cleaned = raw.replace(/^\s*```[\w-]*\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: cleaned, calls };
}

function tool8(name: string): boolean {
  return isSearch(name) || ["write_file", "read_file", "delete_file", "list_files"].includes(name);
}

/** Only a complete, standalone command can change the user's artifacts. */
export function parseAgentReply(input: string): ParsedReply {
  const parsed = parseToolBlocks(input);
  const mutation = parsed.calls.find(call => call.name === "write_file" || call.name === "delete_file");
  if (!mutation) {
    if (!parsed.calls.length && protocolTag.test(input)) return { text: "", calls: [], retry: true };
    if (protocolTag.test(parsed.text)) parsed.text = parsed.text.slice(0, visibleEnd(parsed.text)).trim();
    return parsed;
  }
  const raw = input.trim();
  const xml = /^<tool\s[^>]*>/i.test(raw) && /<\/tool>$/i.test(raw) && raw.indexOf("</tool>") === raw.length - 7;
  const json = raw.startsWith("{") && raw.endsWith("}");
  if (parsed.calls.length !== 1 || parsed.text || (!xml && !json) || !mutation.args.path ||
      (mutation.name === "write_file" && !mutation.args.content)) {
    // Never promote a mixed example or incomplete command to a file operation.
    const prose = parsed.text.slice(0, visibleEnd(parsed.text)).trim();
    if (prose) return { text: prose, calls: [] };
    return { text: "", calls: [], retry: true };
  }
  return parsed;
}

/** Render a tool call back into the block format, for assistant history shown to the model. */
export function serializeToolCall(name: string, args: Record<string, unknown>): string {
  const a = args || {};
  const esc = (v: unknown) => String(v ?? "").replace(/"/g, "&quot;");
  if (name === "write_file") return `<tool name="write_file" path="${esc(a.path)}">\n${String(a.content ?? "")}\n</tool>`;
  if (isSearch(name)) return `<tool name="${name}" query="${esc(a.query)}"></tool>`;
  if (name === "read_file" || name === "delete_file") return `<tool name="${name}" path="${esc(a.path)}"></tool>`;
  return `<tool name="${name}"></tool>`;
}
