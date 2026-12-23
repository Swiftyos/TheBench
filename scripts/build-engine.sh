#!/bin/sh
# Checks the physics against known answers, then builds it for the browser.
#   scripts/build-engine.sh          build only
#   scripts/build-engine.sh check    run every known-answer test first and refresh the proof table shown in the app
set -e
cd "$(dirname "$0")/../engine"
if [ "$1" = check ]; then
  rm -f target/proof.jsonl; cargo test --release --no-run -q
  for t in motion frame solid aero fluid mesh walk field; do BENCH_PROOF="$PWD/target/proof.jsonl" cargo test --release -q --test $t >"target/$t.log" 2>&1 & pids="$pids $!"; done
  for p in $pids; do wait "$p" || { grep -hE "panicked|FAILED|got" target/*.log | tail -20; exit 1; }; done
  sort target/proof.jsonl | uniq | awk 'BEGIN{print "["} {printf "%s%s", (NR>1?",\n":""), $0} END{print "\n]"}' >../src/bench/sim/proof.json
fi
RUSTFLAGS="-C target-feature=+simd128,+bulk-memory" cargo build --release -q --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/engine.wasm ../src/bench/sim/engine.wasm
ls -l ../src/bench/sim/engine.wasm | awk '{print "engine.wasm " $5 " bytes"}'
