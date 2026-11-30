# Plugins by language

How to write a plugin in each language, with a small complete one. The contract itself is
[abi.md](abi.md).

- [Wasm modules with the SDK](#wasm-modules-with-the-sdk): [the two routes](#two-routes),
  C, C++, Zig, Rust, Go (TinyGo), D, Nim, AssemblyScript, Odin
- [Wasm modules without the SDK](#wasm-modules-without-the-sdk): WebAssembly text, C
- [Process plugins](#process-plugins): Python, Node, Go, C, Rust, Perl, Ruby
- [Languages without an example](#languages-without-an-example)

Every plugin on this page marked **Verified** was built with the command shown, and the real Schemify
plugin host loaded it, ran it and checked its answers. They were built on x86_64 Linux with the tool
versions named. Nothing here was run on macOS or Windows.

The ABI is **version 1, unchanged on the wire**. Modules built with older SDKs keep loading.

## Wasm modules with the SDK

The SDK is the directory [`sdk/`](../../sdk) of this repository. Copy it, or add this repository as a git
submodule. The library is committed built, so only a Zig plugin needs Zig (0.17.1 or newer), and the native
unit tests of a Rust one.

| Path | What |
|---|---|
| `lib/libschemify.a` | The library, as a wasm object archive |
| `lib/schemify_core.wasm` | The library as a module, for languages that cannot link an object |
| `merge.sh` | Joins a plugin with that module |
| `c/schemify.h` | C and C++ |
| `zig/` | The Zig source of all of it |
| `rust/`, `go/`, `odin/`, `assemblyscript/` | The bindings |

The library is one implementation, in Zig, with a C interface
([abi.md, section 18](abi.md#18-the-sdks-c-interface)). The bindings are thin: they declare its functions
and give them the language's types. Their tables, columns, codes and kinds are the numbers of
[abi.md](abi.md).

Every command below runs in the plugin's directory, with the SDK copied there as `sdk/`:

```
hello/
  schemify.project
  hello.c (or the file of your language)
  sdk/
```

To rebuild the library from source: `sdk/build.sh` (needs Zig).

### Two routes

**Link route.** Your compiler makes a wasm object and `wasm-ld` links it with `libschemify.a`. C, C++,
Rust, TinyGo, D, Nim. Zig needs no library: it imports the source. Use this route if you can.

**Merge route.** Your compiler makes a finished module and cannot link an object. It imports the
library's functions from the module `schemify_core`, and `merge.sh` joins the two afterwards.
AssemblyScript, Odin. It needs [binaryen](https://github.com/WebAssembly/binaryen) (`wasm-merge` and
`wasm-opt`) on PATH.

```sh
sh sdk/merge.sh plugin.wasm hello.wasm
```

**The memory rule of the merge route.** Both halves share one memory, and each was laid out as if it
owned it. In this release of the SDK:

| Address | Used by |
|---|---|
| 0 to 65536 | The library's stack |
| 65536 to 131072 | The library's data |
| 1048576 (1 MiB) and up | Your data and your heap |
| below 1048576, growing down | Your stack, if your language has one |

If your data or your stack lies inside the library's part, each half writes over the other. Nothing
traps. Values just change. So:

- Put your **data** at 1 MiB: `--global-base=1048576` (wasm-ld), `--memoryBase 1048576` (asc).
- Start your **stack** at 1 MiB: `-z stack-size=1048576` (wasm-ld, with the stack first). AssemblyScript
  has no stack in memory.
- Keep the stack under 900 KiB. It starts at 1 MiB and grows down. Below 131072 it is in the library's
  data, and nothing stops it.

`merge.sh` refuses a module whose data, or whose stack or heap pointer, starts in the library's part,
and names the flag that was forgotten.

### The plugin

Each plugin below does the same three things:

- On `load` it contributes the command `hello.run`, a Tools menu item for it, and the expression function
  `hello.bytes`.
- On the command it reads how many nets the open document has and logs a line.
- `hello.bytes(x)` answers the length of its argument's text.

The manifest is the same for all:

`schemify.project`

```
schemify 1 project

plugin hello path hello.wasm
```

Verified means: the module loaded with no fault, `hello.run` became a command and logged its line with
the number of nets, `hello.bytes("abcd")` was 4, and a call with no argument was refused.

Besides these plugins, the C, Zig, Rust, Go, Odin and AssemblyScript bindings were each checked with a
second plugin: the events `state_changed` and `pointer`, the records `state`, `command`, `compare` and
`text`, and the import `licensed`.

Things that go wrong in every language:

- **An import from another module than `schemify`.** Build for bare wasm32, with no WASI, no libc and no
  JS glue. The load fails with `cannot find definition for import`. An import from `schemify_core` means
  you forgot `merge.sh`.
- **SIMD or exceptions.** Turn them off.
- **Memory leaks.** A module lives as long as the app.
- **Big files.** An event over the input buffer (1 MiB), such as a large `fs_read`, is refused and counts
  as an abort. Give the library larger buffers: C and C++ define `SCHEMIFY_INPUT_MAX` before the
  implementation, Go calls `Buffers`, Odin and AssemblyScript `buffers`, Zig declares
  `schemify_input_max`. Rust grows by itself.

### C

**Verified.** Link route. clang and lld 21.1.8. `zig cc -target wasm32-freestanding` in place of `clang --target=wasm32` was tried too and links. On NixOS use `clang-unwrapped`: the wrapped one adds host flags.

`hello.c`

```c
#define SCHEMIFY_IMPLEMENTATION /* in exactly one file: it defines the module's exports */
#define SCHEMIFY_FUNCTIONS      /* this plugin has expression functions */
#include "schemify.h"

void sch_on_event(const sch_event *ev, sch_out *out) {
    static char text[128];
    sch_out msg = SCH_OUT(text);
    switch (ev->kind) {
    case SCH_EV_LOAD:
        sch_contribute(out, SCH_KIND_COMMANDS, SCH_STR("command hello.run \"Say hello\"\n"));
        sch_contribute(out, SCH_KIND_FUNCTIONS, SCH_STR("function hello.bytes 0 1\n"));
        sch_contribute(out, SCH_KIND_UI, SCH_STR("node tools.hello item\n"
                                                 "  parent menu.tools\n"
                                                 "  label \"Say hello\"\n"
                                                 "  command hello.run\n"));
        break;
    case SCH_EV_COMMAND:
        sch_put_c(&msg, "hello from C, nets: ");
        sch_put_i32(&msg, sch_table_len(SCH_NETS));
        sch_log(out, SCH_INFO, sch_out_str(&msg));
        break;
    default:
        break;
    }
}

/* hello.bytes(x): the length of the argument text. */
uint32_t sch_call(uint32_t fn_id, sch_str args, sch_out *result) {
    if (fn_id != 0) return SCH_E_RANGE;
    sch_put_u32(result, args.len);
    return 0;
}
```

Build:

```sh
clang --target=wasm32 -O2 -nostdlib -Wl,--no-entry -Isdk/c -o hello.wasm hello.c sdk/lib/libschemify.a
```

### C++

**Verified.** Link route, with C's header. clang and lld 21.1.8. No exceptions, no RTTI, no standard library (it needs a libc).

`hello.cpp`

```cpp
#define SCHEMIFY_IMPLEMENTATION // in exactly one file: it defines the module's exports
#define SCHEMIFY_FUNCTIONS      // this plugin has expression functions
#include "schemify.h"

namespace {

// A text buffer of N bytes to compose into.
template <uint32_t N> struct Text {
    char buf[N];
    sch_out out = {buf, 0, N, 0};
    Text &operator<<(sch_str s) { return sch_put(&out, s), *this; }
    Text &operator<<(int32_t v) { return sch_put_i32(&out, v), *this; }
    sch_str str() const { return sch_out_str(&out); }
};

} // namespace

void sch_on_event(const sch_event *ev, sch_out *out) {
    switch (ev->kind) {
    case SCH_EV_LOAD:
        sch_contribute(out, SCH_KIND_COMMANDS, SCH_STR("command hello.run \"Say hello\"\n"));
        sch_contribute(out, SCH_KIND_FUNCTIONS, SCH_STR("function hello.bytes 0 1\n"));
        sch_contribute(out, SCH_KIND_UI, SCH_STR("node tools.hello item\n"
                                                 "  parent menu.tools\n"
                                                 "  label \"Say hello\"\n"
                                                 "  command hello.run\n"));
        break;
    case SCH_EV_COMMAND: {
        Text<128> msg;
        msg << SCH_STR("hello from C++, nets: ") << sch_table_len(SCH_NETS);
        sch_log(out, SCH_INFO, msg.str());
        break;
    }
    default:
        break;
    }
}

// hello.bytes(x): the length of the argument text.
uint32_t sch_call(uint32_t fn_id, sch_str args, sch_out *result) {
    if (fn_id != 0) return SCH_E_RANGE;
    sch_put_u32(result, args.len);
    return 0;
}
```

Build:

```sh
clang++ --target=wasm32 -O2 -std=c++20 -fno-exceptions -fno-rtti -nostdlib -Wl,--no-entry -Isdk/c \
  -o hello.wasm hello.cpp sdk/lib/libschemify.a
```

### Zig

**Verified.** Imports the SDK's source, no library. Zig 0.18.0-dev.1151. `-rdynamic` keeps the exports.

`hello.zig`

```zig
const schemify = @import("schemify");

comptime {
    schemify.exportPlugin(@This());
}

pub fn onEvent(ev: schemify.Event, out: *schemify.Out) void {
    switch (ev) {
        .load => {
            out.contribute(.commands, "command hello.run \"Say hello\"\n");
            out.contribute(.functions, "function hello.bytes 0 1\n");
            out.contribute(.ui,
                \\node tools.hello item
                \\  parent menu.tools
                \\  label "Say hello"
                \\  command hello.run
            );
        },
        .command => {
            var buf: [128]u8 = undefined;
            var msg: schemify.Out = .init(&buf);
            msg.print("hello from Zig, nets: {d}", .{schemify.tableLen(.nets) catch 0});
            out.log(.info, msg.slice());
        },
        else => {},
    }
}

/// hello.bytes(x): the length of the argument text.
pub fn call(fn_id: u32, args: []const u8, result: *schemify.Out) schemify.Error!void {
    if (fn_id != 0) return error.Range;
    result.print("{d}", .{args.len});
}
```

Build:

```sh
zig build-exe -target wasm32-freestanding -O ReleaseSmall -fno-entry -rdynamic \
  --dep schemify -Mroot=hello.zig -Mschemify=sdk/zig/schemify.zig -femit-bin=hello.wasm
```

### Rust

**Verified.** Link route. rustc 1.99.1, cargo 1.99.0, lld 21.1.8. The crate's build script links `sdk/lib/libschemify.a`. If the library is elsewhere, name its directory in `SCHEMIFY_SDK_LIB`. The linker must be `wasm-ld`. With rustup, first run `rustup target add wasm32-unknown-unknown`.

`Cargo.toml`

```toml
[package]
name = "hello"
version = "0.1.0"
edition = "2024"

[lib]
crate-type = ["cdylib"]

[dependencies]
schemify-abi = { path = "sdk/rust" }

[profile.release]
opt-level = "z"
lto = true
codegen-units = 1
panic = "abort"
strip = true
```

`src/lib.rs`

```rust
use schemify_abi::guest::{self, Host};
use schemify_abi::{Code, Event, Kind, Out, Table};

guest::export!(on_event, call);

fn on_event(ev: Event<'_>, host: &Host, out: &mut Out) {
    match ev {
        Event::Load => {
            out.contribute(Kind::Commands, "command hello.run \"Say hello\"");
            out.contribute(Kind::Functions, "function hello.bytes 0 1");
            out.contribute(
                Kind::Ui,
                "node tools.hello item\n  parent menu.tools\n  label \"Say hello\"\n  command hello.run",
            );
        }
        Event::Command { .. } => {
            let nets = host.len(Table::Nets).unwrap_or(0);
            out.log(&format!("hello from Rust, nets: {nets}"));
        }
        _ => {}
    }
}

/// hello.bytes(x): the length of the argument text.
fn call(fn_id: u32, args: &str, result: &mut Out) -> Result<(), Code> {
    if fn_id != 0 {
        return Err(Code::Range);
    }
    result.put(&args.len().to_string());
    Ok(())
}
```

Build:

```sh
CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_LINKER=wasm-ld \
  cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/hello.wasm .
```

### Go (TinyGo)

**Verified.** Link route. TinyGo 0.44.0 with Go 1.27.4. Standard Go cannot build a module: its wasm targets import WASI or JS. The binding finds the library as `../lib`, so keep `sdk/go` and `sdk/lib` together. The garbage collector of this target never frees: use static buffers. If Go cannot read the version control around your directory, set `GOFLAGS=-buildvcs=false`.

`go.mod`

```
module hello

go 1.23

require github.com/Scouren/Schemify-Plugins/sdk/go v0.0.0

replace github.com/Scouren/Schemify-Plugins/sdk/go => ./sdk/go
```

`hello.go`

```go
package main

import schemify "github.com/Scouren/Schemify-Plugins/sdk/go"

func init() {
	schemify.Handle(onEvent)
	schemify.HandleCall(call)
}

func main() {} // never runs

var text [128]byte

func onEvent(ev *schemify.Event, out *schemify.Out) {
	switch ev.Kind {
	case schemify.EventLoad:
		out.Contribute(schemify.KindCommands, "command hello.run \"Say hello\"\n")
		out.Contribute(schemify.KindFunctions, "function hello.bytes 0 1\n")
		out.Contribute(schemify.KindUi, `node tools.hello item
  parent menu.tools
  label "Say hello"
  command hello.run
`)
	case schemify.EventCommand:
		msg := schemify.NewOut(text[:])
		n, _ := schemify.TableLen(schemify.Nets)
		msg.Put("hello from Go, nets: ")
		msg.PutU32(uint32(n))
		out.Log(schemify.LevelInfo, msg.Text())
	}
}

// hello.bytes(x): the length of the argument text.
func call(fn uint32, args string, result *schemify.Out) schemify.Code {
	if fn != 0 {
		return schemify.ERange
	}
	result.PutU32(uint32(len(args)))
	return 0
}
```

Build:

```sh
tinygo build -target=wasm-unknown -no-debug -o hello.wasm .
```

### D

**Verified.** Link route. LDC 1.42.0, lld 21.1.8. The SDK has no D binding. This plugin declares the C interface itself, as you can in any language that links wasm objects.

`hello.d`

```d
module hello;

extern (C) nothrow @nogc:

struct sch_str { const(char)* ptr; uint len; }
struct sch_out { char* buf; uint len, cap, overflow; }
struct sch_event {
    uint kind;
    sch_str name, args, dialect, bench, lang;
    uint doc, epoch, job, handle;
    int status;
    uint id, code;
    sch_str bytes, phase, button;
    int x, y;
    uint mods;
}
static assert(sch_event.sizeof == 108);

// libschemify.a
uint sfy_abi();
uint sfy_alloc(uint len);
uint sfy_event_begin(uint ptr, uint len, sch_event* ev, sch_out* o);
ulong sfy_event_end(sch_out* o);
uint sfy_call_begin(uint ptr, uint len, sch_str* args, sch_out* result);
ulong sfy_call_end(const(sch_out)* result, uint code);
void sfy_put(sch_out* o, const(char)* s, uint n);
void sfy_put_i32(sch_out* o, int v);
void sfy_put_u32(sch_out* o, uint v);
void sfy_contribute(sch_out* o, const(char)* kind, uint kn, const(char)* text, uint n);
void sfy_log(sch_out* o, uint level, const(char)* text, uint n);
int sfy_table_len(uint table);

enum LOAD = 0, COMMAND = 2; // sch_event.kind
enum INFO = 2, NETS = 4, E_RANGE = 6;

void set(sch_out* o, string kind, string text) {
    sfy_contribute(o, kind.ptr, kind.length, text.ptr, text.length);
}

__gshared char[128] text = void;

void onEvent(const(sch_event)* ev, sch_out* o) {
    if (ev.kind == LOAD) {
        set(o, "commands", "command hello.run \"Say hello\"\n");
        set(o, "functions", "function hello.bytes 0 1\n");
        set(o, "ui", "node tools.hello item\n  parent menu.tools\n" ~
                     "  label \"Say hello\"\n  command hello.run\n");
    } else if (ev.kind == COMMAND) {
        auto msg = sch_out(text.ptr, 0, text.length, 0);
        enum hi = "hello from D, nets: ";
        sfy_put(&msg, hi.ptr, hi.length);
        sfy_put_i32(&msg, sfy_table_len(NETS));
        sfy_log(o, INFO, msg.buf, msg.len);
    }
}

// The module's exports.
export:
uint schemify_abi() { return sfy_abi(); }
uint schemify_alloc(uint len) { return sfy_alloc(len); }
ulong schemify_on_event(uint ptr, uint len) {
    sch_event ev = void;
    sch_out o = void;
    if (sfy_event_begin(ptr, len, &ev, &o)) onEvent(&ev, &o);
    return sfy_event_end(&o);
}
// hello.bytes(x): the length of the argument text.
ulong schemify_call(uint fn, uint ptr, uint len) {
    sch_str args = void;
    sch_out result = void;
    if (!sfy_call_begin(ptr, len, &args, &result) || fn != 0) return sfy_call_end(&result, E_RANGE);
    sfy_put_u32(&result, args.len);
    return sfy_call_end(&result, 0);
}
```

Build:

```sh
ldc2 -mtriple=wasm32-unknown-unknown-wasm -betterC -checkaction=halt -Os \
  -L--no-entry -L--strip-all -of=hello.wasm hello.d sdk/lib/libschemify.a
```

### Nim

**Verified.** Link route, through C's header. Nim 2.2.12, clang and lld 21.1.8. No heap: no `string` or `seq` at run time.

`hello.nim`

```nim
{.compile: "schemify.c".}

const h = "schemify.h"
type
  SchStr {.importc: "sch_str", header: h, bycopy.} = object
    p {.importc: "ptr".}: cstring
    len: uint32
  SchOut {.importc: "sch_out", header: h, bycopy.} = object
    buf: ptr char
    len, cap, overflow: uint32
  # "const", so the definitions below match the header's prototypes.
  SchEvent {.importc: "const sch_event", header: h.} = object
    kind: cint

var
  SCH_NETS {.importc, header: h.}: uint32
  SCH_INFO {.importc, header: h.}: cint
  SCH_EV_LOAD {.importc, header: h.}: cint
  SCH_EV_COMMAND {.importc, header: h.}: cint
  SCH_E_RANGE {.importc, header: h.}: uint32
  SCH_KIND_UI {.importc, header: h.}: cstring
  SCH_KIND_COMMANDS {.importc, header: h.}: cstring
  SCH_KIND_FUNCTIONS {.importc, header: h.}: cstring

{.push importc, header: h.}
proc sch_table_len(table: uint32): int32
proc sch_out_str(o: ptr SchOut): SchStr
proc sch_put(o: ptr SchOut, s: SchStr)
proc sch_put_i32(o: ptr SchOut, v: int32)
proc sch_put_u32(o: ptr SchOut, v: uint32)
proc sch_log(o: ptr SchOut, level: cint, text: SchStr)
proc sch_contribute(o: ptr SchOut, kind: cstring, body: SchStr)
{.pop.}

proc str(s: static string): SchStr = SchStr(p: cstring(s), len: s.len.uint32)

var text: array[128, char]

proc onEvent(ev: ptr SchEvent, o: ptr SchOut) {.exportc: "sch_on_event".} =
  if ev.kind == SCH_EV_LOAD:
    sch_contribute(o, SCH_KIND_COMMANDS, str("command hello.run \"Say hello\"\n"))
    sch_contribute(o, SCH_KIND_FUNCTIONS, str("function hello.bytes 0 1\n"))
    sch_contribute(o, SCH_KIND_UI, str("node tools.hello item\n  parent menu.tools\n" &
                                       "  label \"Say hello\"\n  command hello.run\n"))
  elif ev.kind == SCH_EV_COMMAND:
    var msg = SchOut(buf: text[0].addr, cap: text.len.uint32)
    sch_put(msg.addr, str("hello from Nim, nets: "))
    sch_put_i32(msg.addr, sch_table_len(SCH_NETS))
    sch_log(o, SCH_INFO, sch_out_str(msg.addr))

# hello.bytes(x): the length of the argument text.
proc call(fn: uint32, args: SchStr, result_out: ptr SchOut): uint32 {.exportc: "sch_call".} =
  if fn != 0: return SCH_E_RANGE
  sch_put_u32(result_out, args.len)
```

`schemify.c`

```c
#define SCHEMIFY_IMPLEMENTATION /* the module's exports, which call hello.nim */
#define SCHEMIFY_FUNCTIONS
#include "schemify.h"
```

`panicoverride.nim`

```nim
# Required by --os:standalone: where Nim sends fatal errors. A wasm trap is the honest answer.
proc rawoutput(s: string) = discard
proc panic(s: string) {.noreturn.} =
  {.emit: "__builtin_trap();".}
  while true: discard
```

`include/string.h`

```c
/* No libc on wasm32: Nim's C output includes <string.h> for these, and schemify.h (compiled
   in schemify.c) defines them. */
#include <stddef.h>
void *memset(void *dst, int c, size_t n);
void *memcpy(void *dst, const void *src, size_t n);
void *memmove(void *dst, const void *src, size_t n);
size_t strlen(const char *s);
```

`config.nims`

```nim
switch "cpu", "wasm32"
switch "os", "standalone"
switch "mm", "none"
switch "threads", "off"
switch "noMain"
switch "define", "release"
switch "opt", "size"
switch "nimcache", "build"
switch "cc", "clang"
switch "clang.exe", "clang"
switch "clang.linkerexe", "clang"
switch "clang.options.linker", ""
switch "passC", "--target=wasm32 -ffreestanding -nostdlib -I" & thisDir() & "/include -I" & thisDir() & "/sdk/c"
switch "passL", "--target=wasm32 -nostdlib -Wl,--no-entry -Wl,--strip-all sdk/lib/libschemify.a"
switch "out", "hello.wasm"
```

Build:

```sh
nim c hello.nim
```

### AssemblyScript

**Verified.** Merge route. asc 0.28.20, binaryen 133. `--use abort=` drops the import `env.abort`. The stub runtime never frees: build `Out` objects at top level and reuse them.

`hello.ts`

```ts
import {
  Code, Event, EventKind, KIND_COMMANDS, KIND_FUNCTIONS, KIND_UI, Level, Out, Str, Table,
  onCall, onEvent, tableLen,
} from "./sdk/assemblyscript/schemify";
export {
  schemify_abi, schemify_alloc, schemify_call, schemify_on_event,
} from "./sdk/assemblyscript/schemify";

const msg = new Out(memory.data(128), 128);

onEvent((ev: Event, out: Out): void => {
  if (ev.kind == EventKind.Load) {
    out.contribute(KIND_COMMANDS, "command hello.run \"Say hello\"\n");
    out.contribute(KIND_FUNCTIONS, "function hello.bytes 0 1\n");
    out.contribute(KIND_UI, "node tools.hello item\n  parent menu.tools\n" +
      "  label \"Say hello\"\n  command hello.run\n");
  } else if (ev.kind == EventKind.Command) {
    msg.clear();
    msg.put("hello from AssemblyScript, nets: ").put(tableLen(Table.Nets));
    out.log(Level.Info, msg);
  }
});

// hello.bytes(x): the length of the argument text.
onCall((fn: u32, args: Str, result: Out): u32 => {
  if (fn != 0) return Code.Range;
  result.put(args.len);
  return 0;
});
```

Build:

```sh
asc hello.ts --runtime stub --use abort= -O --memoryBase 1048576 -o plugin.wasm
sh sdk/merge.sh plugin.wasm hello.wasm
```

### Odin

**Verified.** Merge route. Odin dev-2026-11a, lld 21.1.8, binaryen 133. Every procedure is `contextless`.

`hello.odin`

```odin
package hello

import sch "sdk:odin/schemify"

@(export)
schemify_on_event :: proc "contextless" (ptr, n: u32) -> u64 {return sch.on_event(ptr, n, handle)}
@(export)
schemify_call :: proc "contextless" (fn_id, ptr, n: u32) -> u64 {return sch.call(fn_id, ptr, n, call)}

text: [128]u8

handle :: proc "contextless" (ev: sch.Event, out: ^sch.Out) {
	#partial switch ev.kind {
	case .Load:
		sch.contribute(out, .Commands, "command hello.run \"Say hello\"\n")
		sch.contribute(out, .Functions, "function hello.bytes 0 1\n")
		sch.contribute(out, .Ui, `node tools.hello item
  parent menu.tools
  label "Say hello"
  command hello.run
`)
	case .Command:
		msg := sch.Out{buf = text[:]}
		sch.put(&msg, "hello from Odin, nets: ")
		sch.put_i32(&msg, sch.table_len(.Nets))
		sch.log(out, .Info, sch.out_str(&msg))
	}
}

// hello.bytes(x): the length of the argument text.
call :: proc "contextless" (fn_id: u32, args: string, result: ^sch.Out) -> sch.Code {
	if fn_id != 0 do return .Range
	sch.put_u32(result, u32(len(args)))
	return sch.OK
}
```

Build:

```sh
odin build . -target:freestanding_wasm32 -no-entry-point -o:size -collection:sdk=sdk \
  -extra-linker-flags:"--global-base=1048576 -z stack-size=1048576" -out:plugin.wasm
sh sdk/merge.sh plugin.wasm hello.wasm
```

## Wasm modules without the SDK

The same plugin against [abi.md](abi.md) alone, without the count of nets. No library and no binding. Any
compiler that makes a bare wasm32 module can do this.

Put set-up code where the host runs it: only the wasm start section runs, not `_initialize` or `_start`.

### WebAssembly text (no SDK)

**Verified.** wabt 1.0.41.

`hello.wat`

```wat
(module
  (memory (export "memory") 2)
  ;; 1024: the output of `load`
  (data (i32.const 1024) "contribute commands\n  | command hello.run \"Say hello\"\ncontribute functions\n  | function hello.bytes 0 1\ncontribute ui\n  | node tools.hello item\n  |   parent menu.tools\n  |   label \"Say hello\"\n  |   command hello.run\n")
  (global $load_len i32 (i32.const 216))
  ;; 2048: the output of the command; 3072 and 3136: the events we answer
  (data (i32.const 2048) "log info \"hello from WAT\"\n")
  (data (i32.const 3072) "event load\n")
  (data (i32.const 3136) "event command hello.run")

  (func (export "schemify_abi") (result i32) (i32.const 1))

  ;; One input buffer, the second 64 KiB page. 0 refuses a longer input.
  (func (export "schemify_alloc") (param $len i32) (result i32)
    (if (result i32) (i32.gt_u (local.get $len) (i32.const 65536))
      (then (i32.const 0)) (else (i32.const 65536))))

  ;; Do the `n` bytes at `a` and `b` agree?
  (func $same (param $a i32) (param $b i32) (param $n i32) (result i32)
    (block $no (loop $next
      (if (i32.eqz (local.get $n)) (then (return (i32.const 1))))
      (br_if $no (i32.ne (i32.load8_u (local.get $a)) (i32.load8_u (local.get $b))))
      (local.set $a (i32.add (local.get $a) (i32.const 1)))
      (local.set $b (i32.add (local.get $b) (i32.const 1)))
      (local.set $n (i32.sub (local.get $n) (i32.const 1)))
      (br $next)))
    (i32.const 0))

  (func $pack (param $ptr i32) (param $len i32) (result i64)
    (i64.or (i64.shl (i64.extend_i32_u (local.get $ptr)) (i64.const 32))
            (i64.extend_i32_u (local.get $len))))

  (func (export "schemify_on_event") (param $ptr i32) (param $len i32) (result i64)
    (if (i32.and (i32.ge_u (local.get $len) (i32.const 11))
                 (call $same (local.get $ptr) (i32.const 3072) (i32.const 11)))
      (then (return (call $pack (i32.const 1024) (global.get $load_len)))))
    (if (i32.and (i32.ge_u (local.get $len) (i32.const 23))
                 (call $same (local.get $ptr) (i32.const 3136) (i32.const 23)))
      (then (return (call $pack (i32.const 2048) (i32.const 26)))))
    (i64.const 0))

  ;; hello.bytes: the length of the argument text, in decimal, written backwards from 4096.
  (func (export "schemify_call") (param $id i32) (param $ptr i32) (param $len i32) (result i64)
    (local $at i32)
    (if (local.get $id) (then (return (i64.const 6)))) ;; ptr 0, code 6: E_RANGE
    (local.set $at (i32.const 4096))
    (loop $digit
      (local.set $at (i32.sub (local.get $at) (i32.const 1)))
      (i32.store8 (local.get $at)
        (i32.add (i32.const 48) (i32.rem_u (local.get $len) (i32.const 10))))
      (local.set $len (i32.div_u (local.get $len) (i32.const 10)))
      (br_if $digit (local.get $len)))
    (call $pack (local.get $at) (i32.sub (i32.const 4096) (local.get $at)))))
```

Build:

```sh
wat2wasm hello.wat -o hello.wasm
```

### C (no SDK)

**Verified.** clang and lld 21.1.8.

`hello.c`

```c
#define EXPORT(name) __attribute__((export_name(name)))
typedef unsigned int u32;
typedef unsigned long long u64;

static char in[1 << 16];
static char digits[16];
static const char LOAD[] =
    "contribute commands\n"
    "  | command hello.run \"Say hello\"\n"
    "contribute functions\n"
    "  | function hello.bytes 0 1\n"
    "contribute ui\n"
    "  | node tools.hello item\n"
    "  |   parent menu.tools\n"
    "  |   label \"Say hello\"\n"
    "  |   command hello.run\n";
static const char HELLO[] = "log info \"hello from C\"\n";

static u64 pack(const char *p, u32 n) { return (u64)(u32)p << 32 | n; }

static int starts(const char *s, u32 n, const char *with) {
    for (u32 i = 0; with[i]; i++)
        if (i >= n || s[i] != with[i]) return 0;
    return 1;
}

EXPORT("schemify_abi") u32 abi(void) { return 1; }

/* One input buffer: the host uses it for one event or call at a time. 0 refuses the input. */
EXPORT("schemify_alloc") u32 alloc(u32 len) { return len > sizeof in ? 0 : (u32)in; }

EXPORT("schemify_on_event") u64 on_event(u32 ptr, u32 len) {
    const char *ev = (const char *)ptr;
    if (starts(ev, len, "event load\n")) return pack(LOAD, sizeof LOAD - 1);
    if (starts(ev, len, "event command hello.run")) return pack(HELLO, sizeof HELLO - 1);
    return 0;
}

/* hello.bytes(x): the length of the argument text, in decimal. */
EXPORT("schemify_call") u64 call(u32 fn_id, u32 ptr, u32 len) {
    if (fn_id != 0) return 6; /* pointer 0, code 6: E_RANGE */
    u32 at = sizeof digits;
    do digits[--at] = '0' + len % 10; while (len /= 10);
    return pack(digits + at, sizeof digits - at);
}
```

Build:

```sh
clang --target=wasm32 -O2 -nostdlib -Wl,--no-entry -o hello.wasm hello.c
```

## Process plugins

A process plugin speaks JSON lines over stdin and stdout ([abi.md](abi.md#11-process-plugins)). It needs no
library, and the SDK has nothing for it. Each plugin here does the same things:

- The function `demo.scale(a, b)` is `a * b`, and an error when `a` is negative.
- The short tool `demo.echo` gives its argument back.
- The long tool `demo.count` counts, with a progress line for each step.

All share this `tools.records`:

`tools.records`

```
schemify 1 tools

tool demo.echo
  effect read
  runs plugin
  field text str required "Text to give back."
  doc
    | Give the text back.
  example
    | {"text":"hi"}

tool demo.count
  effect read
  runs plugin
  long
  field n int 1 1000 required "How far to count."
  doc
    | Count to n, one progress line per step.
  example
    | {"n":3}
```

and a manifest that differs only in its `child` and `grant` lines:

`schemify.project`

```
schemify 1 project

plugin demo path pyshim.wasm
  prefix demo
  tools tools.records
  child python3 plugin.py
  grant spawn:python3
```

`pyshim.wasm` is the shared container. Copy it into the package as
[abi.md](abi.md#2-the-package-and-its-manifest) says. Its name does not mean Python: it serves a child
in any language.

The person must grant the `spawn:` word, or the host refuses to start the child. In `init.lua`:

```lua
schemify.pack.add {
  { path = "/home/me/demo", name = "demo", grant = { "spawn:python3" } },
}
```

Verified means: without the grant the host refused the plugin. With it, the child started in the Linux
sandbox, `demo.scale(2.5, 4)` was 10, a negative `a` gave error X010 with its message, a call with one
argument gave X008, `demo.echo` and `demo.count` answered, an unknown tool got an error, and the child
was never restarted.

Things that go wrong in every language:

- **Buffered output.** Flush after every line.
- **Printing to stdout.** It is the protocol. Log to a file in the operation directory. stderr is
  thrown away.
- **Not reading stdin while working.** Put long work on a thread, as Python, Node, Go and Ruby do here.
  The C, Rust and Perl plugins run their long tool inline, which is fine only because it is quick.
- **A compiled program** fits one platform. Build it for each, or have the person install it on PATH and
  write `child mytool` with `grant spawn:mytool`.

### Python

**Verified.** Python 3.14.10. Standard library only.

```
  child python3 plugin.py
  grant spawn:python3
```

`plugin.py`

```python
import json, sys, threading

lock = threading.Lock()

def send(obj):
    with lock:
        print(json.dumps(obj), flush=True)

def scale(a, b):
    if a < 0:
        raise ValueError("demo.scale: a must not be negative")
    return a * b

def count(rid, n):                      # a long tool, on its own thread
    for i in range(n):
        send({"id": rid, "progress": f"step {i + 1} of {n}"})
    send({"id": rid, "result": {"counted": n}})

hello = json.loads(sys.stdin.readline())  # {"abi":1,"root":"...","op_dir":"..."}
send({"abi": 1, "prefix": "demo",
      "functions": [{"name": "scale", "arity": [2, 2]}],
      "tools": ["demo.echo", "demo.count"]})
for line in sys.stdin:
    req = json.loads(line)
    if "id" not in req:
        continue                        # an event: no answer
    rid = req["id"]
    try:
        if req.get("fn") == "scale":
            send({"id": rid, "ok": scale(*req["args"])})
        elif req.get("tool") == "demo.echo":
            send({"id": rid, "result": {"echo": req["args"]["text"]}})
        elif req.get("tool") == "demo.count":
            threading.Thread(target=count, args=(rid, int(req["args"]["n"]))).start()
        else:
            send({"id": rid, "err": {"code": "X010", "msg": "demo: unknown request"}})
    except Exception as e:
        send({"id": rid, "err": {"code": "X010", "msg": str(e)}})
```

### Node (JavaScript)

**Verified.** Node 24.22.3. No packages.

```
  child node plugin.js
  grant spawn:node
```

`plugin.js`

```js
const lines = require('node:readline').createInterface({ input: process.stdin });
const send = (o) => process.stdout.write(JSON.stringify(o) + '\n');

function scale([a, b]) {
  if (a < 0) throw new Error('demo.scale: a must not be negative');
  return a * b;
}

async function count(id, n) {           // a long tool: other requests are served meanwhile
  for (let i = 1; i <= n; i++) {
    send({ id, progress: `step ${i} of ${n}` });
    await new Promise((r) => setTimeout(r, 10));
  }
  send({ id, result: { counted: n } });
}

let hello = null;
lines.on('line', (line) => {
  const req = JSON.parse(line);
  if (!hello) {                         // {"abi":1,"root":"...","op_dir":"..."}
    hello = req;
    send({ abi: 1, prefix: 'demo', functions: [{ name: 'scale', arity: [2, 2] }],
           tools: ['demo.echo', 'demo.count'] });
    return;
  }
  const { id } = req;
  if (id === undefined) return;         // an event: no answer
  try {
    if (req.fn === 'scale') send({ id, ok: scale(req.args) });
    else if (req.tool === 'demo.echo') send({ id, result: { echo: req.args.text } });
    else if (req.tool === 'demo.count') count(id, req.args.n);
    else throw new Error('demo: unknown request');
  } catch (e) {
    send({ id, err: { code: 'X010', msg: e.message } });
  }
});
```

### Go (process)

**Verified.** Go 1.27.4. Standard library only.

```
  child ./plugin
  grant spawn:plugin
```

`plugin.go`

```go
package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"sync"
)

type object = map[string]any

type request struct {
	ID   *uint32         `json:"id"`
	Fn   string          `json:"fn"`
	Tool string          `json:"tool"`
	Args json.RawMessage `json:"args"`
}

var lock sync.Mutex

func send(v any) {
	line, _ := json.Marshal(v)
	lock.Lock()
	defer lock.Unlock()
	os.Stdout.Write(append(line, '\n'))
}

func fail(id uint32, msg string) {
	send(object{"id": id, "err": object{"code": "X010", "msg": msg}})
}

func count(id uint32, n int) { // a long tool, on its own goroutine
	for i := 1; i <= n; i++ {
		send(object{"id": id, "progress": fmt.Sprintf("step %d of %d", i, n)})
	}
	send(object{"id": id, "result": object{"counted": n}})
}

func main() {
	in := bufio.NewScanner(os.Stdin)
	in.Buffer(make([]byte, 0, 1<<17), 1<<17) // a line is at most 64 KiB
	in.Scan()                                // {"abi":1,"root":"...","op_dir":"..."}
	send(object{
		"abi": 1, "prefix": "demo",
		"functions": []object{{"name": "scale", "arity": []int{2, 2}}},
		"tools":     []string{"demo.echo", "demo.count"},
	})
	for in.Scan() {
		var r request
		if json.Unmarshal(in.Bytes(), &r) != nil || r.ID == nil {
			continue // an event: no answer
		}
		switch {
		case r.Fn == "scale":
			var a [2]float64
			if json.Unmarshal(r.Args, &a) != nil {
				send(object{"id": *r.ID, "err": object{"code": "X003", "msg": "demo.scale: numbers only"}})
			} else if a[0] < 0 {
				fail(*r.ID, "demo.scale: a must not be negative")
			} else {
				send(object{"id": *r.ID, "ok": a[0] * a[1]})
			}
		case r.Tool == "demo.echo":
			var a struct{ Text string }
			json.Unmarshal(r.Args, &a)
			send(object{"id": *r.ID, "result": object{"echo": a.Text}})
		case r.Tool == "demo.count":
			var a struct{ N float64 }
			json.Unmarshal(r.Args, &a)
			go count(*r.ID, int(a.N))
		default:
			fail(*r.ID, "demo: unknown request")
		}
	}
}
```

Build:

```sh
CGO_ENABLED=0 GO111MODULE=off go build -o plugin plugin.go
```

### C (process)

**Verified.** GCC 16.2.0. It finds keys by searching the line, which works for the lines the host writes for these tools. Use a JSON library for anything more.

```
  child ./plugin
  grant spawn:plugin
```

`plugin.c`

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static char line[1 << 17];              /* a line is at most 64 KiB */

/* The text after the first `"key":` of the line, or NULL. Enough for the lines the host
   writes; use a JSON library for arguments of your own with quotes and nesting in them. */
static char *after(const char *key) {
    char *p = strstr(line, key);
    return p ? p + strlen(key) : NULL;
}

int main(void) {
    setvbuf(stdout, NULL, _IOLBF, 0);   /* flush at every newline */
    if (!fgets(line, sizeof line, stdin)) return 1; /* {"abi":1,"root":"...","op_dir":"..."} */
    puts("{\"abi\":1,\"prefix\":\"demo\",\"functions\":[{\"name\":\"scale\",\"arity\":[2,2]}],"
         "\"tools\":[\"demo.echo\",\"demo.count\"]}");
    while (fgets(line, sizeof line, stdin)) {
        char *id_text = after("\"id\":");
        char *args = after("\"args\":");
        if (!id_text || !args) continue; /* an event: no answer */
        unsigned long id = strtoul(id_text, NULL, 10);
        if (after("\"fn\":\"scale\"")) {
            char *end;
            double a = strtod(args + 1, &end), b = strtod(end + 1, NULL);
            if (end == args + 1)
                printf("{\"id\":%lu,\"err\":{\"code\":\"X003\",\"msg\":\"demo.scale: numbers only\"}}\n", id);
            else if (a < 0)
                printf("{\"id\":%lu,\"err\":{\"code\":\"X010\",\"msg\":\"demo.scale: a must not be negative\"}}\n", id);
            else
                printf("{\"id\":%lu,\"ok\":%.17g}\n", id, a * b);
        } else if (after("\"tool\":\"demo.echo\"")) {
            /* the arguments are the rest of the line, less its closing brace: give them back */
            args[strcspn(args, "\n")] = 0;
            args[strlen(args) - 1] = 0;
            printf("{\"id\":%lu,\"result\":{\"args\":%s}}\n", id, args);
        } else if (after("\"tool\":\"demo.count\"")) {
            char *n_text = strstr(args, "\"n\":");
            int n = n_text ? atoi(n_text + 4) : 0;
            for (int i = 1; i <= n; i++)
                printf("{\"id\":%lu,\"progress\":\"step %d of %d\"}\n", id, i, n);
            printf("{\"id\":%lu,\"result\":{\"counted\":%d}}\n", id, n);
        } else {
            printf("{\"id\":%lu,\"err\":{\"code\":\"X010\",\"msg\":\"demo: unknown request\"}}\n", id);
        }
    }
    return 0;
}
```

Build:

```sh
cc -O2 -Wall -o plugin plugin.c
```

### Rust (process)

**Verified.** rustc 1.99.1. No crates. The same note as for C: use a JSON crate for real arguments.

```
  child ./plugin
  grant spawn:plugin
```

`plugin.rs`

```rust
use std::io::{self, BufRead, Write};

/// The text after the first `key` of `line`. Enough for the lines the host writes; use a JSON
/// crate for arguments of your own with quotes and nesting in them.
fn after<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    line.find(key).map(|i| &line[i + key.len()..])
}

fn number(s: &str) -> &str {
    let end = s.find(|c: char| !(c.is_ascii_digit() || "+-.eE".contains(c)));
    &s[..end.unwrap_or(s.len())]
}

fn main() -> io::Result<()> {
    let mut out = io::stdout(); // line-buffered: every `writeln!` is flushed
    let mut lines = io::stdin().lock().lines();
    lines.next(); // {"abi":1,"root":"...","op_dir":"..."}
    writeln!(out, r#"{{"abi":1,"prefix":"demo","functions":[{{"name":"scale","arity":[2,2]}}],"tools":["demo.echo","demo.count"]}}"#)?;
    for line in lines {
        let line = line?;
        let (Some(id), Some(args)) = (after(&line, "\"id\":"), after(&line, "\"args\":")) else {
            continue; // an event: no answer
        };
        let id = number(id);
        if line.contains("\"fn\":\"scale\"") {
            let nums: Vec<f64> =
                args[1..].split(',').filter_map(|w| number(w).parse().ok()).collect();
            match nums[..] {
                [a, _] if a < 0.0 => writeln!(out, r#"{{"id":{id},"err":{{"code":"X010","msg":"demo.scale: a must not be negative"}}}}"#)?,
                [a, b] => writeln!(out, r#"{{"id":{id},"ok":{}}}"#, a * b)?,
                _ => writeln!(out, r#"{{"id":{id},"err":{{"code":"X003","msg":"demo.scale: numbers only"}}}}"#)?,
            }
        } else if line.contains("\"tool\":\"demo.echo\"") {
            // the arguments are the rest of the line, less its closing brace: give them back
            writeln!(out, r#"{{"id":{id},"result":{{"args":{}}}}}"#, &args[..args.len() - 1])?;
        } else if line.contains("\"tool\":\"demo.count\"") {
            let n: u32 = after(args, "\"n\":").and_then(|s| number(s).parse().ok()).unwrap_or(0);
            for i in 1..=n {
                writeln!(out, r#"{{"id":{id},"progress":"step {i} of {n}"}}"#)?;
            }
            writeln!(out, r#"{{"id":{id},"result":{{"counted":{n}}}}}"#)?;
        } else {
            writeln!(out, r#"{{"id":{id},"err":{{"code":"X010","msg":"demo: unknown request"}}}}"#)?;
        }
    }
    Ok(())
}
```

Build:

```sh
rustc -O -o plugin plugin.rs
```

### Perl

**Verified.** Perl 5.42.3. `JSON::PP` comes with Perl.

```
  child perl plugin.pl
  grant spawn:perl
```

`plugin.pl`

```perl
use strict;
use warnings;
use JSON::PP;

$| = 1;                                 # flush at every print
my $json = JSON::PP->new->utf8;
sub send_line { print $json->encode($_[0]), "\n" }

<STDIN>;                                # {"abi":1,"root":"...","op_dir":"..."}
send_line({ abi => 1, prefix => 'demo', functions => [{ name => 'scale', arity => [2, 2] }],
            tools => ['demo.echo', 'demo.count'] });
while (my $line = <STDIN>) {
    my $r = $json->decode($line);
    next unless defined $r->{id};       # an event: no answer
    my ($id, $fn, $tool, $args) = ($r->{id}, $r->{fn} // '', $r->{tool} // '', $r->{args});
    if ($fn eq 'scale') {
        my ($x, $y) = @$args;
        if ($x < 0) {
            send_line({ id => $id,
                        err => { code => 'X010', msg => 'demo.scale: a must not be negative' } });
        } else {
            send_line({ id => $id, ok => 0 + $x * $y });
        }
    } elsif ($tool eq 'demo.echo') {
        send_line({ id => $id, result => { echo => $args->{text} } });
    } elsif ($tool eq 'demo.count') {
        my $n = $args->{n};
        send_line({ id => $id, progress => "step $_ of $n" }) for 1 .. $n;
        send_line({ id => $id, result => { counted => 0 + $n } });
    } else {
        send_line({ id => $id, err => { code => 'X010', msg => 'demo: unknown request' } });
    }
}
```

### Ruby

**Verified.** Ruby 3.4.13. Standard library only.

```
  child ruby plugin.rb
  grant spawn:ruby
```

`plugin.rb`

```ruby
require 'json'

$stdout.sync = true                     # flush at every line
LOCK = Mutex.new
def send_line(obj) = LOCK.synchronize { puts JSON.generate(obj) }

def scale(a, b)
  raise 'demo.scale: a must not be negative' if a < 0
  a * b
end

$stdin.gets                             # {"abi":1,"root":"...","op_dir":"..."}
send_line(abi: 1, prefix: 'demo', functions: [{ name: 'scale', arity: [2, 2] }],
          tools: %w[demo.echo demo.count])
while (line = $stdin.gets)
  r = JSON.parse(line)
  id = r['id'] or next                  # an event: no answer
  begin
    if r['fn'] == 'scale'
      send_line(id:, ok: scale(*r['args']))
    elsif r['tool'] == 'demo.echo'
      send_line(id:, result: { echo: r['args']['text'] })
    elsif r['tool'] == 'demo.count'
      Thread.new(id, r['args']['n'].to_i) do |i, n|   # a long tool, on its own thread
        (1..n).each { |k| send_line(id: i, progress: "step #{k} of #{n}") }
        send_line(id: i, result: { counted: n })
      end
    else
      raise 'demo: unknown request'
    end
  rescue StandardError => e
    send_line(id:, err: { code: 'X010', msg: e.message })
  end
end
```


## Languages without an example

| Language | Wasm module | Process plugin |
|---|---|---|
| Swift | **Not verified.** The SDK was tried with Swift 6.4.2 from nixpkgs, which has no Embedded Swift library for wasm32, so nothing was built | Not verified. Should work |
| Standard Go | No: its wasm targets import WASI or JS. Use TinyGo | Verified above |
| Plain JavaScript | No: JS engines for wasm need WASI. Use AssemblyScript | Verified above (Node) |
| Python | No: CPython for wasm needs WASI | Verified above |
| C++, Zig, D, Nim, Odin, Haskell, OCaml, Java, C#, Julia, Lua, Tcl | See above for the first five. Not known for the others | Not verified. Should work: any program that reads and writes lines |

A language that links wasm objects can bind the C interface as the D plugin does. One that cannot, but can
import functions from a named module, can use the merge route: declare the `sfy_*` functions as imports
from `schemify_core`.

The templates in [`examples/plugins`](../../examples/plugins), which `schemify plugin new` copies, are built
on this SDK. There is no template for a process plugin: start from this page.
