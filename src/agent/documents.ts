// Keep informational research separate from requests to actually create documents.
export function processResearch(request: string) {
  return /\bengineering (?:design )?process\b/i.test(request) && /\b(?:online|web|internet)\b/i.test(request)
    && /\b(?:artifacts?|deliverables?|outputs?)\b/i.test(request) && !/\b(?:save|write|create|generate|draft|delete)\b/i.test(request);
}

export const deliverables = [
  "A practical engineering workflow and its outputs:",
  "1. Define the problem and compare concepts — brief.md.",
  "2. Set measurable requirements and review risks — requirements.csv, hazards.csv, standards.csv.",
  "3. Define interfaces and size components — architecture.md, interfaces.csv, sizing.md.",
  "4. Detail the design — cad.md, drawings.csv, electronics.md and bom.csv as applicable.",
  "5. Prototype and verify — simulation.md, tests.csv, issues.csv.",
  "6. Prepare production and review release — assembly.md, control-plan.csv, pilot.md, release.md.",
  "These are suggested filenames, not files created in this project.",
].join("\n");

export function markdownTarget(request: string) {
  if (!/^(?:please )?(?:create|draft|write|save|generate)\b/i.test(request.trim())) return;
  const paths = [...request.matchAll(/(?:^|\s)([\w-]+\.md)(?=[,.]?\s|[,.]?$)/gi)];
  if (paths.length !== 1) return;
  const before = request.slice(0, paths[0].index);
  if (!/\b(?:from|using|based on|read|overwrite|replace)\b/i.test(before)) return paths[0][1];
}
export const markdownInstructions = "Return only the requested Markdown document. Start with # and a title, then the substantive body. Mark unknowns TBD. No preamble or tool commands. End with END on its own line. If you need clarification ask one question instead.";
export function markdownBody(raw: string) {
  const text = raw.trim().replace(/\r/g, "");
  if (!/^# [^\n]+\n[\s\S]*\S[\s\S]*\nEND$/.test(text) || /<\/?(?:tool|function|parameter)\b/i.test(text)) return;
  return text.slice(0, -4).trimEnd();
}
