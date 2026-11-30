#!/bin/sh
# Joins a compiled plugin with the Zig core, for languages that cannot link libschemify.a
# (AssemblyScript, Odin): its "schemify_core" imports become the core's functions.
#
#   merge.sh plugin.wasm [out.wasm]
#
# Build the plugin with its data at 1 MiB or above and its stack pointer starting there too
# (wasm-ld: --global-base=1048576 -z stack-size=1048576; asc: --memoryBase 1048576): the core's
# data and stack fill the first 128 KiB, and one module's memory inside the other's corrupts
# both. Needs binaryen.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
in=$1 out=${2:-$1}
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
f="--enable-bulk-memory --enable-bulk-memory-opt --enable-call-indirect-overlong
 --enable-multivalue --enable-sign-ext --enable-nontrapping-float-to-int
 --enable-mutable-globals --enable-reference-types --enable-multimemory"
# ponytail: a stack pointer is any mutable i32 global that starts between 4 KiB and 1 MiB.
low=$(wasm-opt "$in" $f -S -o - 2>/dev/null | sed -n 's/^ *(global .*(mut i32) (i32.const \([0-9]*\))).*/\1/p' |
  awk '$1 > 4096 && $1 < 1048576')
[ -z "$low" ] || {
  echo "merge.sh: $in: a stack or heap pointer starts at" $low", inside the core's memory:" \
    "build it with --global-base=1048576 -z stack-size=1048576 (wasm-ld) or" \
    "--memoryBase 1048576 (asc)" >&2
  exit 1
}
data=$(wasm-opt "$in" $f -S -o - 2>/dev/null | sed -n 's/^ *(data .*(i32.const \([0-9]*\)).*/\1/p' |
  awk '$1 < 1048576' | head -n 1)
[ -z "$data" ] || {
  echo "merge.sh: $in: its data starts at $data, inside the core's memory: build it with" \
    "--global-base=1048576 (wasm-ld) or --memoryBase 1048576 (asc)" >&2
  exit 1
}
wasm-merge "$in" env "$here/lib/schemify_core.wasm" schemify_core $f -o "$tmp"
wasm-opt -Oz $f --zero-filled-memory --remove-unused-module-elements --strip-debug \
  --strip-target-features "$tmp" -o "$out"
