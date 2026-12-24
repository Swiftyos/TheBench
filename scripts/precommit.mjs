#!/usr/bin/env node
// What a commit must pass, after the check for AI credit: types, the quick tests, lint and format.
// It checks a clean copy of what's staged, so unfinished edits in the folder can't fail it or hide a fault.
// Most older files don't pass lint or format yet. So a commit must only not make them worse:
//   lint    a changed file mustn't have more of any kind of fault than before. A new file has none
//   format  a new file, or one that was tidy, must be tidy. `pnpm format <files>` does it
// Every worktree runs this copy, so what it needs is found beside it: a worktree may have neither.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, relative } from "node:path";

const git = (...a) => execFileSync("git", a, { maxBuffer: 2 ** 30 });
const HOME = resolve(import.meta.dirname, ".."),
  modules = join(HOME, "node_modules");
if (!existsSync(join(modules, ".bin/biome"))) {
  console.error(`The commit checks aren't installed. Run pnpm install in ${HOME}`);
  process.exit(1);
}
// Git names its own folder in the environment inside a hook. The checks mustn't touch it.
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), NO_COLOR: "1" };

// Each staged file, with the name it had before. A new one had none.
const changed = [],
  words = git("diff", "--cached", "--name-status", "-z", "-M", "--diff-filter=AMR").toString().split("\0").filter(Boolean);
for (let i = 0; i < words.length; ) {
  const how = words[i++],
    old = words[i++],
    now = how[0] === "R" ? words[i++] : old;
  if (/\.(ts|tsx|js|mjs|css)$/.test(now)) changed.push({ now, old: how === "A" ? null : old });
}

// The real path, so that the names Biome gives back can be matched.
const dir = realpathSync(mkdtempSync(join(tmpdir(), "precommit-"))),
  after = join(dir, "after"),
  before = join(dir, "before");
let ok = true;
try {
  git("checkout-index", "-a", `--prefix=${after}/`);
  // The credit test asks git for the list of files.
  execFileSync("git", ["init", "-q"], { cwd: after, env });
  mkdirSync(before);
  for (const { old } of changed)
    if (old) {
      mkdirSync(dirname(join(before, old)), { recursive: true });
      writeFileSync(join(before, old), git("show", `HEAD:${old}`));
    }
  for (const d of [after, before]) {
    symlinkSync(modules, join(d, "node_modules"));
    if (!existsSync(join(d, "biome.json"))) copyFileSync(join(HOME, "biome.json"), join(d, "biome.json"));
  }

  // Every fault Biome finds in these files, as "file\tkind".
  const faults = (where, what, files) => {
    if (!files.length) return [];
    const r = spawnSync(join(modules, ".bin/biome"), [what, "--reporter=github", "--max-diagnostics=none", "--no-errors-on-unmatched", ...files], { cwd: where, env, encoding: "utf8", maxBuffer: 2 ** 30 });
    const found = [...r.stdout.matchAll(/^::\w+ title=([^,]*),file=([^,]*),line=(\d*)/gm)].map(([, kind, file, line]) => ({ kind, file: relative(where, resolve(where, file)), line }));
    if (r.status !== 0 && !found.length) throw new Error(`Biome couldn't ${what}:\n${r.stdout}${r.stderr}`);
    return found;
  };
  const now = changed.map((c) => c.now),
    old = changed.flatMap((c) => c.old ?? []);
  const had = faults(before, "lint", old),
    has = faults(after, "lint", now),
    untidyBefore = new Set(faults(before, "format", old).map((f) => f.file)),
    untidy = new Set(faults(after, "format", now).map((f) => f.file));
  for (const c of changed) {
    for (const kind of new Set(has.filter((f) => f.file === c.now).map((f) => f.kind))) {
      const here = has.filter((f) => f.file === c.now && f.kind === kind),
        was = had.filter((f) => f.file === c.old && f.kind === kind).length;
      if (here.length > was) {
        ok = false;
        console.error(`lint    ${c.now}: ${here.length - was} new ${kind}, on one of lines ${here.map((f) => f.line).join(", ")}`);
      }
    }
    if (untidy.has(c.now) && !(c.old && untidyBefore.has(c.old))) {
      ok = false;
      console.error(`format  ${c.now} isn't tidy. Run: pnpm format ${c.now}`);
    }
  }

  // Types and the quick tests.
  if (spawnSync("node", ["scripts/check.mjs", "fast"], { cwd: after, env, stdio: "inherit" }).status !== 0) {
    ok = false;
    console.error("Whole logs are in node_modules/.cache/check/.");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(ok ? 0 : 1);
