#!/bin/bash
# build + run on a spare port for the tests. remembers its own pid so it only ever stops itself.
cd "$(dirname "$0")/.."; mkdir -p tests/out
[ -f tests/out/pid ] && kill "$(cat tests/out/pid)" 2>/dev/null; sleep .5
npx next build > tests/out/build.log 2>&1 || { tail -30 tests/out/build.log; exit 1; }
CARD_DATA_DIR=tests/out/data nohup node node_modules/next/dist/bin/next start -p 3111 > tests/out/server.log 2>&1 &
echo $! > tests/out/pid; for i in $(seq 40); do curl -s -o /dev/null localhost:3111 && exit 0; sleep .25; done; exit 1
