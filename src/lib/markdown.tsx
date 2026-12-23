import React from "react";

export type Inline =
  | string
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; lang: string; text: string }
  | { type: "list"; ordered: boolean; start: number; items: string[] }
  | { type: "quote"; text: string }
  | { type: "table"; header: string[]; rows: string[][] };

const INLINE = /\x60([^\x60\n]+)\x60|\*\*(?=\S)([\s\S]*?\S)\*\*|\*(?=[^\s*])([^*\n]*[^\s*])\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let end = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > end) out.push(text.slice(end, m.index));
    end = m.index! + m[0].length;
    if (m[1]) out.push({ type: "code", text: m[1] });
    else if (m[2] || m[3]) out.push({ type: m[2] ? "strong" : "em", children: parseInline(m[2] || m[3]) });
    else out.push({ type: "link", href: m[5], children: parseInline(m[4]) });
  }
  if (end < text.length) out.push(text.slice(end));
  return out;
}

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
}

const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

export function parseMarkdown(source: string): Block[] {
  const lines = String(source ?? "").replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  const isBlockStart = (line: string) => /^\s*(\x60\x60\x60|#{1,6}\s|[-*+]\s|\d+[.)]\s|>)/.test(line);
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    let m: RegExpMatchArray | null;
    if (!line.trim()) { i++; continue; }
    if (/^\s*\x60\x60\x60/.test(line)) {
      const lang = line.trim().replace(/^\x60\x60\x60/, "").trim();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*\x60\x60\x60/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      blocks.push({ type: "code", lang, text: code.join("\n") });
    } else if ((m = line.match(/^\s*(#{1,6})\s+(.*)/))) {
      blocks.push({ type: "heading", level: m[1].length, text: m[2].trim() });
      i++;
    } else if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].trim() && lines[i].includes("|"); i++) rows.push(splitRow(lines[i]));
      blocks.push({ type: "table", header, rows });
    } else if ((m = line.match(/^\s*([-*+]|\d+[.)])\s+/))) {
      const ordered = /\d/.test(m[1]);
      const item = ordered ? /^\s*\d+[.)]\s+(.*)/ : /^\s*[-*+]\s+(.*)/;
      const items: string[] = [];
      for (; i < lines.length && (m = lines[i].match(item)); i++) items.push(m[1]);
      blocks.push({ type: "list", ordered, start: ordered ? parseInt(m ? m[1] : "1", 10) || 1 : 1, items });
    } else if (/^\s*>/.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]); i++) quoted.push(lines[i].replace(/^\s*>\s?/, ""));
      blocks.push({ type: "quote", text: quoted.join("\n") });
    } else {
      const text = [line];
      for (i++; i < lines.length && lines[i].trim() && !isBlockStart(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])); i++) text.push(lines[i]);
      blocks.push({ type: "paragraph", text: text.join("\n") });
    }
  }
  return blocks;
}

function renderInline(nodes: Inline[], key = "i"): React.ReactNode[] {
  return nodes.map((n, idx) => {
    const k = key + "-" + idx;
    if (typeof n === "string") return n;
    if (n.type === "code") return <code key={k}>{n.text}</code>;
    if (n.type === "strong") return <strong key={k}>{renderInline(n.children, k)}</strong>;
    if (n.type === "em") return <em key={k}>{renderInline(n.children, k)}</em>;
    return <a key={k} href={n.href} target="_blank" rel="noopener noreferrer">{renderInline(n.children, k)}</a>;
  });
}

export function renderInlineText(text: string): React.ReactNode {
  return renderInline(parseInline(text));
}

export function Markdown({ source }: { source: string }) {
  const blocks = parseMarkdown(source);
  return (
    <>
      {blocks.map((b, i) => {
        const k = "b" + i;
        if (b.type === "heading") {
          const Tag = ("h" + Math.min(6, b.level + 2)) as "h4";
          return <Tag key={k}>{renderInlineText(b.text)}</Tag>;
        }
        if (b.type === "paragraph") return <p key={k}>{renderInlineText(b.text)}</p>;
        if (b.type === "code") return <pre key={k}><code className={b.lang ? "language-" + b.lang : undefined}>{b.text}</code></pre>;
        if (b.type === "list") {
          const Tag = b.ordered ? "ol" : "ul";
          return <Tag key={k} start={b.ordered ? b.start : undefined}>{b.items.map((it, j) => <li key={j}>{renderInlineText(it)}</li>)}</Tag>;
        }
        if (b.type === "quote") return <blockquote key={k}>{renderInlineText(b.text)}</blockquote>;
        return (
          <div className="table-scroll" key={k}>
            <table>
              <thead><tr>{b.header.map((h, j) => <th key={j}>{renderInlineText(h)}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, l) => <td key={l}>{renderInlineText(c)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}

/** Parse a CSV file (quoted fields, embedded newlines/commas) into rows. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const src = String(text ?? "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
