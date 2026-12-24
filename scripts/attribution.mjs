#!/usr/bin/env node
// Keeps credit to AI tools out of commits and files. The hooks in .githooks run it; so does `pnpm test`.
//   staged          what's about to be committed, and whose name is on it
//   message <file>  a commit message
//   push            every commit about to be pushed, read from git's pre-push input
//   tree            every file git has or would add
// Talking about an AI product is fine. Crediting one with the work isn't. People can still be co-authors.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MODEL = String.raw`(?:[ -](?:code|opus|sonnet|haiku|fable|agent|bot|cli|ai|swe|flash|pro|[\d.]+))*`;
const WHO = String.raw`(?:claude|anthropic|chatgpt|openai|gpt-?[\d.]+\w*|codex|(?:github )?copilot|cursor(?: ?agent)?|gemini|devin|aider|windsurf|amp|n8n loop|an? (?:ai|llm)\b)${MODEL}`;
const MAIL = String.raw`[^\s<>]*(?:@anthropic\.com|@openai\.com|@cursor\.com|copilot@|\+copilot@|devin-ai-integration)`;
// A name on its own, or with an address after it. "Claude Dupont <claude@example.com>" is a person.
const NAME = String.raw`(?:${WHO}(?:\[bot\])?\s*(?:[<(,.]|$)|.*<${MAIL})`;
const RULES = [
  new RegExp(String.raw`^\W*(?:co-?authored|authored|generated|assisted|signed-off|written|created|reviewed)-by\s*:\W*${NAME}`, "i"),
  new RegExp(String.raw`(?:🤖|^\W*(?:this (?:commit|change|code|file|pr) (?:was|is) )?)\s*(?:generated|written|created|made|authored|built|co-authored) (?:with|by|using) (?:the help of )?\[?${WHO}\]?(?:\W*$|\s*[(<])`, "i"),
  /^\W*claude-session\s*:/i,
];
const PERSON = new RegExp(String.raw`^\s*${NAME}`, "i");

/** The lines of a text that credit an AI, counted from 1. */
export const credits = (text) => text.split("\n").flatMap((s, i) => (s.length < 2000 && RULES.some((r) => r.test(s.trimEnd())) ? [{ line: i + 1, text: s.trim() }] : []));
/** Is this "Name <address>" an AI's? */
export const isAI = (who) => PERSON.test(who.trim());
/** A commit message as git will keep it: no comments, and no diff from `git commit -v`. */
export const kept = (s) => s.split(/^. -+ >8 -+$/m)[0].split("\n").filter((l) => !l.startsWith("#")).join("\n");

const git = (...a) => execFileSync("git", a, { maxBuffer: 2 ** 30 }).toString();
const list = (s) => s.split("\0").filter(Boolean);

function staged() {
  const bad = []; let file = "", line = 0, inside = false;
  for (const s of git("diff", "--cached", "-U0", "--no-color", "--no-ext-diff", "--no-renames", "--diff-filter=d").split("\n")) {
    if (s.startsWith("diff --git ")) { inside = false; continue; }
    if (!inside && s.startsWith("+++ ")) { file = s.slice(4).replace(/^"?b\//, ""); continue; }
    const at = /^@@ -\S+ \+(\d+)/.exec(s); if (at) { line = Number(at[1]); inside = true; continue; }
    if (inside && s.startsWith("+")) { if (credits(s.slice(1)).length) bad.push(`${file}:${line}  ${s.slice(1).trim()}`); line++; }
  }
  for (const v of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"]) { const who = git("var", v).replace(/ \d+ [+-]\d+\s*$/, ""); if (isAI(who)) bad.push(`${v === "GIT_AUTHOR_IDENT" ? "author" : "committer"}  ${who}`); }
  return bad;
}
function pushed(remote, input) {
  const bad = [], none = /^0+$/;
  for (const l of input.split("\n").filter(Boolean)) {
    const [, mine, , theirs] = l.split(" "); if (none.test(mine)) continue;
    let known = !none.test(theirs); if (known) try { git("cat-file", "-e", theirs); } catch { known = false; }
    const which = known ? [`${theirs}..${mine}`] : [mine, "--not", `--remotes=${remote}`];
    for (const c of list(git("log", "-z", "--format=%h%n%an <%ae>%n%cn <%ce>%n%B", ...which))) {
      const [id, author, committer, ...body] = c.replace(/^\n/, "").split("\n");
      for (const who of new Set([author, committer])) if (isAI(who)) bad.push(`${id}  by ${who}`);
      for (const x of credits(body.join("\n"))) bad.push(`${id}  ${x.text}`);
    }
  }
  return bad;
}
const tree = () => list(git("ls-files", "-coz", "--exclude-standard")).flatMap((f) => {
  let b; try { b = readFileSync(f); } catch { return []; } // Deleted, or a link to a folder.
  return b.subarray(0, 8000).includes(0) ? [] : credits(b.toString()).map((x) => `${f}:${x.line}  ${x.text}`);
});

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, arg] = process.argv.slice(2);
  const bad = mode === "staged" ? staged() : mode === "message" ? credits(kept(readFileSync(arg, "utf8"))).map((x) => x.text) : mode === "push" ? pushed(arg, readFileSync(0, "utf8")) : mode === "tree" ? tree() : null;
  if (!bad) { console.error("Say which: staged, message <file>, push <remote> or tree."); process.exit(2); }
  if (bad.length) { console.error(`This credits an AI, which this project doesn't do:\n${bad.slice(0, 30).map((b) => "  " + b.slice(0, 200)).join("\n")}\nTake it out and try again. See AGENTS.md.`); process.exit(1); }
}
