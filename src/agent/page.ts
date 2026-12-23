import { validateArtifact } from "./validate";

// Only an explicit creation/conversion request can enter the file-writing path.
export function pagePlan(request: string) {
  const action = request.trim().replace(/^(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d like| want) you to )/i, "");
  const intent = action.replace(/^(?:search the web|research|look up|use (?:engineering|robot)-[\w-]+)\b.*?\b(?:and|then|to)\s+(?=(?:create|make|build|write|save|generate)\b)/i, "");
  if (!/^(create|make|generate|build|write|draft|save|export|turn|convert|render|design|produce|put)\b/i.test(intent)) return;
  if (/\b(?:do not|don't|without saving|instead of|not as|how to|not an?)\b/i.test(action)) return;
  const names = [...action.matchAll(/(?:^|\s|["'\x60])([\w-]+(?:\.[\w-]+)*\.html?)\b(?=$|[\s,.?!;:"'\x60])/gi)];
  if ((action.match(/\.html?\b/gi) ?? []).length !== names.length || names.length > 1) return;
  if (names.length && /\b(?:from|using|read|based on)\s*["'\x60]?$/i.test(action.slice(0, names[0].index))) return;
  if (!names.length && !/\b(?:html(?:5)?|web\s?page)\b/i.test(action)) return;
  if (!names.length && /\b(?:html (?:code|tags?|syntax|tutorial)|about html|\.md\b|\.csv\b)/i.test(action)) return;
  const reuse = /^(?:save|export|turn|convert|put|make)\s+(?:that|this|it|the (?:previous|last) (?:answer|response))\b/i.test(action);
  const base = /\b(?:compar\w*|options|concepts)\b/i.test(action) ? "comparison" : "page";
  return { path: names[0]?.[1] ?? base + ".html", automatic: !names.length, reuse };
}

export function pageTarget(request: string) { return pagePlan(request)?.path; }

export const pageInstructions = "Write the actual page content, not a plan or tool call. Give a short title and 2–6 concise sections. Use Markdown headings and paragraphs or Heading | Details lines. Do not invent facts. If essential information is missing, ask a single question instead.";

// A curated answer for the starter topic. Never substitute generic phases
// for a comparison of specific products or a different user-supplied topic.
export function processOverview(request: string) {
  const topic = request.split(/(?:\btopic:|\bexplaining\b|\bexplain\b|\babout\b|\boverview of\b)/i).at(-1)!
    .replace(/\s+(?:in|as)\s+[\w-]+\.html?\b/i, "").trim();
  if (!/^(?:the |an )?engineering (?:design )?process[.!]?$/i.test(topic)) return;
  return renderPage(`The engineering process
Define the need | Identify the user, the problem and the operating environment. Agree on a measurable outcome before choosing a solution.
Compare concepts | Sketch competing mechanisms. Compare performance, cost, risk and ease of manufacture. Record why one option merits a prototype.
Set requirements | Turn constraints into measurable limits. Give each requirement a test method and a pass criterion.
Design and size | Choose an architecture, define interfaces and calculate loads and margins. Check hazards before detailing parts.
Prototype | Build a small experiment for the riskiest assumption first. Use the results to revise the design before committing to tooling.
Verify and validate | Check the prototype against each requirement, then observe whether it solves the original problem for the user.
Prepare production | Review drawings, parts, assembly steps and inspection checks. Run a pilot build and resolve failures before release.
END`);
}

function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
export type Section = { heading: string; body: string };
const clean = (text: string) => text.trim().replace(/^#+\s*|\*\*/g, "").trim();
export function usableText(text: string) {
  return !!text.trim() && !/<\/?(?:tool(?:_call)?|function|parameter)\b|^(?:sure[,!. ]*|okay[,!. ]*)?(?:i(?:['’]ll| will| am going to)|let me|all done\b|saved\b|i(?:'ve| have) (?:created|saved)|as an ai)/im.test(text.trim());
}

function jsonPage(text: string) {
  try {
    const obj = JSON.parse(text);
    const rows = Array.isArray(obj) ? obj : obj.sections ?? obj.cards ?? obj.options;
    if (!Array.isArray(rows) || !rows.length || rows.length > 32) return;
    const sections: Section[] = [];
    for (const row of rows) {
      const heading = row.heading ?? row.title ?? row.name;
      const body = row.body ?? row.content ?? row.description ?? row.text;
      if (typeof heading !== "string" || typeof body !== "string") return;
      sections.push({ heading, body });
    }
    return layout(typeof obj.title === "string" ? obj.title : "Overview", sections);
  } catch { return; }
}

export function renderPage(raw: string) {
  let text = raw.trim().replace(/\r/g, "");
  if (text.startsWith("~~~") || text.startsWith("\x60\x60\x60")) {
    const fenced = text.match(/^(?:\x60{3}|~~~)(?:html|markdown|md|json|text)?\s*\n([\s\S]*?)\n(?:\x60{3}|~~~)$/i);
    if (!fenced) return;
    text = fenced[1].trim();
  }
  text = text.replace(/\n\s*END\s*$/i, "").trim();
  if (!usableText(text)) return;
  if (/^[{[]/.test(text)) return jsonPage(text);
  if (/^</.test(text)) {
    if (!/<\/(?:html|body|main|article|section|div|p|ul|ol|table|footer|h[1-6])>\s*$/i.test(text)) return;
    try { validateArtifact("page.html", text); } catch { return; }
    if (/^(?:<!doctype|<html)/i.test(text)) return text;
    return documentShell("Overview", text);
  }
  const lines = text.split("\n").map(s => s.trim()).filter(Boolean);
  const row = /^(?:[-*+]\s+|\d+[.)]\s*)?([^|:]{1,100}?)\s*(?:\||:| – | — )\s*(.+)$/;
  const title = lines[0].match(row) && !lines[0].startsWith("#") ? "Overview" : clean(lines.shift()!);
  const sections: Section[] = [];
  for (const line of lines) {
    const pair = line.match(row);
    if (/^#{1,6}\s/.test(line)) sections.push({ heading: clean(line), body: "" });
    else if (pair) sections.push({ heading: clean(pair[1]), body: clean(pair[2]) });
    else if (/^[-*+]\s|^\d+[.)]\s/.test(line)) sections.push({ heading: "", body: clean(line.replace(/^([-*+]|\d+[.)])\s+/, "")) });
    else if (sections.length) sections[sections.length - 1].body += "\n" + clean(line);
    else if (line.length >= 20 && /[.!?]$/.test(line)) sections.push({ heading: "", body: line });
    else return;
  }
  return layout(title, sections);
}

export function layout(title: string, sections: Section[]) {
  if (!title || title.length > 180 || !sections.length || sections.length > 32) return;
  const cards: string[] = [];
  for (const { heading, body } of sections) {
    if (!usableText(body) || /[|:]\s*$/.test(body)) return;
    cards.push('<article><small>' + String(cards.length + 1).padStart(2, "0") + '</small>' +
      (heading ? '<h2>' + escape(heading) + '</h2>' : '') + '<p>' + escape(body.trim()) + '</p></article>');
  }
  return documentShell(title, '<h1>' + escape(title) + '</h1><main>' + cards.join("\n") + '</main>');
}

function documentShell(title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>
<style>body{margin:auto;padding:5vw;max-width:1050px;font:17px/1.55 system-ui;color:#151510;background:#f3efde}h1{font-size:clamp(2rem,6vw,4rem);line-height:1.1}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:18px}article{padding:22px;border:2px solid;background:white;overflow-wrap:anywhere}small{background:#ceff35;padding:4px 9px;font:bold 16px monospace}p{white-space:pre-line}h2{line-height:1.15}</style></head>
<body>${body}</body></html>`;
}
