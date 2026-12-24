#!/bin/sh
# Makes dist-desktop/Bench.app, the Bench as a Mac app. It needs Rust, Node 22 and Xcode's command line tools, and downloads nothing.
# Give it a folder to put the app somewhere else. PROBE=1 makes the copy the tests drive, which is never the one to hand out.
# VITE_SHARE_BASE says where shared links point, for when the page is on the web. RUNTIME=1 packs the 83 MB that running a model inside the page needs.
set -e
cd "$(dirname "$0")/.."
out="${1:-dist-desktop}"; mkdir -p "$out"; out="$(cd "$out" && pwd)"; app="$out/Bench.app"; web="${WEB:-$PWD/desktop/target/web}"
# Taking the files away from under a copy that's running would break it.
if pgrep -qf "^$app/Contents/MacOS/Bench"; then echo "$app is running. Quit it first, then build again."; exit 1; fi
export MACOSX_DEPLOYMENT_TARGET=14.0 CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/desktop/target}" VITE_SHARE_BASE="${VITE_SHARE_BASE:-http://127.0.0.1:23624/bench.html}"

# The version is the page's own, from src/bench/version.ts. How many there have been is the build number.
export BENCH_VERSION="$(sed -n 's/^ *{ v: "\([0-9.]*\)".*/\1/p' src/bench/version.ts | head -1)"; count="$(grep -c '^ *{ v: "' src/bench/version.ts)"; [ -n "$BENCH_VERSION" ] || { echo "src/bench/version.ts has no version in it."; exit 1; }
# The app is handed out, and Rust writes the folders it was built in into its error texts. This leaves out whose Mac it was.
RUSTFLAGS="${RUSTFLAGS:+$RUSTFLAGS }--remap-path-prefix=$HOME=~" cargo build --quiet --release --manifest-path desktop/Cargo.toml ${PROBE:+--features probe}
if [ -z "$KEEP_WEB" ]; then rm -rf "$web"; for part in page door hands; do OUT="$web" PART="$part" pnpm exec vite build --config desktop/vite.config.ts; done; node desktop/icon.mjs "$web"; iconutil -c icns -o "$web/Bench.icns" "$web/Bench.iconset"; fi

rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/page/assets"; here="$app/Contents/Resources"
cp "$CARGO_TARGET_DIR/release/Bench" "$app/Contents/MacOS/"; cp desktop/Info.plist "$app/Contents/"; printf 'APPL????' > "$app/Contents/PkgInfo"
plutil -replace CFBundleShortVersionString -string "$BENCH_VERSION" "$app/Contents/Info.plist"; plutil -replace CFBundleVersion -string "$count" "$app/Contents/Info.plist"
if [ -n "$PROBE" ]; then plutil -replace CFBundleIdentifier -string local.bench.probe "$app/Contents/Info.plist"; plutil -remove CFBundleURLTypes "$app/Contents/Info.plist"; fi
cp -R "$web/page/." "$here/page/"; mv "$here/page/desktop/panel.html" "$here/page/panel.html"; rmdir "$here/page/desktop"; cp "$web/door.js" "$web/hands.js" "$web/Bench.icns" "$web/bar.png" "$web/bar@2x.png" "$web/busy.png" "$web/busy@2x.png" "$here/"
# What Python scripts use to reach the tools.
cp python/bench.py "$here/"
# The files the page asks for by name while it runs. Vite only sees the ones it packs itself.
for f in barlowcondensed.ttf barlowcondensed.txt spacemono.ttf spacemono.txt kalam.ttf kalam.txt pulp.png wear.png pal-192.png pal-512.png; do cp "public/assets/$f" "$here/page/assets/"; done; cp public/app.webmanifest public/pal-worker.js "$here/page/"
if [ -n "$RUNTIME" ]; then cp -R public/runtime "$here/page/"; fi
# The list of tools is asked of the tools themselves, so what the door says can't differ from what they do.
"$app/Contents/MacOS/Bench" --tools > "$here/tools.json"
find "$app" -name .DS_Store -delete; find "$app" -exec xattr -c {} +
codesign --force --sign - --options runtime --entitlements desktop/entitlements.plist "$app"; codesign --verify --strict "$app"
echo "$app: version $BENCH_VERSION, $(du -sk "$app" | awk '{printf "%.1f MB", $1/1000}'), $(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1])).length)' "$here/tools.json") tools"
