#!/usr/bin/env node
// Puts the Bench on GitHub. Only what's listed here goes: anything new and unlisted stays on this computer.
//   node scripts/publish.mjs <commit> "message"          makes the public copy and tests it, and pushes nothing
//   node scripts/publish.mjs <commit> "message" --push   the same, then adds it to main on GitHub
// It reads a commit, never the files in the folder, so half-made work can't go by accident. It adds an ordinary commit
// on top of main and never forces. This file isn't published. Never push master: its history holds things that are private.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const [from, message] = process.argv.slice(2), push = process.argv.includes("--push");
const stop = (s) => { console.error(s); process.exit(1); };
if (!from || !message || message.startsWith("--")) stop('Say which commit and what changed: node scripts/publish.mjs <commit> "message" [--push]');

// Whole folders that are the Bench's, then single files. A new file in a listed folder goes too, so put nothing private in one.
const FOLDERS = ["src/bench/", "engine/", "desktop/", "scripts/", "tests/", "docs/", ".githooks/", ".claude/skills/",
  ".agents/skills/change-engine/", ".agents/skills/check-look/", ".agents/skills/prove-change/", ".agents/skills/ready-to-release/", ".agents/skills/shrink-download/", ".agents/skills/speed-up/",
  "public/runtime/"];
const FILES = [".claude/settings.json", ".gitignore", "AGENTS.md", "CLAUDE.md", "LICENSE", "README.md", "bench.html", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "vite.config.ts",
  // The few things the Bench shares with the older website.
  "src/Wordmark.tsx", "src/agent/diagnostics.ts", "src/components/ModelSetup.tsx", "src/hooks/useLocalModel.ts", "src/lib/localModel.ts", "src/lib/modelClient.ts", "src/lib/offline.tsx", "src/lib/openAICompatible.ts", "src/styles/app.css",
  "public/app.webmanifest", "public/bench.webmanifest", "public/omni.js", "public/pal-worker.js",
  ...["barlowcondensed.ttf", "barlowcondensed.txt", "kalam.ttf", "kalam.txt", "spacemono.ttf", "spacemono.txt", "pal-192.png", "pal-512.png", "pulp.png", "wear.png"].map((f) => "public/assets/" + f)];
// In a listed folder, but not to go: this file, the website's own script and tests, and a wrapper whose engine half was never written.
const NEVER = [/^scripts\/publish\.mjs$/, /^scripts\/eval-brief\.py$/, /^tests\/brief-evals\//, /^tests\/scratch/, /\.scratch\.test\.ts$/, /^src\/bench\/sim\/unfold\.ts$/, /(^|\/)(\.env|\.DS_Store)/];

const sh = (cmd, args, cwd = ROOT, opts = {}) => execFileSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, ...opts });
const git = (args, cwd) => sh("git", args, cwd).trim();
// The login `gh` already has, for this one command only. Nothing in git's settings changes.
const online = (args, cwd) => git(["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential", ...args], cwd);

const commit = git(["rev-parse", "--verify", `${from}^{commit}`]);
online(["fetch", "-q", "origin", "main"]);
const base = git(["rev-parse", "FETCH_HEAD"]);
const work = join(mkdtempSync(join(tmpdir(), "bench-publish-")), "main");

