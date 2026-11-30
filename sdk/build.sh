#!/bin/sh
# Rebuilds the committed sdk/lib and, with `--guests`, the Rust modules, with no build machine's
# paths in them (CI refuses a committed module that holds one). Needs zig; --guests needs cargo
# and wasm-ld. Zig must be 0.17.1 (CI compares the result). The archive names its members by
# cache path, so the caches live in fixed places.
set -eu
cd "$(dirname "$0")/.."
root=$(pwd)
ZIG_GLOBAL_CACHE_DIR=/tmp/schemify-sdk-zig ZIG_LOCAL_CACHE_DIR=/tmp/schemify-sdk-zig zig build
[ "${1:-}" = --guests ] || exit 0
export CARGO_TARGET_DIR=/tmp/schemify-sdk-cargo CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_LINKER="${WASM_LD:-wasm-ld}"
export RUSTFLAGS="--remap-path-prefix=$root=/sdk --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo"
for d in sdk/rust/conformance:conformance examples/plugins/rust:hello; do
  (cd "${d%%:*}" && cargo build -q --release --target wasm32-unknown-unknown &&
    cp "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/${d##*:}.wasm" .)
done
