# Schemify SDK

What you need to build plugins and themes for [Schemify](https://github.com/Scouren), the schematic editor for analog and mixed-signal IC design: the plugin ABI and its SDK, the file format crate, templates in nine languages and the reference UI pack. The editor itself is developed privately; this repository holds the open parts it is built on.

[![Designing an op-amp in Schemify: PDK, simulator and layout setup in the store, the agent turning specifications into a topology, a Verilog-A block diagram and, block by block, a transistor design, and the same bench simulated on ngspice, Xyce, Spectre and HSPICE](assets/demo.webp)](https://scouren.github.io/Schemify-Plugins/assets/demo.mp4)

*3:04 demo, real app footage and real simulator runs ([watch](https://scouren.github.io/Schemify-Plugins/assets/demo.mp4), [MP4](assets/demo.mp4), [captions](assets/demo.srt), [how it was made](demo/README.md)).*

- **Your designs stay readable.** The file format is open and documented (`docs/spec/format.md`, `crates/protocol/format`), so `.shcomp`, `.shbench` and project files never need a closed tool to be read.
- **Plugins keep working.** `docs/plugins/versioning.md` says what a release may change: within an ABI version, only additions.
- **Code already published stays MIT.**

## What is here

| Path | What it is |
|---|---|
| `sdk` | The plugin SDK. One implementation, in Zig (`sdk/zig`), exported as a C ABI (`sdk/lib`, `sdk/c/schemify.h`); Rust, Go, Odin and AssemblyScript are thin bindings of it, and C++, D, Nim and any other language bind the C ABI. Each binding has a conformance guest (`CONFORMANCE.md`). |
| `crates/protocol/format` | The file format (`schemify-format`): one line per object, sorted by a stable id. Reads and writes `.shcomp`, `.shbench` and project files. |
| `crates/vcs` | `schemify-vcs`: what the version-control plugins share (git, Mercurial, Jujutsu, Subversion, Perforce). See `docs/plugins/vcs.md`. |
| `examples/plugins` | The `hello` plugin in nine languages, each with its built `hello.wasm`. Copy one to start. |
| `examples/listing` | A complete store listing (a theme), for `schemify plugin check` and `publish`. |
| `ui/default-plugin` | The editor's default UI as a reference UI pack: every node id and style a theme can change. |
| `ui/themes/modern` | A theme package: records only, `color`/`size` tokens and `.light` variants. Copy it to start a theme. |
| `docs/plugins` | How to write a plugin in any language, publish and update it, and share it inside a company. |
| `docs/spec` | The plugin ABI, the file format, the Lua config API, edit operations, expressions and docs pages. |

## The ABI in one screen

Plugin ABI **version 1** ; the normative text is [`docs/plugins/abi.md`](docs/plugins/abi.md).

- A plugin is a core wasm32 module (no WASI, no component model), or a program that speaks JSON lines on stdin and stdout. Any language that can be either works.
- It exports `memory`, `schemify_abi() -> u32` (returns 1; any other value refuses the load), `schemify_alloc(len) -> ptr` and `schemify_on_event(ptr, len) -> u64`. `schemify_call(fn_id, ptr, len) -> u64` is optional: it serves pure expression functions.
- The host sends one event at a time as line records (`Event`). The plugin answers with output records (`Out`): UI, commands, keymaps, annotations, functions, logs, I/O requests. It reads the design from snapshot tables (`Table`, `col`), never from host memory.
- Host imports live in module `schemify`. Reads, writes, `spawn`, `fetch` and the clipboard need a grant (`read_project`, `read:<NAME>`, `write_project`, `spawn:<binary>`, `network`, `clipboard`). The plugin requests them in its `schemify.project`, and it gets what it requested **and** the user granted. Every I/O call returns a handle, and its result arrives later as an `IoDone` event.
- Each event gets 10^8 fuel by default (`FUEL_DEFAULT`, about one instruction per unit), and a plugin's memory is capped at 256 MiB (`MEMORY_BYTES_MAX`). Running out of fuel or trapping is a fault, which shows in the editor's status line. The editor keeps running.

A minimal Rust plugin is `examples/plugins/rust/src/lib.rs`.

## Build and test

You need Rust 1.95 or newer, and Zig 0.17.1 for the native tests (a plugin itself needs neither).

```sh
cargo test --workspace          # the Rust binding, format and vcs crates
```

To build a guest, follow your language in [`docs/plugins/languages.md`](docs/plugins/languages.md). The Rust one (`rustup target add wasm32-unknown-unknown` once):

```sh
cd examples/plugins/rust
cargo build --release           # target/wasm32-unknown-unknown/release/hello.wasm
```

## Write a plugin

1. Start from a template: copy `examples/plugins/<language>/`, or run `schemify plugin new plugin <name> --lang <language>`.
2. Load it from its folder. A `path` package is used in place, so a rebuild shows up on the next start:

   ```lua
   -- init.lua
   schemify.pack.add {
     { path = "~/dev/my-plugin", grant = { "read_project" } },
   }
   ```

3. Unit-test its logic natively, then in the app (`docs/plugins/testing.md`). `schemify pack status` lists any grant it requests that you did not give.
4. Publish it: `schemify plugin check`, `preview` and `publish` (`docs/plugins/publishing.md`). Listings go to [schemify-index](https://github.com/Scouren/schemify-index).

## License

MIT. See `LICENSE`.
