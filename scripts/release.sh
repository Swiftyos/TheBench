#!/bin/sh
# Publishes the Bench: the page in dist/, the Mac app in dist-desktop/ and the toolbox in dist-mcp/, all under the number at the top of src/bench/version.ts.
#   sh scripts/release.sh             makes all three in dist-desktop/new and touches nothing that's in use, so they can be tried first
#   sh scripts/release.sh --swap      puts what was made in place: closes the Bench that's open on this Mac, opens the new one, and restarts the page on port 5198
#   sh scripts/release.sh --restart   both, one after the other
#   FROM=<folder>                     makes it from a copy taken earlier, the one that was tested, instead of the files as they are now
# The app it takes the place of goes to dist-desktop/old/, so a bad release can be put back by hand.
set -e
cd "$(dirname "$0")/.."; here="$PWD"; new="$here/dist-desktop/new"
of() { sed -n 's/^ *{ v: "\([0-9.]*\)".*/\1/p' "$1/src/bench/version.ts" | head -1; }
old="$(plutil -extract CFBundleShortVersionString raw dist-desktop/Bench.app/Contents/Info.plist 2>/dev/null || echo none)"

if [ "$1" != --swap ]; then
  src="${FROM:-$here}"; v="$(of "$src")"; [ -n "$v" ] || { echo "src/bench/version.ts has no version in it."; exit 1; }
  [ "$old" != "$v" ] || [ -n "$AGAIN" ] || { echo "The app is already $v. Add a new version at the top of src/bench/version.ts first."; exit 1; }
  # Everything is made from a copy taken now, so the files can go on being changed meanwhile, and what's checked is what's published.
  from="$here/desktop/target/from"; rm -rf "$from" "$new"; mkdir -p "$from" "$new" dist-desktop/old
  cd "$src"; rsync -a --exclude target --exclude .DS_Store .agents src engine desktop python scripts public package.json tsconfig.json vite.config.ts ./*.html "$from/"; ln -s "$here/node_modules" "$from/node_modules"
  cd "$from"; wrong="$(node_modules/.bin/tsc --noEmit -p . 2>&1 | grep '^src/' || true)"; [ -z "$wrong" ] || { echo "It doesn't type-check:"; echo "$wrong" | head -20; exit 1; }
  echo "Making $v (the one in use is $old)"
  (node_modules/.bin/vite build --outDir "$new/page" --emptyOutDir > "$new/page.log" 2>&1) & page=$!
  CARGO_TARGET_DIR="$here/desktop/target" sh scripts/build-desktop.sh "$new"; wait $page || { cat "$new/page.log"; exit 1; }
  sh scripts/build-mcp.sh "$new" > "$new/mcp.log" 2>&1 || { tail -20 "$new/mcp.log"; echo "The toolbox for AI apps couldn't be built. The page and the app are fine."; }
  cd "$here"; echo "Made $v in dist-desktop/new"
fi

case "$1" in --swap|--restart) ;; *) echo "Try it, then run this again with --swap."; exit 0;; esac
[ -d "$new/Bench.app" ] && [ -d "$new/page" ] || { echo "There's nothing new to put in place. Run it without --swap first."; exit 1; }
v="$(plutil -extract CFBundleShortVersionString raw "$new/Bench.app/Contents/Info.plist")"
# Asks the app to quit, the same as choosing Quit. If it's in the middle of something it asks first, and then nothing is swapped.
pid="$(lsof -ti tcp:23624 -sTCP:LISTEN 2>/dev/null | head -1)"
if [ -n "$pid" ] && [ "$(ps -p "$pid" -o comm=)" = "$here/dist-desktop/Bench.app/Contents/MacOS/Bench" ]; then
  osascript -l JavaScript -e "ObjC.import('AppKit'); \$.NSRunningApplication.runningApplicationWithProcessIdentifier($pid).terminate" > /dev/null
  i=0; while kill -0 "$pid" 2>/dev/null; do i=$((i+1)); [ $i -lt 30 ] || { echo "Bench $old is still open, perhaps asking something. The new one is ready in dist-desktop/new/."; exit 1; }; sleep 0.5; done
fi
if [ -d dist-desktop/Bench.app ]; then to="dist-desktop/old/Bench-$old.app"; [ ! -e "$to" ] || to="dist-desktop/old/Bench-$old-$(date +%H%M%S).app"; mv dist-desktop/Bench.app "$to"; fi
mv "$new/Bench.app" dist-desktop/Bench.app; open dist-desktop/Bench.app
rm -rf dist; mv "$new/page" dist; [ ! -f "$new/bench-mcp.mjs" ] || { mkdir -p dist-mcp; mv "$new/bench-mcp.mjs" dist-mcp/bench-mcp.mjs; [ ! -f "$new/bench.py" ] || mv "$new/bench.py" dist-mcp/bench.py; }
pid="$(lsof -ti tcp:5198 -sTCP:LISTEN 2>/dev/null | head -1)"
if [ -n "$pid" ] && [ "$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" = "$here" ]; then kill "$pid"; sleep 1; (nohup pnpm exec vite preview --port 5198 --strictPort --host 127.0.0.1 > dist-desktop/page.log 2>&1 &); fi
i=0; until lsof -ti tcp:23624 -sTCP:LISTEN > /dev/null 2>&1; do i=$((i+1)); [ $i -lt 60 ] || { echo "Bench $v was opened but isn't answering yet."; exit 1; }; sleep 0.5; done
echo "Bench $v is open."
