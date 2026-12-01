# Plugin ABI, version 1

This page is the contract between Schemify and a plugin. It is complete: you can write a plugin
in any language from this page alone. For wasm modules there is also an SDK, a library with a C
interface ([section 18](#18-the-sdks-c-interface)). You do not have to use it: the contract is what
crosses the module boundary. [languages.md](languages.md) has a small working plugin in each of
several languages. [publishing.md](publishing.md) covers releases and the store.
[company.md](company.md) covers private distribution.

"Must" is a rule. If the host breaks one, that is a bug in Schemify. "In this release" marks
behaviour that is not part of the contract and may change.

## Contents

1. [Two kinds of plugin](#1-two-kinds-of-plugin)
2. [The package and its manifest](#2-the-package-and-its-manifest)
3. [Grants](#3-grants)
4. [Line records: the text encoding](#4-line-records-the-text-encoding)
5. [Wasm modules: exports, memory, calls](#5-wasm-modules-exports-memory-calls)
6. [Wasm modules: imports](#6-wasm-modules-imports)
7. [Wasm modules: snapshot tables](#7-wasm-modules-snapshot-tables)
8. [Wasm modules: events](#8-wasm-modules-events)
9. [Wasm modules: output records](#9-wasm-modules-output-records)
10. [Wasm modules: expression functions](#10-wasm-modules-expression-functions)
11. [Process plugins](#11-process-plugins)
12. [Agent tools: `tools.records`](#12-agent-tools-toolsrecords)
13. [Skill and Python directory](#13-skill-and-python-directory)
14. [Error codes](#14-error-codes)
15. [Limits](#15-limits)
16. [Versions and compatibility](#16-versions-and-compatibility)
17. [Not working in this release](#17-not-working-in-this-release)
18. [The SDK's C interface](#18-the-sdks-c-interface)

## 1. Two kinds of plugin

| | Wasm module | Process plugin |
|---|---|---|
| What runs | A core WebAssembly module inside Schemify | Your program, as a child process |
| Language | Any that compiles to core wasm32 with no WASI and no JS | Any that reads stdin and writes stdout |
| Talks by | Function exports and imports, shared memory | JSON lines over stdin and stdout |
| Isolation | Full. It can only call the imports on this page | The program is native code. Linux confines its files (and TCP) by its grants. Other systems do not confine it |
| Expression functions | Yes | Yes |
| Menus, commands, keys, options, marks | Yes | Not by itself. Its package may carry a wasm module that does |
| Read the open design | Yes (snapshot tables) | Only the project files, with `read_project` |
| Change the design | Yes (`edit` records) | No |
| Agent tools | No | Yes |
| Editor events | Yes | Five of them |
| Works on every platform from one build | Yes | Only if your program does |

Choose a **wasm module** when the plugin works on the open design or the UI, or computes a value.
It needs no trust in your code.

Choose a **process plugin** when you need a native library, a Python package, a simulator, or
agent tools. The person who installs it must agree to run your program
([Grants](#3-grants)).

A process plugin is a package with a wasm module and a *child*. The module can be the shared
container `pyshim.wasm`, which needs no code from you, or a module of your own. A package with
its own module and a child gets both columns of the table.

## 2. The package and its manifest

A package is a directory. Its manifest is the file `schemify.project`.

A wasm module:

```
schemify 1 project

plugin hello path hello.wasm
  grant read_project
  fuel 500000000
```

A process plugin:

```
schemify 1 project

plugin demo path pyshim.wasm
  child python3 plugin.py
  prefix demo
  tools tools.records
  skill skill.md
  python lib
  version 1.2.3
  grant spawn:python3
  grant read:PDK_ROOT
```

Line 1 must be `schemify 1 project`. The first `plugin` record is the package. Its form is
`plugin <name>` or `plugin <name> path <file>`. Attribute lines are indented by two spaces. Text
follows the rules of [section 4](#4-line-records-the-text-encoding).

| Attribute | Values | Meaning |
|---|---|---|
| `path` (on the record line) | one file | The wasm module. Inside the package: not absolute, no `..` |
| `grant` | one grant | A capability the package asks for. Repeat the line for each |
| `fuel` | one whole number | Fuel for each event and call. Must be at least 1. Default 100000000. The first `fuel` line counts. Used only by a package with no `child` |
| `child` | program, then arguments | The command of a process plugin |
| `prefix` | one word | The namespace of the child's functions and tools. A `child` needs it |
| `tools` | one file | The child's agent tools ([section 12](#12-agent-tools-toolsrecords)). Read only with a `child` |
| `skill` | one file | Text for the agent ([section 13](#13-skill-and-python-directory)) |
| `python` | one directory | Python modules ([section 13](#13-skill-and-python-directory)) |
| `version` | `x.y.z` | The version shown to the agent. The first `## x.y.z` heading of `CHANGELOG.md` wins over it |

Rules:

- `tools`, `skill` and `python` name things inside the package: not absolute, no `..` anywhere.
- A `child` needs `path <module>` and a `prefix`.
- A package with no `path` needs a `skill` or a `python`.
- Attributes not in the table are ignored.
- With no `schemify.project`, the module is `<name>.wasm` and the package asks for exactly what
  the person grants. Such a package has no child.

To try a package, name its directory in `init.lua`:

```lua
schemify.pack.add {
  { path = "/home/me/demo", name = "demo", grant = { "spawn:python3" } },
}
```

`name` is the package's name. A spec may also set `fuel`, from 1000000 to 100000000000. It
replaces the manifest's.

**The container module.** A module named `pyshim.wasm` may be left out of the directory: the app
supplies its own when it loads the plugin. In this release `schemify pack sync` still requires
the file, so ship it. Copy it from the app:
`share/schemify/python/cktimg_plugin/pyshim.wasm` beside the `schemify` program's `bin`
directory.

**Package files.** In this release `schemify plugin pack`, a `url` spec and a store release of a
single file carry the wasm module, not the child's files. Install a process plugin from a git
repository or a `path`. See [publishing.md](publishing.md).

## 3. Grants

A grant is one word. The manifest asks for grants. The person gives grants in their `grant` list.
The plugin gets those that are in **both**.

| Grant | Wasm module | Child process (Linux sandbox) |
|---|---|---|
| `read_project` | `fs_read`, `fs_list` of project paths | Reads the project directory |
| `write_project` | `fs_write`, `fs_remove` | Reads and writes the project directory |
| `spawn:<program>` | `spawn` of exactly that program, sandboxed | Consent to run the child, or the directory of another program it runs |
| `network` | `fetch` | TCP stays open |
| `clipboard` | `clipboard_get`, `clipboard_set` | No effect |
| `read:<NAME>` | `fs_read`, `fs_list` under the directory in environment variable `NAME` | The variable `NAME` is passed on, and the absolute paths in it (separated by `:`) are readable |
| `commands` | The `command` output record | No effect |

Exact forms:

- `<program>` is one bare value with no `/` and no `\`.
- `<NAME>` is `[A-Z_][A-Z0-9_]*`, 1 to 64 bytes.
- The other grants take no argument: `network:x` is malformed.
- A manifest may ask for `read:*`. It means "any `read:<NAME>` the person gives". It is not a
  grant by itself.
- A granted word that is malformed or unknown stops the module from loading (`E_PARSE`).

**Consent for a child.** The host refuses to start a child unless the package is granted
`spawn:<program>`, where `<program>` is the last path part of the first word of `child`. For
`child python3 plugin.py` it is `spawn:python3`. For `child ./plugin` it is `spawn:plugin`. The
manifest must ask for it and the person must give it. The refusal reads:

```
demo: its child runs `python3`: grant spawn:python3 in its schemify.pack.add spec
```

A store release may list at most 16 grants.

## 4. Line records: the text encoding

Wasm events and output, contribution sets and the manifest use one text form. It is UTF-8.

A **record** is a line that starts in column 0, plus the indented or blank lines after it. The
record ends at its last line that is not blank. Blank lines and lines that start with `#` in
column 0 are skipped between records. Lines end with LF. A CR before the LF is dropped.

A record's first line is a **word**, then values separated by spaces or tabs.

- Word: an ASCII letter, then ASCII letters, digits, `_`, `-`, `.` or `:`.
- **Bare value**: one or more bytes, none of them a space or a control byte (0x00 to 0x20, and
  0x7f), `"` or `\`. It must not start with `#` or `|`. Bytes of 0x80 and up are allowed.
- **Quoted value**: `"` ... `"`. The escapes are `\"`, `\\`, `\n`, `\t` and `\u{H}`, where `H` is
  1 to 6 hex digits naming a Unicode scalar value. There are no others. A raw CR or LF inside is
  an error. The empty string is `""`.

After a value comes a space, a tab or the end of the line.

Indented lines are one of:

- an attribute: a word and its values: `  vary vdd 1.8`
- a **verbatim** line: `|`, then nothing, or a space and text to the end of the line: `  | text`.
  Nothing in the text is escaped.
- a comment: `  # text`

A **body** is the verbatim lines of a record joined with LF. It is how one record carries another
record's text:

```
contribute commands
  | command hello.run "Say hello"
  | command hello.bye "Say goodbye"
```

Integers are an optional `+` (and `-` where the type is signed) and decimal digits. Any value may
be quoted, numbers too.

To write a value: if every byte is legal in a bare value and the first is not `#` or `|`, write
it as it is. Otherwise quote it, with `"`, `\`, LF and TAB as above and every other control byte
as `\u{H}`. Always quote the empty string. Never put a NUL byte in a record.

## 5. Wasm modules: exports, memory, calls

### 5.1 The module

A core WebAssembly module for wasm32.

- It must import nothing but the functions of [section 6](#6-wasm-modules-imports), all from
  module `schemify`. Any other import refuses the module (`E_MODULE`). A WASI import, or
  `env.abort`, is the usual mistake: a runtime or a libc came along.
- Accepted features: bulk memory, sign extension, non-trapping float-to-int, multi-value,
  reference types, tail calls.
- Refused: SIMD, exceptions, 64-bit memory.
- One memory, at most 256 MiB. `memory.grow` past that returns -1. At most 4 tables, with at most
  1048576 elements in each.
- The start function (the wasm `start` section) runs at load. The host calls **nothing else**
  before your exports. It does not call `_initialize`, `_start` or `main`. If your toolchain puts
  its set-up in `_initialize`, call it yourself the first time `schemify_alloc` runs.

### 5.2 Exports

| Export | Type | Meaning |
|---|---|---|
| `memory` | memory | The linear memory. Required |
| `schemify_abi` | `() -> i32` | Returns 1. Required. Any other value: `E_VERSION` |
| `schemify_alloc` | `(len: i32) -> i32` | Address of `len` bytes the host may write. 0 refuses (`E_SPACE`). Required |
| `schemify_on_event` | `(ptr: i32, len: i32) -> i64` | Handle one event. Returns the output. Required |
| `schemify_call` | `(fn: i32, ptr: i32, len: i32) -> i64` | Evaluate one expression function. Optional |

All `i32` here are unsigned. An export of the wrong type refuses the module (`E_MODULE`), and so
does a missing required one. Extra exports are ignored.

### 5.3 One event

```
ptr    = schemify_alloc(len)          exactly once
         the host writes len bytes at ptr
packed = schemify_on_event(ptr, len)
         the host copies the output
```

Because `schemify_alloc` is called exactly once for each event and each call, you may hand out the
same static buffer every time. Nothing is freed. The input is yours until you return. Copy what
you keep.

The return value packs the output's address and length:

```
packed = (address << 32) | length
```

| `address` | `length` | Meaning |
|---|---|---|
| 0 | 0 | No output |
| 0 | not 0 | `E_RANGE`: the event is aborted |
| not 0 | n | n bytes of output records at `address` |

The output must stay in place until your next export is called. It is at most 16 MiB.

One event runs at a time. The host never calls back into the module from an import.

### 5.4 Fuel

Each event and each function call gets a budget of fuel (default 100000000, or what the manifest
or the person set). It covers `schemify_alloc` and the export. Loading gets the same budget for
the start function and `schemify_abi`. Instructions cost fuel. An import that moves bytes costs 1
more for every 8 bytes.

Running out is `E_FUEL`. A wasm trap is `E_TRAP`. Both **abort** the event: its output and every
request it made through imports are dropped, and the fault is reported to the person. The plugin
stays loaded, with its memory as the trap left it.

A plugin whose events and calls abort 8 times in a row is **quarantined**: it is unloaded without
an `unload` event. One call that completes resets the count.

A plugin with more fuel than the default runs its events on its own thread, so a long one does not
stop the editor. It reads a copy of the tables. Events that arrive meanwhile wait, at most 1024.
Its functions answer nothing until the event ends.

## 6. Wasm modules: imports

Import module: `schemify`. Every parameter and result is `i32`. Pairs named `x, x_len` are an
address and a byte length in your memory. A length of 0 may have any address.

A result of 0 or more is a value. A negative result is the negated code of
[section 14](#14-error-codes).

Imports work only inside `schemify_on_event`. In the start function, in `schemify_abi` and in
`schemify_call` each returns `-E_DENIED`, and `log` does nothing.

### 6.1 Reading and logging

| Import | Signature |
|---|---|
| `table_len` | `(table) -> rows` |
| `table_epoch` | `(table) -> epoch` |
| `read_column` | `(table, column, start, count, dst, dst_len) -> bytes` |
| `read_strings` | `(table, column, start, count, dst, dst_len) -> bytes` |
| `eval` | `(doc, expr, expr_len) -> handle` |
| `log` | `(level, text, text_len)` with no result |
| `licensed` | `(sku, sku_len) -> 0 or 1` |

**`table_len`**: the number of rows. `E_TABLE` for an unknown table.

**`table_epoch`**: a 31-bit number that changes when the table is filled again. Use it to skip
work. It wraps.

**`read_column`** copies rows `start` to `start + count - 1` of a fixed-width column, little-endian
and packed. `E_COLUMN` for an unknown column or a string column. `E_RANGE` for rows past the end,
or a `dst` outside your memory.

**`read_strings`** does the same for a string column. Each row is a `u32` byte length
(little-endian, not aligned), then that many UTF-8 bytes. `E_COLUMN` for a fixed-width column.

**When `dst` is too small**, both reads return `-E_SPACE`. If `dst_len` is at least 4, the size you
need is written to the first 4 bytes of `dst` (`u32`, little-endian). Ask again with a bigger
buffer.

**`eval`** evaluates an expression in the scope of document `doc` (a `docs.handle`): its parameters
and variables at their default values. At most 64 KiB, UTF-8. `E_GONE` if the document is not
open. The answer comes later as an `io_done` event with the returned handle. Its status is 0 and
its bytes are one value: a number, `true`, `false`, a quoted string, or `re+imi` for a complex
number. An expression error has status `-E_PARSE` and the text `<X code>: <message>`.

**`log`**: level 0 error, 1 warn, 2 info, 3 debug. At most 4 KiB is kept. It is shown only if the
event completes.

**`licensed`**: 1 if the app verified a purchase of `sku` for this package, else 0. A name over 64
bytes answers 0. See [section 17](#17-not-working-in-this-release).

### 6.2 Files, programs, network, clipboard

| Import | Signature | Grant |
|---|---|---|
| `fs_read` | `(path, path_len) -> handle` | `read_project` or `read:<NAME>` |
| `fs_list` | `(path, path_len) -> handle` | `read_project` or `read:<NAME>` |
| `fs_write` | `(path, path_len, data, data_len) -> handle` | `write_project` |
| `fs_remove` | `(path, path_len) -> handle` | `write_project` |
| `spawn` | `(argv, argv_len, stdin, stdin_len) -> handle` | `spawn:<program>` |
| `fetch` | `(url, url_len, body, body_len) -> handle` | `network` |
| `clipboard_get` | `() -> handle` | `clipboard` |
| `clipboard_set` | `(text, text_len) -> handle` | `clipboard` |

None of these waits. Each returns a positive **handle** at once. The answer is a later
`io_done <handle> <status>` event with a byte payload. Handles start at 1, count up, are shared
with `eval`, and are never reused. Requests of an event that aborts are dropped and get no answer.

The import itself returns `-E_DENIED` without the grant or for a refused path, `-E_PARSE` for text
that is not UTF-8 or a malformed `argv`, `-E_RANGE` for a buffer outside memory, and `-E_SPACE`
when a path, URL or argv is over 8 KiB, the data is over 64 MiB, or this frame's queue of 256 is
full. A denial is also reported to the person.

**Paths** are relative to the project: `/` between parts, no leading `/`, no `\`, `:` or NUL, no
empty part, no `.` or `..`, no part that starts with `${`, at most 4096 bytes. Anything else is
`E_DENIED`. A symbolic link that leads out of the project is refused when the request runs.

`fs_read` and `fs_list` also take `${NAME}` and `${NAME}/<path>` with the grant `read:<NAME>`.

| Request | `io_done` on success | On failure |
|---|---|---|
| `fs_read` | status 0, the file's bytes | `-E_GONE` and a text |
| `fs_list` | status 0, one path per line, relative to the directory: the files below it in name order, 8 levels deep, at most 65536. Names that start with `.` and `target` are left out | `-E_GONE` and a text |
| `fs_write` | status 0. The file is replaced as a whole | `-E_DENIED` and a text |
| `fs_remove` | status 0 | `-E_GONE` if nothing was there, else `-E_DENIED` |
| `spawn` | the exit status, stdout then stderr | `-E_GONE` if it cannot start, `-E_SPACE` past 256 programs at once or 64 arguments |

A `spawn` ended by a signal has status -1, the same number as `-E_DENIED`.

**`fs_remove`** removes a file or a whole directory. It works only strictly inside `.schemify/`, and
never on a path whose last part is `schemify.project` or `schemify.lock`.

**`fs_write`** of `schemify.project` or `schemify.lock` reloads the project before the answer.

**`spawn`**: `argv` is one line of values ([section 4](#4-line-records-the-text-encoding)):
`ngspice -b "my deck.cir"`. The first value must equal a granted program exactly. It is looked up
on `PATH`, after the person's own program settings. It runs in the project directory, in the same sandbox as a child process
([table](#3-grants)): a clean environment, and only what the plugin's grants name. What differs:

- It writes the project only with `write_project`. Its `HOME` and `TMPDIR` are a directory of the
  plugin's own outside the project, kept between runs.
- `git`, `jj`, `hg`, `svn` and `p4` find the person's settings: those programs get the real `HOME`
  and may read their own files in it (git: `.gitconfig` and `.config/git/`), nothing else there. A
  file those include is not readable.
- With `read_project`, `git`, `jj`, `hg` and `svn` may read their repository's metadata when it is
  above the project or elsewhere (a git worktree or submodule). They never write it there.
- A server needs `network`. A variable such as `P4PORT` needs its `read:` grant.
- The sandbox needs `python3` on `PATH`. Without it `spawn` answers `-E_GONE` and says so. On macOS,
  Windows and Linux without Landlock there is no sandbox: the program gets the same environment and
  runs as the person. Do not rely on either.
- A program with `write_project` can write `.git/hooks` and `.git/config` inside the project, which
  the person's own git obeys later.

`stdin` is written to it and closed. An empty `argv` with the data `keep-alive` is different: it
attaches to the package's running child and answers with the child's hello line, or `-E_GONE`. It
needs any `spawn` grant. That is all `pyshim.wasm` does. You do not need it.

Sizes of the answers are bounded only by the 64 MiB event limit and by what `schemify_alloc`
accepts. If it returns 0 the event is lost (`E_SPACE`) and counts as an abort.

## 7. Wasm modules: snapshot tables

A table's id is its number below. A column's id is its position, counted from 0. Types: `u8`,
`u16`, `u32`, `i32` (fixed width) and `str`.

| Id | Table | Columns |
|---|---|---|
| 0 | `docs` | 0 `handle` u32, 1 `kind` u8, 2 `dirty` u8, 3 `path` str, 4 `cell` str |
| 1 | `instances` | 0 `doc` u32, 1 `id` u32, 2 `x` i32, 3 `y` i32, 4 `orient` u8, 5 `cell` str, 6 `name` str |
| 2 | `wires` | 0 `doc` u32, 1 `id` u32, 2 `x1` i32, 3 `y1` i32, 4 `x2` i32, 5 `y2` i32, 6 `net` u32 |
| 3 | `labels` | 0 `doc` u32, 1 `id` u32, 2 `x` i32, 3 `y` i32, 4 `net` u32, 5 `text` str |
| 4 | `nets` | 0 `name` str, 1 `width` u16, 2 `global` u8, 3 `pin_count` u32 |
| 5 | `inst_params` | 0 `inst_row` u32, 1 `name` str, 2 `value` str, 3 `source` u8 |
| 6 | `paths` | 0 `path` str, 1 `cell` str, 2 `impl` str, 3 `parent` u32 |
| 7 | `name_map` | 0 `path` str, 1 `emitted` str |
| 8 | `violations` | 0 `code` str, 1 `severity` u8, 2 `object` u32, 3 `param` str |
| 9 | `doc_vars` | 0 `name` str, 1 `expr` str, 2 `value` str |
| 10 | `bench_specs` | 0 `name` str, 1 `expr` str, 2 `min` str, 3 `max` str |
| 11 | `bench_outputs` | 0 `name` str, 1 `expr` str, 2 `min` str, 3 `max` str |
| 12 | `results` | 0 `job` u32, 1 `output` str, 2 `value` str, 3 `pass` u8 |
| 13 | `selection` | 0 `doc` u32, 1 `id` u32 |
| 14 | `ui_nodes` | 0 `id` str, 1 `kind` u8, 2 `parent` str, 3 `owner` u16 |
| 15 | `tabs` | 0 `doc` u32, 1 `title` str, 2 `active` u8, 3 `dirty` u8, 4 `symbol` u8, 5 `text` u8 |
| 16 | `tool` | 0 `name` str, 1 `owner` u32 |
| 17 | `status` | 0 `x` i32, 1 `y` i32, 2 `selected` u32, 3 `path` str, 4 `message` str |
| 18 | `options` | 0 `name` str, 1 `value` str |
| 19 | `camera` | 0 `x` i32, 1 `y` i32, 2 `scale` u32 |
| 20 | `dialog` | 0 `kind` str, 1 `purpose` str, 2 `title` str, 3 `text` str, 4 `note` str |
| 21 | `dialog_rows` | 0 `label` str, 1 `value` str, 2 `editable` u8 |

Meaning:

- **Lengths** are in thousandths of a world unit: a wire end at 40 reads 40000.
- **`docs.handle`** names an open document in events and records. 0 is a valid handle. `kind`: 0
  `.shprim`, 1 `.shcomp`, 2 `.shbench`. `path` is relative to the project, `cell` is the file
  name without its extension.
- **`instances`, `wires`, `labels`, `nets`, `violations`** are those of the active document. `net`
  is a row of `nets`, or 4294967295 when nothing is elaborated yet.
- **`orient`**: 0 R0, 1 R90, 2 R180, 3 R270, 4 MR0, 5 MR90, 6 MR180, 7 MR270.
- **`id`, `object`**: an object's id as a number. In files it is text. A text of 6 characters is 6
  base-32 digits, 5 bits each, first digit highest.
- **`violations.severity`**: 0 error, 1 warning, 2 info.
- **`results`**: one row per finished job and output of the run the editor shows. `value` is empty
  when there is none. `pass`: 1 pass, 2 fail, 0 no spec.
- **`tabs.doc`** and **`tool.owner`** are 4294967295 for a text tab and for a core tool.
- **`tool`, `status`, `camera`** have one row. `dialog` has one row while a dialog is open, else
  none. `camera.scale` is pixels per 1000000 thousandths.
- **`options`**: a number in decimal, a boolean as `0` or `1`, a name as it is. Plugin options
  follow the core's.

A table has at most 16777216 rows. Tables 15 to 21 are the **session state**.

In this release tables 5, 6, 7, 9, 10, 11 and 14 are always empty.

## 8. Wasm modules: events

An event is one line, `event <kind> <values>` and LF. `io_done` and `rejected` then carry one NUL
byte (0x00) and a raw payload that runs to the end of the input. The line itself never holds a
NUL.

| Event line | Sent when |
|---|---|
| `event load` | Once, after the module loads |
| `event unload` | Before it is unloaded. Contributions made here are dropped |
| `event command <name> <args>` | A command you contributed was run. `args` is zero or more values |
| `event doc_opened <doc>` | A document opened |
| `event doc_closed <doc>` | A document closed |
| `event doc_changed <doc> <epoch>` | A document was edited |
| `event saved <doc>` | A document was saved |
| `event selection_changed` | The selection changed |
| `event run_done <job>` | A job you asked for ended |
| `event io_done <handle> <status>` NUL `<bytes>` | A request or `eval` completed |
| `event timer <id>` | A timer you set is due |
| `event rejected <code> <...>` NUL `<record>` | One of your output records was refused |
| `event state_changed` | Session state changed. Only after you wrote a `state` record |
| `event pointer <phase> <button> <x> <y> <mods>` | A canvas pointer event of your tool |
| `event netlist_request <dialect> <bench>` | Reserved. Not sent in this release |
| `event run_job <job> <lang>` | Reserved. Not sent in this release |

- Integers: `doc`, `epoch`, `handle`, `job`, `id`, `mods` are `u32`. `status`, `x`, `y` are `i32`.
- `rejected` has exactly one value, the code's name (`E_PARSE`). The payload is the first 256 bytes
  of the record, and may end inside a UTF-8 character.
- `pointer`: phase is `down`, `move` or `up`. Button is `left` or `none`. `mods` bits: 1 Ctrl, 2
  Shift, 4 Alt, 8 Super.
- Ignore an event whose kind you do not know: a newer host may send kinds this page does not list.
  The SDK does, without calling your handler.

A document already open when you load gets no `doc_opened`: read the `docs` table on `load`.

Broadcast events go to every plugin in load order. `command`, `timer`, `io_done`, `run_done`,
`rejected` and `pointer` go to their owner only.

## 9. Wasm modules: output records

The output is any number of records. Each is accepted or refused alone. A refused record changes
nothing, is reported to the person, and comes back as a `rejected` event, except one refused while
you handle a `rejected` event. At most 64 wait.

| Record | Effect |
|---|---|
| `contribute <kind>` + body | Replace your set of that kind. An empty body removes it |
| `contribute annotations <scope>` + body | The same, for one scope |
| `edit <doc> <commit or stage> <label>` + body | Edit a document |
| `run <bench> <config> <corner>` + `vary <name> <value>` lines | Simulate one job |
| `timer <id> <ms>` | `event timer <id>` after `ms` milliseconds, at most 86400000 |
| `log <level> <text>` | Log. Level is `error`, `warn`, `info` or `debug`. At most 4 KiB kept |
| `state` + body | Replace your view of the session state, and subscribe to `state_changed` |
| `command <name>` or `command <name> <arg>` | Run a command. Needs the grant `commands` |
| `compare <doc> <label>` + body | Show the difference between the body (a whole older file) and the document. An empty body clears it |
| `text <title>` + body | Open or replace your read-only text tab of that title |

An `edit`, `state`, `compare`, `text` or `contribute` record takes only verbatim lines. `timer`,
`log` and `command` take none.

**Contributions** are sets. Send the whole set each time it changes. Sending the same text again
costs almost nothing. Sets compose in load order, and a later plugin's record wins over an earlier
one of the same key. The key is the record's word and first value. `set` adds its second value.
`remove X` has the key of `node X`.

| Kind | Records in the body |
|---|---|
| `commands` | `command <name> "<title>"` |
| `functions` | `function <name> <id> <argument count>` ([section 10](#10-wasm-modules-expression-functions)) |
| `options` | `option <key> <type> <default>` |
| `keymap` | `key <chord> <command>`, `key <chord> <command> when <context>`, `key <chord> -` |
| `annotations` | `mark <object> <severity> <text>` with an optional `  color <rrggbb>` |
| `ui` | `node`, `set`, `remove`, `style`, `color`, `size`, `pane` |
| `dialects`, `runners`, `checks`, `constraint_types` | `dialect`, `runner`, `check`, `constraint`. Accepted, and not used in this release |

One record with another word, or a malformed one, refuses the whole set (`E_PARSE`) and keeps the
old one.

- **commands**: name commands `<plugin>.<name>`. A node or key may add one argument as a last part:
  `hello.row.3` reaches the command `hello.row` with `args` `3`. At most 4096 plugin commands are
  kept. A plugin command hides a core command of the same name.
- **options**: the key is two or more parts of `A-Z a-z 0-9 _ -` joined by `.`, at most 128 bytes,
  not starting with `core.`. The type is `bool`, `number` (optional `min`, `max`), `enum` (required
  `words`, at most 64), `text` (at most 4096 bytes) or `color` (six hex digits). An optional `doc`
  holds one value. The default must fit the type.
- **keymap** contexts: `canvas`, `tool.select`, `tool.move`, `tool.wire`, `tool.shape`,
  `tool.place`, `tool.vertex`, `tool.zoom`, `tool.plugin`, `dialog`, `text-input`.
- **annotations**: in any scope but `explorer`, the target is an object's id in the active document,
  which is tinted. In scope `explorer` it is a project path and the text marks that file. Severity
  is `info`, `warn` or `error`.
- **ui**: `node <id> <kind>` with attributes `parent <id>`, `order <int>` and the props `label`,
  `command`, `accel`, `style`, `checked`, `value`, `tooltip`, `disabled`, `input`, `icon`. Kinds:
  `window menubar menu item separator toolbar button tabs tab panel split label text_input checkbox
  dropdown list tree scroll canvas graph math prose text_area dialog status`.
  `set <id> <prop> <value>` changes one prop, `remove <id>` removes a node,
  `pane <id> <title> dock <left|right|bottom> size <px>` adds a side pane whose content is the node
  `<id>.pane`. Ids that start with `core.` belong to the app. `menu.tools` is the Tools menu. A `ui`
  line that is well formed but names an unknown kind or prop is dropped alone when the UI is
  composed.

**edit**: the body is one operation per record, at least one:

```
insert <word> <fields...>
insert_at <row> <word> <fields...>
delete <word> <key>
put <word> <key> <fields...>
set_field <word> <key> <index> <value>
set_attr <word> <key> <attr> <values...>
remove_attr <word> <key> <attr>
reorder <word> <key> <row>
```

The words and fields are those of the design file. `insert` and `put` may be followed by indented
attribute lines. `stage` shows the change to the person, who accepts or rejects it. `commit` applies
it, as one undo step. `<doc>` must be in `docs` (else `E_GONE`). The other checks happen when the
edit is applied, and a failure is shown to the person, not returned.

**run**: `bench` is an open bench's file name without extension, or its project path, or `""` for
the active one. `config` and `corner` may be `""`. The bench name must be at most 4096 bytes.

**command**: runs after the event. It cannot run a `core.` command or one that stands for the
person's consent. `command tool.plugin` starts your canvas tool: the left button and moves then
arrive as `pointer` events until another tool starts.

**state**: the body is `ui` records, possibly none.

## 10. Wasm modules: expression functions

A plugin that contributes `functions` and exports `schemify_call` adds functions to Schemify's
expressions. `function hello.bytes 0 1` makes `hello.bytes(x)` call `schemify_call` with `fn` 0 and
one argument.

- The name is `<namespace>.<name>`, each part ASCII letters, digits and `_`. An expression passes
  at most 16 arguments. A call with another count is an error and does not reach you.
- The input is the arguments as values separated by one space. A number is decimal
  (`0.5`, `2.5e-15`). A boolean is `true` or `false`. A string is bare if it can be, else quoted. So
  **the string `5` and the number 5 look the same**. A complex argument is an error and does not
  reach you.
- The result is packed as in [section 5.3](#53-one-event). It is one number, `true`, `false`, or
  one **quoted** string. A bare word is an error. A number may carry an SI suffix (`10n`, `2.5meg`).
  A quoted string that uses escapes must be at most 1024 bytes.
- To fail, return address 0 and the code in the length: `6` for `E_RANGE`. Use it for a `fn` you do
  not know.
- A function must depend only on its arguments and your memory. Every import is denied. Arguments
  are at most 64 KiB.

## 11. Process plugins

### 11.1 Start

Schemify starts the child when the project opens or the package is installed, once, and keeps it.

- **Program**: the first word of `child`. If the package has a file of that name, it is that file.
  Otherwise it is looked up on `PATH`. A word with a `/` is not looked up. Later words that name a
  file of the package become absolute paths. Other words are passed as they are.
- **Working directory**: `<project>/.schemify/plugins/<name>/`, the *operation directory*. It is
  made for you and is the one place you may always write.
- **stdin, stdout**: the protocol. **stderr** is thrown away. Log to a file in the operation
  directory.
- **Environment**, and nothing else:

| Variable | Value |
|---|---|
| `PATH` | The app's |
| `HOME`, `TMPDIR` | The operation directory |
| `LANG` | `C.UTF-8` |
| `PYTHONPATH` | The package's `python` directory, then the app's Python directory, when there is one |
| `PYTHONUNBUFFERED` | `1` |
| `PYTHONHASHSEED` | `0` |
| `PYTHONDONTWRITEBYTECODE` | `1` |
| each granted `read:NAME` | The app's value. It may replace one above, such as `HOME` |

**Sandbox (Linux with Landlock).** The child may read and run: its package, its Python
directories, the directory of its program, every directory on `PATH` except `/` and the home
directory, `/usr`, `/lib`, `/lib64`, `/bin`, `/sbin`, `/nix`, `/etc/ld.so.cache`, `/etc/localtime`,
`/dev/urandom`, `/dev/zero`, `/proc/meminfo`, `/proc/cpuinfo`, and what its grants add. It may write the operation directory and `/dev/null`. In `/tmp` it may
create, read and write files it can name, and list nothing. Without `network`, TCP is closed
(kernel 6.7 or newer). Limits: 16 GiB of address space, 4 GiB for one file, 1024 open files. The
sandbox is set up by a `python3` found on `PATH`, whatever your language is. Without it no child
starts. In this release the message then names your program: ``cannot start `...`: FileNotFound``.

On macOS, Windows and Linux without Landlock there is no sandbox. The child runs with the person's
rights.

### 11.2 Framing

Each message is one JSON object on one line, UTF-8, ended by LF. A line is at most 65536 bytes
without its LF. A longer line from the child kills it. JSON nests at most 63 deep. Flush after every
line. Never print anything else to stdout: a line that is not a message is ignored.

**Keep reading stdin, always.** The host writes to a pipe and waits when it is full. A child that
stops reading stops the app.

### 11.3 Handshake

The host writes first. You have 20 seconds to answer.

```
host    {"abi":1,"root":"/home/me/proj","op_dir":"/home/me/proj/.schemify/plugins/demo"}
child   {"abi":1,"prefix":"demo","functions":[{"name":"scale","arity":[2,2]}],"tools":["demo.echo"],"events":["saved"]}
```

| Key of the answer | Required | Value |
|---|---|---|
| `abi` | yes | 1 |
| `prefix` | yes | The manifest's `prefix`, exactly |
| `functions` | yes, may be `[]` | At most 256 of `{"name":<string>,"arity":[<min>,<max>]}`, with 0 <= min <= max <= 16. The name has no prefix |
| `tools` | no | Names of the tools you serve, for your own records. `tools.records` decides what the agent sees |
| `events` | no | Event kinds you want ([11.7](#117-events)) |

Otherwise the plugin is refused and the reason is shown. Two plugins cannot have one prefix: the
second is refused. One session of the app holds at most 16 children. The app's own count, and so do
stopped ones.

A child that is restarted gets the handshake again. Its functions are those of its first hello.

### 11.4 Requests and answers

Every request has an `id`, a whole number from 1. Answer with the same `id`. **Never send `"id":0`.**
You may answer in any order, and answer a function while a tool runs on another thread. Then use a
lock so lines do not mix.

| Host sends | Child answers |
|---|---|
| `{"id":7,"fn":"scale","args":[2,3]}` | `{"id":7,"ok":6}` |
| `{"id":8,"tool":"demo.echo","args":{"text":"hi"}}` | `{"id":8,"result":{"echo":"hi"}}` |
| either | `{"id":8,"err":{"code":"X010","msg":"why"}}` |
| a tool | `{"id":8,"progress":"step 1 of 3"}`, any number of times before the result |

Ignore keys you do not know, and lines with no `id` you did not ask for.

### 11.5 Functions

`demo.scale(2, 3)` in an expression sends `fn` `scale`. Arguments are numbers (a whole number has no
point), strings and booleans. `ok` must be a number, a string or a boolean. Anything else is
ignored, as if you had not answered.

Answers are cached by function and arguments, errors too, until `reload`. The cache is emptied at
4096 answers. So a function must depend only on its arguments, or say `reload` when that changes.

You have 5 seconds. **The editor waits.** A slow function freezes the window. Past 5 seconds the
call counts as not loaded, the child lives on, and the late answer is dropped.

The host checks the argument count first.

| `err.code` | Use it for |
|---|---|
| `X003` | Wrong type of argument |
| `X008` | Wrong number of arguments |
| `X010` | Anything else. Also the meaning of a missing or unknown code |

### 11.6 Tools, jobs and progress

A tool call carries the agent's arguments as one JSON object. `result` is any JSON value, and an
object is best. `err.msg` is what the agent reads.

- A **short** tool must send a line within 60 seconds. Each `progress` line gives 60 more. Past that
  the child is killed, the call fails, and so do its other jobs. The next call starts it again.
- A **long** tool (`long` in `tools.records`) is a job. It has no deadline, except that core features
  give up on one after 2 hours. The agent sees the last `progress` line, cut at 240 bytes.
- At most 16 jobs at once for each child, short ones included. The next is refused with
  `too many jobs of this plugin`.
- `"reload":true` beside `result` empties the function caches and re-evaluates the design. Send it
  after work that changes your functions' answers.
- A payload over a line goes through files. Take and give file names, and list what you wrote:
  `"result":{"files":["out.csv"]}`.

**`reads`.** Any `ok`, `err` or `result` may add `"reads":["/abs/path", ...]`: the files you read to
make it. Schemify uses it to keep a kit's confidential text out of what the agent is shown. **A plugin
that reads PDK files must report them.** A path counts if it is absolute, at most 4096 bytes, and has
no NUL, no newline and no `.` or `..` part. The others are dropped. At most 256 for each answer.

### 11.7 Events

The host sends a line with no `id` for each event kind listed in your hello. Do not answer.

```
{"event":"saved","doc":3,"path":"lib/a.shcomp","cell":"a"}
{"event":"doc_changed","doc":3,"epoch":12,"path":"lib/a.shcomp","cell":"a"}
{"event":"doc_closed","doc":3}
{"event":"selection_changed"}
```

Kinds: `doc_opened`, `doc_closed`, `saved`, `doc_changed` (with `epoch`), `selection_changed` (no
document). `path` and `cell` are left out when not known. A child that is not running misses events.

### 11.8 Failure, restart, shutdown

- A child that exits fails its running jobs with `the plugin process exited`. The next request starts
  it again, at most 3 times for one load of the plugin. After that functions answer nothing and tools
  fail.
- There is no shutdown message. The host sends SIGTERM and **waits for the exit**. Do not block or
  ignore SIGTERM. Programs you started are yours to stop. If the app dies, your stdin ends: exit then.
- The same happens when the package is removed or disabled.

## 12. Agent tools: `tools.records`

The file that `tools` names. Only a package with a `child` has tools.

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
```

Line 1 must be `schemify 1 tools`. Blank lines and `#` lines may be anywhere. A `tool <name>` line
starts a record. Its attributes are indented by two spaces. Block lines are four spaces and `|`. This file has its own rule for quotes: a quoted text runs from the first `"` to the **last** byte
of the line, which must be `"`. It has no escapes and is not empty.

The first malformed line refuses the whole file. The message names the line. The child still runs.

| Attribute | Required | Value |
|---|---|---|
| `doc` | yes | Quoted text, or a block. Block lines are joined with a space. At most 2048 bytes |
| `example` | yes | Quoted text, or a block joined with nothing: the arguments as one JSON object |
| `effect` | yes | See below |
| `runs` | yes | `plugin`, `python <script>` or `command <name>` |
| `field` | no | One argument. At most 8 |
| `long` | no | No value. The call is a job. For `runs plugin` |
| `group` | no | `discovery design edit elab netlist sim waves layout pdk packages ui settings files python web flow subagents sizing package` |
| `provides` | no | A core capability. Needs `runs plugin` |

- **Name**: 1 to 64 of `a-z 0-9 _ .`, by convention `<prefix>.<name>`. It must not be a core tool or a
  command. A later package's tool of the same name replaces an earlier one.
- **field**: `field <name> <type> [required] "<doc>"`. Name: 1 to 64 of `a-z 0-9 _`. Types: `str`,
  `num`, `int <lo> <hi>`, `enum <word> <word> ...`, `str_list`, `obj`. An optional field may arrive as
  `null`.
- **runs plugin**: the call goes to the child ([11.6](#116-tools-jobs-and-progress)).
- **runs python `<script>`**: the script of the package runs in the app's Python sandbox, with the
  arguments in `in/args.json`. Its output is the answer. The path is relative, with no empty part and
  no `..`.
- **runs command `<name>`**: runs a Schemify command.
- At most 64 tools in a package and 1024 in all.

**effect** decides when the person is asked. From mildest to strictest: `read` (changes nothing),
`view` (changes what is shown), `stage` (proposes an edit), `spawn` (runs a program), `writes` (writes
files), `leaves` (data leaves the machine), `settings`, `install`, `exec`, `commit`, `consent`.

A tool is treated at least as strictly as the package's grants force: `spawn:<program>` other than the
child's own program forces `spawn`, `write_project` forces `writes`, `network` or `clipboard` forces
`leaves`.

**provides** lets a core feature use your tool. Each capability has one provider. A second one refuses
the file. The names are `layout.check`, `layout.view`, `pdk.fetch`, `pdk.models`, `pdk.scan`,
`pdk.remote_models`, `pdk.import_kit`, `pdk.export_xschem`, `pdk.export_virtuoso`, `netlist.emit`,
`netlist.translate`, `netlist.to_script`, `netlist.read`, `sim.catalogue`, `sim.run`, `draw` and
`script.run`. Their arguments and answers belong to the core feature and are not part of this ABI.

## 13. Skill and Python directory

**`skill`** names a text file of at most 1024 bytes that tells the agent how to use the package. It is
added to the agent's instructions inside the plugin's block, after its tools. The names of Schemify's
internal libraries in it are replaced by `Schemify`. A longer file is left out, with a note. It is data:
it cannot change the agent's rules.

**`python`** names a directory put first on the child's `PYTHONPATH`. It has no other effect in this
release.

A package may have only these, with no module and no child:

```
schemify 1 project

plugin howto
  skill skill.md
```

## 14. Error codes

Imports return the negated number. `rejected` events carry the name. `schemify_call` fails with the
positive number.

| Number | Name | Meaning |
|---|---|---|
| 1 | `E_DENIED` | Not granted, not allowed here, or busy |
| 2 | `E_GONE` | No such document, file or plugin |
| 3 | `E_SPACE` | Too big, or a queue is full |
| 4 | `E_TABLE` | No such table |
| 5 | `E_COLUMN` | No such column, or of the other type |
| 6 | `E_RANGE` | Rows or memory out of range, or no such function |
| 7 | `E_PARSE` | Malformed text or record |
| 8 | `E_FUEL` | Out of fuel |
| 9 | `E_VERSION` | Another ABI version |
| 10 | `E_TRAP` | The module trapped |
| 11 | `E_MODULE` | Not a module the host can load |

## 15. Limits

Wasm modules:

| What | Limit |
|---|---|
| Loaded modules | 255 |
| Memory | 256 MiB |
| Output of one event or call | 16 MiB |
| One event | 64 MiB |
| One contribution set, one `state` body, one `text` body | 1 MiB |
| Contribution sets of all plugins | 4096 |
| `compare` body | 16 MiB |
| Log text, `command` argument, `compare` label | 4 KiB, cut |
| Function arguments | 64 KiB |
| `eval` expression | 64 KiB |
| Path, URL, argv | 8 KiB (a path 4096 bytes) |
| I/O data | 64 MiB |
| Timer | 86400000 ms, 256 waiting in all |
| In one frame, all plugins: edits, logs, states | 1024 each |
| runs, timers, I/O requests, evals | 256 each |
| commands, compares | 64 each |
| text tabs | 16 |
| Waiting simulation runs | 64 |
| Aborts in a row before quarantine | 8 |

Process plugins:

| What | Limit |
|---|---|
| Line | 65536 bytes |
| Handshake | 20 s |
| Function answer | 5 s |
| Short tool, between lines | 60 s |
| Jobs of one child | 16 |
| Functions of one child | 256, 16 arguments each |
| Cached answers of one child | 4096 |
| Restarts | 3 |
| Children in all | 16 |
| Tools of a package, in all | 64, 1024 |
| Fields of a tool | 8 |
| Tool doc | 2048 bytes |
| Skill | 1024 bytes |

## 16. Versions and compatibility

**The ABI is version 1, and nothing on the wire has changed.** Modules built with older SDKs, or by
hand, keep loading without a rebuild. The SDK is built into a module, so a module never depends on the
SDK version of the app.

There are two version numbers, both 1:

- `schemify_abi()` of a wasm module
- `abi` of the process handshake

Both sides must agree exactly. A module or child that states another number is refused, with both
numbers in the message for a module. There is no other negotiation: no feature flags and no minimum
app version.

Within version 1, changes only add:

- Table ids, column ids, error codes, grant names, import signatures and record forms never change or
  go away. New tables and codes get the next number. New columns go at the end of a table.
- New event kinds, record words, imports, JSON keys and manifest attributes may appear. Ignore what
  you do not know.
- A new wasm event that old modules cannot parse is sent only to a module that opts in. `state_changed`
  works this way.

A module that uses an import or a record added later than the app fails: the import refuses the load
(`E_MODULE`), and the record is rejected (`E_PARSE`). Use only what is on this page to run on every app
that has ABI 1 as described here.

A change that breaks any of this raises the number. Modules and children must then be rebuilt. This
release runs version 1 only.

Not covered by the promise: the UI node ids of the app, command names, the arguments of core
capabilities, the text of messages, fuel cost per instruction, and everything marked "in this release".

## 17. Not working in this release

These are in the ABI and are refused or have no effect today. Do not depend on them.

| What | Today |
|---|---|
| `clipboard_set` | **Do not call it with the `clipboard` grant.** It stops the app |
| `clipboard_get`, `fetch` | Accepted with their grant, then answered `-E_DENIED`, `not supported yet` |
| `licensed` | Always 0 |
| Tables 5, 6, 7, 9, 10, 11, 14 | Empty |
| `netlist_request`, `run_job` events | Never sent |
| Contribution kinds `dialects`, `runners`, `checks`, `constraint_types` | Accepted, not used |
| `mark`: text and `badge` | Not drawn. The colour is |
| `options` table, plugin options | Always the option's default, not the person's value |
| `lazy` in a spec, for a wasm package | The package does not load |

## 18. The SDK's C interface

The SDK is one library, written in Zig, with a C interface of plain functions named `sfy_*`. It parses
events, reads and writes values and records, calls the imports, and owns the input and output buffers.
The C, C++, Rust, Go, Odin and AssemblyScript bindings are thin layers over it. Zig plugins use the same
source directly. [languages.md](languages.md) shows how to build with each.

Nothing here crosses the module boundary. The host does not know whether a module uses it. It is for
wasm32 modules only: process plugins need no library.

Every argument is a 32-bit number or a pointer (`i32` in wasm). A string is a pointer and a byte length.
No structure is passed by value and no function pointer is passed. A pointer with length 0 may be null.

### 18.1 A module

Export four functions that forward to the library:

```c
uint32_t schemify_abi(void) { return sfy_abi(); }
uint32_t schemify_alloc(uint32_t len) { return sfy_alloc(len); }

uint64_t schemify_on_event(uint32_t ptr, uint32_t len) {
    sch_event ev;
    sch_out out;
    if (sfy_event_begin(ptr, len, &ev, &out)) my_handler(&ev, &out);
    return sfy_event_end(&out);
}

uint64_t schemify_call(uint32_t fn, uint32_t ptr, uint32_t len) { /* optional */
    sch_str args;
    sch_out result;
    if (!sfy_call_begin(ptr, len, &args, &result)) return sfy_call_end(&result, 6);
    return sfy_call_end(&result, my_function(fn, args, &result)); /* 0, or an error code */
}
```

`sfy_event_begin` returns 1 when your handler should run. It fills `out` either way, so always call
`sfy_event_end`. Strings in `ev` and `args` point into the input buffer. They end when the export
returns.

The library has no large buffers of its own: call `sfy_input` and `sfy_output` in your `schemify_abi`
with static buffers of yours (every binding gives 1 MiB each). An event larger than the input buffer
is refused (`E_SPACE`, which counts as an abort); the Rust binding gets a larger one by itself. Output
past the output buffer is dropped **whole** and replaced by one error log.

### 18.2 Structures

All fields are 4 bytes, little-endian, with no padding. A `sch_str` field takes two.

`sch_str`, 8 bytes:

| Offset | Field | Type |
|---|---|---|
| 0 | `ptr` | pointer |
| 4 | `len` | u32 |

`sch_out`, 16 bytes. You may make your own over any buffer, to compose text:

| Offset | Field | Type | Meaning |
|---|---|---|---|
| 0 | `buf` | pointer | Where text goes |
| 4 | `len` | u32 | Bytes written |
| 8 | `cap` | u32 | Size of the buffer |
| 12 | `overflow` | u32 | Not 0 once an append did not fit. Later appends are dropped |

`sch_event`, 108 bytes. The fields an event does not use are 0:

| Offset | Field | Type | Used by |
|---|---|---|---|
| 0 | `kind` | u32 | all |
| 4 | `name` | sch_str | `command` |
| 12 | `args` | sch_str | `command`: values, walk them with `sfy_values_next` |
| 20 | `dialect` | sch_str | `netlist_request` |
| 28 | `bench` | sch_str | `netlist_request` |
| 36 | `lang` | sch_str | `run_job` |
| 44 | `doc` | u32 | `doc_opened`, `doc_closed`, `doc_changed`, `saved` |
| 48 | `epoch` | u32 | `doc_changed` |
| 52 | `job` | u32 | `run_job`, `run_done` |
| 56 | `handle` | u32 | `io_done` |
| 60 | `status` | i32 | `io_done` |
| 64 | `id` | u32 | `timer` |
| 68 | `code` | u32 | `rejected`: the number of [section 14](#14-error-codes) |
| 72 | `bytes` | sch_str | `io_done`, `rejected`: the payload |
| 80 | `phase` | sch_str | `pointer`: `down`, `move` or `up` |
| 88 | `button` | sch_str | `pointer`: `left` or `none` |
| 96 | `x` | i32 | `pointer` |
| 100 | `y` | i32 | `pointer` |
| 104 | `mods` | u32 | `pointer`: 1 Ctrl, 2 Shift, 4 Alt, 8 Super |

`kind`:

| | | | |
|---|---|---|---|
| 0 `load` | 4 `doc_closed` | 8 `run_job` | 12 `saved` |
| 1 `unload` | 5 `doc_changed` | 9 `run_done` | 13 `rejected` |
| 2 `command` | 6 `selection_changed` | 10 `io_done` | 14 `state_changed` |
| 3 `doc_opened` | 7 `netlist_request` | 11 `timer` | 15 `pointer` |

### 18.3 Functions

`s, n` is a string. `o` is a `sch_out *`.

| Function | Does |
|---|---|
| `u32 sfy_abi()` | The ABI version, 1 |
| `u32 sfy_alloc(len)` | The input buffer, 0 when `len` is larger than it |
| `void sfy_input(buf, cap)` | Receive events in `buf` from the next `sfy_alloc` on |
| `void sfy_output(buf, cap)` | Write outputs to `buf` from the next event on |
| `u32 sfy_event_begin(ptr, len, sch_event *, o)` | Parse the event. 1: run the handler |
| `u64 sfy_event_end(o)` | The value to return |
| `u32 sfy_call_begin(ptr, len, sch_str *args, o)` | Start a function call. 1: run the function |
| `u64 sfy_call_end(o, code)` | The value to return. Code 0: `o` holds the result |
| `u32 sfy_event_parse(s, n, sch_event *)` | Parse any event text. 0, or 7 |
| `i32 sfy_values_next(sch_str *rest, dst, cap)` | The next value, unescaped, into `dst`. Its length, -1 at the end, -7 if malformed or too long |
| `u32 sfy_strings_next(buf, len, u32 *at, sch_str *)` | The next string of a `read_strings` buffer. 0 at the end. Start with `*at` 0 |
| `void sfy_put(o, s, n)` | Raw text |
| `void sfy_put_u32(o, v)`, `void sfy_put_i32(o, v)` | A number in decimal |
| `void sfy_put_value(o, s, n)` | One value, quoted if it must be |
| `void sfy_contribute(o, kind, n, body, n)` | `contribute` |
| `void sfy_contribute_scoped(o, kind, n, scope, n, body, n)` | `contribute annotations <scope>` |
| `void sfy_edit(o, doc, stage, label, n, ops, n)` | `edit`. `stage` 0 commits |
| `void sfy_run(o, bench, n, config, n, corner, n)` | `run` |
| `void sfy_vary(o, name, n, value, n)` | A `vary` line. Right after `sfy_run` |
| `void sfy_timer(o, id, ms)` | `timer` |
| `void sfy_log(o, level, s, n)` | `log`. Level 0 error, 1 warn, 2 info, 3 debug |
| `void sfy_state(o, body, n)` | `state` |
| `void sfy_command(o, name, n, arg, n)` | `command`. An empty `arg` is left out |
| `void sfy_compare(o, doc, label, n, old, n)` | `compare` |
| `void sfy_text(o, title, n, body, n)` | `text` |

Each import of [section 6](#6-wasm-modules-imports) has a function of the same arguments and result:
`sfy_table_len`, `sfy_table_epoch`, `sfy_read_column`, `sfy_read_strings`, `sfy_eval`, `sfy_licensed`,
`sfy_fs_read`, `sfy_fs_list`, `sfy_fs_write`, `sfy_fs_remove`, `sfy_spawn`, `sfy_fetch`,
`sfy_clipboard_get`, `sfy_clipboard_set`. The import `log` is `sfy_host_log`.

A body is text with one record or line per line. The library adds the `  | ` before each.