try {
  git(["worktree", "add", "-q", "--detach", work, base]);
  git(["rm", "-rqf", "."], work);
  const listed = git(["ls-tree", "-r", "--name-only", commit]).split("\n").filter((f) => (FILES.includes(f) || FOLDERS.some((d) => f.startsWith(d))) && !NEVER.some((n) => n.test(f)));
  sh("sh", ["-c", 'git archive "$0" | tar x -C "$1" -T "$2"', commit, work, (writeFileSync(join(work, "..", "list"), listed.join("\n") + "\n"), join(work, "..", "list"))]);
  const read = (f) => readFileSync(join(work, f), "utf8"), write = (f, t) => writeFileSync(join(work, f), t);

  // Tests of the website have nothing to test here: leave out any that reach a source file that didn't come.
  const reaches = (f, seen = new Set()) => {
    if (seen.has(f)) return false;
    seen.add(f);
    for (const [, spec] of read(f).matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["'](\.[^"'\n]+)["']/g)) {
      const to = normalize(join(dirname(f), spec.split("?")[0]));
      const found = [to, to + ".ts", to + ".tsx", to + "/index.ts"].find((x) => /\.\w+$/.test(x) && existsSync(join(work, x)));
      if (!found) { if (/^(src|workbench)\//.test(to) && !to.startsWith("src/bench/")) return true; continue; }
      if (/\.tsx?$/.test(found) && reaches(found, seen)) return true;
    }
    return false;
  };
  // Decide about every test before taking any away, or one that leans on another slips through.
  for (const f of readdirSync(join(work, "tests")).filter((f) => /\.tsx?$/.test(f)).filter((f) => reaches("tests/" + f))) rmSync(join(work, "tests", f));

  // The parts of shared files that are about the website.
  write("vite.config.ts", read("vite.config.ts").replace(/input: \[[^\]]*\]/, 'input: ["bench.html"]'));
  const pkg = JSON.parse(read("package.json"));
  pkg.name = "the-bench";
  delete pkg.scripts["build:workbench"];
  for (const d of ["@earendil-works/pi-agent-core", "@earendil-works/pi-ai", "@earendil-works/pi-schema", "csv-parse", "parse5"]) delete pkg.dependencies[d];
  write("package.json", JSON.stringify(pkg, null, 2) + "\n");
  write("AGENTS.md", read("AGENTS.md").replace(" The PALWARE site in `src/` and `legacy/` are older and separate.", "").replace("\n\nThe numbered skills and `preview` there belong to the older site.", ""));
  if (/PALWARE site|legacy\//.test(read("AGENTS.md"))) stop("AGENTS.md still talks about the website. Teach scripts/publish.mjs the new wording.");
  const judge = read("scripts/judge/judge.mjs"), list = /^const QUICK = (\[.*?\]);/m.exec(judge)?.[1] ?? stop("The list of quick tests has moved.");
  const quick = JSON.parse(list).filter((t) => existsSync(join(work, `tests/${t}.test.ts`)));
  write("scripts/judge/judge.mjs", judge.replace(list, JSON.stringify(quick)));
  write("docs/judge.md", read("docs/judge.md").replace(/\d+ fast test files/, `${quick.length} fast test files`));

  const quiet = { stdio: "inherit" }, calm = (args) => sh("nice", ["-n", "10", ...args], work, { ...quiet, env: { ...process.env, CARGO_BUILD_JOBS: "3" } });
  sh("pnpm", ["install", "--no-frozen-lockfile"], work, quiet);
  git(["add", "-A"], work);

  // Nothing private: this computer's home folder, anybody's mail address that wasn't there already, or the shape of a key.
  const added = git(["diff", "--cached", "-U0", "--no-color", base, "--", ".", ":!public/runtime", ":!pnpm-lock.yaml"], work).split("\n").filter((l) => /^\+(?!\+\+)/.test(l));
  const home = process.env.HOME, mail = git(["config", "user.email"]);
  const bad = added.filter((l) => (home && l.includes(home)) || (mail && l.includes(mail)) || /-----BEGIN [A-Z ]*PRIVATE KEY|\b(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|sk-[A-Za-z0-9_-]{32,}|hf_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{35})/.test(l));
  if (bad.length) stop(`Not published. These new lines look private:\n${bad.slice(0, 10).map((l) => l.slice(0, 160)).join("\n")}`);

  if (!git(["status", "--porcelain"], work)) console.log("GitHub already has all of this.");
  else {
    calm(["pnpm", "test"]);
    calm(["pnpm", "test:full", "--only", "build,tools"]);
    git(["add", "-A"], work);
    git(["commit", "-qm", message], work);
    console.log(git(["diff", "--stat", base, "HEAD"], work).split("\n").slice(-12).join("\n"));
    if (push) { online(["push", "-q", "origin", "HEAD:main"], work); console.log(`Published ${commit.slice(0, 7)} as ${git(["rev-parse", "--short", "HEAD"], work)} on main.`); }
    else console.log("Tested and not pushed. Run it again with --push to publish.");
  }
} finally {
  if (existsSync(work)) git(["worktree", "remove", "--force", work]);
  rmSync(dirname(work), { recursive: true, force: true });
}
