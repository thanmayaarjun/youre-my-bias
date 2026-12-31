#!/bin/sh
# every suite at once against the server from tests/serve.sh; prints only what failed
export BASE=http://localhost:3111
node tests/loop.mjs > tests/out/loop.log 2>&1 & A=$!; node tests/api.mjs > tests/out/api.log 2>&1 & B=$!
node tests/extras.mjs > tests/out/x.log 2>&1 & C=$!; npx tsc --noEmit & D=$!; wait $A $B $C $D
# second wave: too many 3d pages at once makes everything time out
node tests/strap.mjs > tests/out/strap.log 2>&1 & E=$!; node tests/ombre.mjs > tests/out/ombre.log 2>&1 & F=$!; wait $E $F
node tests/wide.mjs > tests/out/wide.log 2>&1
for l in loop api x strap ombre wide; do grep -v "^  ok" tests/out/$l.log | head -14; done
