#!/bin/sh
# Checks the physics against known answers, then builds it for the browser. Only one build runs at a time, and the new file goes in with one move, so nobody ever loads half of one.
#   scripts/build-engine.sh          build only
#   scripts/build-engine.sh check    run every known-answer test first and refresh the proof table shown in the app
#   ENGINE_SRC=<a copy of engine/> OUT=<file.wasm> scripts/build-engine.sh    build a copy of your own, to try something: the app's own file stays as it is. Tests load it with ENGINE=<file.wasm>
set -e
cd "$(dirname "$0")/.."; HERE="$PWD"; cd "${ENGINE_SRC:-engine}"; OUT="${OUT:-$HERE/src/bench/sim/engine.wasm}"; mkdir -p target
# One at a time. A lock whose owner is gone doesn't count.
until mkdir target/.building 2>/dev/null; do was=$(cat target/.building/pid 2>/dev/null || true); if [ -n "$was" ] && ! kill -0 "$was" 2>/dev/null; then rm -f target/.building/pid; rmdir target/.building 2>/dev/null || true; else sleep 1; fi; done
echo $$ >target/.building/pid; trap 'rm -f target/.building/pid; rmdir target/.building 2>/dev/null' EXIT; trap 'exit 1' INT TERM
if [ "$1" = check ]; then
  rm -f target/proof.jsonl; cargo test --release --no-run -q
  # A few at a time, or the ones with a stopwatch run out of time. The one with the tightest goes last, by itself. All of them finish, whatever fails, so nothing is left running.
  busy=$(uptime | sed 's/.*averages*: *//; s/[^0-9].*//'); at=$(($(getconf _NPROCESSORS_ONLN) - ${busy:-0})); [ "$at" -ge 3 ] || at=3
  export BENCH_PROOF="$PWD/target/proof.jsonl"; one='cargo test --release -q --test "$1" >"target/$1.log" 2>&1 || { echo "FAILED $1"; grep -hE "panicked|FAILED|got" "target/$1.log" | tail -5; exit 1; }'
  ls tests/*.rs | sed 's|tests/||; s|\.rs$||' | grep -v '^apart$' | xargs -P "$at" -n 1 sh -c "$one" sh; sh -c "$one" sh apart
  [ "$OUT" != "$HERE/src/bench/sim/engine.wasm" ] || sort target/proof.jsonl | uniq | awk 'BEGIN{print "["} {printf "%s%s", (NR>1?",\n":""), $0} END{print "\n]"}' >"$HERE/src/bench/sim/proof.json"
fi
# The file is public, and Rust writes the folders it was built in into its error texts. Whoever builds it, it says the same.
RUSTFLAGS="-C target-feature=+simd128,+bulk-memory --remap-path-prefix=$HOME=~" cargo build --release -q --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/engine.wasm "$OUT.new" && mv "$OUT.new" "$OUT"
ls -l "$OUT" | awk '{print "engine.wasm " $5 " bytes"}'
