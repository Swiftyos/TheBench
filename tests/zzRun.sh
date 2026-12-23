#!/bin/zsh
# usage: zzRun.sh testfile name1 name2 ... : one process each
setopt null_glob
T=$1; shift; D=/private/tmp/claude-501/s/107843235798/scratchpad/air; rm -f $D/p-*.txt
for g in "$@"; do ( OUT=$D/p-${g//,/_}.txt ONLY=$g npx vitest run $T > $D/log-${g//,/_}.txt 2>&1 || tail -5 $D/log-${g//,/_}.txt ) & done; wait
cat $D/p-*.txt
