// schemify.ts: the Schemify plugin ABI v1 for AssemblyScript (docs/spec/plugin-abi.md).
//
// The plugin's entry file registers a handler and re-exports the module's exports (asc
// resolves a package import as node_modules/<package>/<path>.ts, hence the /schemify):
//
//     import { Event, EventKind, Out, onEvent } from "@schemify/sdk/schemify";
//     export { schemify_abi, schemify_alloc, schemify_on_event } from "@schemify/sdk/schemify";
//     onEvent((ev: Event, out: Out): void => { ... });
//
// (AssemblyScript turns only the entry file's exports into wasm exports.) Build with
// "runtime": "stub" and "use": ["abort="] (asconfig.json), so the module imports nothing
// but module "schemify". The stub runtime never frees: this library allocates only while
// the start function runs, and a handler should write into Out buffers rather than build
// strings with `+` or toString(), each of which leaks until the plugin unloads.
//
// Buffers are static: an event over 1 MiB is refused (the host reports E_SPACE), and output
// past 1 MiB is replaced by one error log. `buffers` gives the library larger ones.

// ---- ABI numbers, from src/abi (zig build test-abi) ----
// BEGIN GENERATED
export const ABI_VERSION: u32 = 1;

/** Error codes (ABI §8); imports return them negated. */
export enum Code {
  Denied = 1,
  Gone = 2,
  Space = 3,
  Table = 4,
  Column = 5,
  Range = 6,
  Parse = 7,
  Fuel = 8,
  Version = 9,
  Trap = 10,
  Module = 11,
}
/** Wire names of `Code`, indexed by the code. */
export const CODE_NAMES: StaticArray<string> = ["", "E_DENIED", "E_GONE", "E_SPACE", "E_TABLE", "E_COLUMN", "E_RANGE", "E_PARSE", "E_FUEL", "E_VERSION", "E_TRAP", "E_MODULE"];

/** Snapshot tables (ABI §4). */
export enum Table {
  Docs = 0,
  Instances = 1,
  Wires = 2,
  Labels = 3,
  Nets = 4,
  InstParams = 5,
  Paths = 6,
  NameMap = 7,
  Violations = 8,
  DocVars = 9,
  BenchSpecs = 10,
  BenchOutputs = 11,
  Results = 12,
  Selection = 13,
  UiNodes = 14,
  Tabs = 15,
  Tool = 16,
  Status = 17,
  Options = 18,
  Camera = 19,
  Dialog = 20,
  DialogRows = 21,
}

/** Column ids, <TABLE>_<COLUMN>. */
export const DOCS_HANDLE: u32 = 0; // u32
export const DOCS_KIND: u32 = 1; // u8
export const DOCS_DIRTY: u32 = 2; // u8
export const DOCS_PATH: u32 = 3; // str
export const DOCS_CELL: u32 = 4; // str
export const INSTANCES_DOC: u32 = 0; // u32
export const INSTANCES_ID: u32 = 1; // u32
export const INSTANCES_X: u32 = 2; // i32
export const INSTANCES_Y: u32 = 3; // i32
export const INSTANCES_ORIENT: u32 = 4; // u8
export const INSTANCES_CELL: u32 = 5; // str
export const INSTANCES_NAME: u32 = 6; // str
export const WIRES_DOC: u32 = 0; // u32
export const WIRES_ID: u32 = 1; // u32
export const WIRES_X1: u32 = 2; // i32
export const WIRES_Y1: u32 = 3; // i32
export const WIRES_X2: u32 = 4; // i32
export const WIRES_Y2: u32 = 5; // i32
export const WIRES_NET: u32 = 6; // u32
export const LABELS_DOC: u32 = 0; // u32
export const LABELS_ID: u32 = 1; // u32
export const LABELS_X: u32 = 2; // i32
export const LABELS_Y: u32 = 3; // i32
export const LABELS_NET: u32 = 4; // u32
export const LABELS_TEXT: u32 = 5; // str
export const NETS_NAME: u32 = 0; // str
export const NETS_WIDTH: u32 = 1; // u16
export const NETS_GLOBAL: u32 = 2; // u8
export const NETS_PIN_COUNT: u32 = 3; // u32
export const INST_PARAMS_INST_ROW: u32 = 0; // u32
export const INST_PARAMS_NAME: u32 = 1; // str
export const INST_PARAMS_VALUE: u32 = 2; // str
export const INST_PARAMS_SOURCE: u32 = 3; // u8
export const PATHS_PATH: u32 = 0; // str
export const PATHS_CELL: u32 = 1; // str
export const PATHS_IMPL: u32 = 2; // str
export const PATHS_PARENT: u32 = 3; // u32
export const NAME_MAP_PATH: u32 = 0; // str
export const NAME_MAP_EMITTED: u32 = 1; // str
export const VIOLATIONS_CODE: u32 = 0; // str
export const VIOLATIONS_SEVERITY: u32 = 1; // u8
export const VIOLATIONS_OBJECT: u32 = 2; // u32
export const VIOLATIONS_PARAM: u32 = 3; // str
export const DOC_VARS_NAME: u32 = 0; // str
export const DOC_VARS_EXPR: u32 = 1; // str
export const DOC_VARS_VALUE: u32 = 2; // str
export const BENCH_SPECS_NAME: u32 = 0; // str
export const BENCH_SPECS_EXPR: u32 = 1; // str
export const BENCH_SPECS_MIN: u32 = 2; // str
export const BENCH_SPECS_MAX: u32 = 3; // str
export const BENCH_OUTPUTS_NAME: u32 = 0; // str
export const BENCH_OUTPUTS_EXPR: u32 = 1; // str
export const BENCH_OUTPUTS_MIN: u32 = 2; // str
export const BENCH_OUTPUTS_MAX: u32 = 3; // str
export const RESULTS_JOB: u32 = 0; // u32
export const RESULTS_OUTPUT: u32 = 1; // str
export const RESULTS_VALUE: u32 = 2; // str
export const RESULTS_PASS: u32 = 3; // u8
export const SELECTION_DOC: u32 = 0; // u32
export const SELECTION_ID: u32 = 1; // u32
export const UI_NODES_ID: u32 = 0; // str
export const UI_NODES_KIND: u32 = 1; // u8
export const UI_NODES_PARENT: u32 = 2; // str
export const UI_NODES_OWNER: u32 = 3; // u16
export const TABS_DOC: u32 = 0; // u32
export const TABS_TITLE: u32 = 1; // str
export const TABS_ACTIVE: u32 = 2; // u8
export const TABS_DIRTY: u32 = 3; // u8
export const TABS_SYMBOL: u32 = 4; // u8
export const TABS_TEXT: u32 = 5; // u8
export const TOOL_NAME: u32 = 0; // str
export const TOOL_OWNER: u32 = 1; // u32
export const STATUS_X: u32 = 0; // i32
export const STATUS_Y: u32 = 1; // i32
export const STATUS_SELECTED: u32 = 2; // u32
export const STATUS_PATH: u32 = 3; // str
export const STATUS_MESSAGE: u32 = 4; // str
export const OPTIONS_NAME: u32 = 0; // str
export const OPTIONS_VALUE: u32 = 1; // str
export const CAMERA_X: u32 = 0; // i32
export const CAMERA_Y: u32 = 1; // i32
export const CAMERA_SCALE: u32 = 2; // u32
export const DIALOG_KIND: u32 = 0; // str
export const DIALOG_PURPOSE: u32 = 1; // str
export const DIALOG_TITLE: u32 = 2; // str
export const DIALOG_TEXT: u32 = 3; // str
export const DIALOG_NOTE: u32 = 4; // str
export const DIALOG_ROWS_LABEL: u32 = 0; // str
export const DIALOG_ROWS_VALUE: u32 = 1; // str
export const DIALOG_ROWS_EDITABLE: u32 = 2; // u8

/** Log levels. */
export enum Level {
  Error = 0,
  Warn = 1,
  Info = 2,
  Debug = 3,
}

/** Contribution kinds (ABI §1). */
export const KIND_UI = "ui";
export const KIND_COMMANDS = "commands";
export const KIND_KEYMAP = "keymap";
export const KIND_ANNOTATIONS = "annotations";
export const KIND_FUNCTIONS = "functions";
export const KIND_DIALECTS = "dialects";
export const KIND_RUNNERS = "runners";
export const KIND_CHECKS = "checks";
export const KIND_CONSTRAINT_TYPES = "constraint_types";
export const KIND_OPTIONS = "options";
// END GENERATED

/** A string argument is encoded here first; past this, the call is dropped (-E_SPACE). */
export const SCRATCH_MAX: u32 = 1 << 20;

// ---- The C ABI (schemify_core.wasm, sdk/zig/capi.zig) ----
// AssemblyScript links no C object, so the compiled module imports these from
// "schemify_core" and `wasm-merge` joins the two (docs/plugins/languages.md): build with
// --memoryBase 1048576 (the core's data sits below it), then
//   wasm-merge plugin.wasm env schemify_core.wasm schemify_core -o plugin.wasm

@external("schemify_core", "sfy_abi")
declare function sfy_abi(): u32;
@external("schemify_core", "sfy_alloc")
declare function sfy_alloc(len: u32): u32;
@external("schemify_core", "sfy_input")
declare function sfy_input(buf: usize, cap: u32): void;
@external("schemify_core", "sfy_output")
declare function sfy_output(buf: usize, cap: u32): void;
@external("schemify_core", "sfy_event_begin")
declare function sfy_event_begin(ptr: usize, len: u32, ev: usize, out: usize): u32;
@external("schemify_core", "sfy_event_end")
declare function sfy_event_end(out: usize): u64;
@external("schemify_core", "sfy_call_begin")
declare function sfy_call_begin(ptr: usize, len: u32, args: usize, out: usize): u32;
@external("schemify_core", "sfy_call_end")
declare function sfy_call_end(out: usize, code: u32): u64;
@external("schemify_core", "sfy_values_next")
declare function sfy_values_next(rest: usize, dst: usize, cap: u32): i32;
@external("schemify_core", "sfy_strings_next")
declare function sfy_strings_next(buf: usize, len: u32, at: usize, s: usize): u32;
@external("schemify_core", "sfy_put")
declare function sfy_put(o: usize, s: usize, n: u32): void;
@external("schemify_core", "sfy_put_value")
declare function sfy_put_value(o: usize, v: usize, n: u32): void;
@external("schemify_core", "sfy_contribute")
declare function sfy_contribute(o: usize, kind: usize, kn: u32, body: usize, bn: u32): void;
@external("schemify_core", "sfy_contribute_scoped")
declare function sfy_contribute_scoped(o: usize, kind: usize, kn: u32, scope: usize, sn: u32, body: usize, bn: u32): void;
@external("schemify_core", "sfy_edit")
declare function sfy_edit(o: usize, doc: u32, stage: u32, label: usize, ln: u32, ops: usize, on: u32): void;
@external("schemify_core", "sfy_run")
declare function sfy_run(o: usize, bench: usize, bn: u32, config: usize, cn: u32, corner: usize, rn: u32): void;
@external("schemify_core", "sfy_vary")
declare function sfy_vary(o: usize, name: usize, nn: u32, value: usize, vn: u32): void;
@external("schemify_core", "sfy_state")
declare function sfy_state(o: usize, body: usize, n: u32): void;
@external("schemify_core", "sfy_command")
declare function sfy_command(o: usize, name: usize, nn: u32, arg: usize, an: u32): void;
@external("schemify_core", "sfy_compare")
declare function sfy_compare(o: usize, doc: u32, label: usize, ln: u32, old: usize, on: u32): void;
@external("schemify_core", "sfy_text")
declare function sfy_text(o: usize, title: usize, tn: u32, body: usize, bn: u32): void;
@external("schemify_core", "sfy_timer")
declare function sfy_timer(o: usize, id: u32, ms: u32): void;
@external("schemify_core", "sfy_log")
declare function sfy_log(o: usize, level: u32, text: usize, n: u32): void;
@external("schemify_core", "sfy_licensed")
declare function sfy_licensed(sku: usize, n: u32): i32;

/** Row count of a snapshot table. */
@external("schemify_core", "sfy_table_len")
export declare function tableLen(table: u32): i32;

/** Changes whenever the table changes (31-bit, wraps): a cheap staleness check. */
@external("schemify_core", "sfy_table_epoch")
export declare function tableEpoch(table: u32): i32;

/** Copies `count` rows of a fixed-width column, little-endian, to `dst` (dstLen bytes);
 *  returns bytes written. -Code.Column for a string column. */
@external("schemify_core", "sfy_read_column")
export declare function readColumn(table: u32, column: u32, start: u32, count: u32, dst: usize, dstLen: u32): i32;

/** Copies `count` strings as u32 length + UTF-8 bytes each; walk them with
 *  `new Str(dst, written).nextString`. On -Code.Space the needed size is in dst's first 4
 *  bytes. */
@external("schemify_core", "sfy_read_strings")
export declare function readStrings(table: u32, column: u32, start: u32, count: u32, dst: usize, dstLen: u32): i32;

/** The clipboard's text (grant `clipboard`): returns a handle; the text arrives as io_done. */
@external("schemify_core", "sfy_clipboard_get")
export declare function clipboardGet(): i32;

@external("schemify_core", "sfy_eval")
declare function eval_(doc: u32, ptr: usize, len: u32): i32;
@external("schemify_core", "sfy_host_log")
declare function log_(level: u32, ptr: usize, len: u32): void;
@external("schemify_core", "sfy_fs_read")
declare function fs_read(path: usize, pathLen: u32): i32;
@external("schemify_core", "sfy_fs_list")
declare function fs_list(path: usize, pathLen: u32): i32;
@external("schemify_core", "sfy_fs_write")
declare function fs_write(path: usize, pathLen: u32, data: usize, dataLen: u32): i32;
@external("schemify_core", "sfy_fs_remove")
declare function fs_remove(path: usize, pathLen: u32): i32;
@external("schemify_core", "sfy_spawn")
declare function spawn_(argv: usize, argvLen: u32, stdin: usize, stdinLen: u32): i32;
@external("schemify_core", "sfy_fetch")
declare function fetch_(url: usize, urlLen: u32, body: usize, bodyLen: u32): i32;
@external("schemify_core", "sfy_clipboard_set")
declare function clipboard_set(ptr: usize, len: u32): i32;

// ---- Strings: borrowed UTF-8 bytes ----

/** UTF-8 bytes in linear memory, never owned and never NUL-terminated. An event's
 *  strings point into the input buffer and are valid only until the handler returns.
 *  Also a cursor: nextValue and nextString consume it from the front. (The C ABI's sch_str.) */
export class Str {
  ptr: usize;
  len: u32;

  constructor(ptr: usize = 0, len: u32 = 0) {
    this.ptr = ptr;
    this.len = len;
  }

  /** Points this at `len` bytes at `ptr`; returns this. */
  set(ptr: usize, len: u32): Str {
    this.ptr = ptr;
    this.len = len;
    return this;
  }

  /** Byte `i`, unchecked: `i` must be below len. */
  byte(i: u32): u8 {
    return load<u8>(this.ptr + i);
  }

  /** True when the bytes equal `other`, a Str or a string compared as its UTF-8. */
  eq<T>(other: T): bool {
    args1(other);
    return argA.len == this.len && memory.compare(argA.ptr, this.ptr, this.len) == 0;
  }

  /** A new string holding the bytes. Allocates, and the stub runtime never frees it. */
  toString(): string {
    return String.UTF8.decodeUnsafe(this.ptr, this.len);
  }

/** Copies the next line-record value (format spec §2: bare, or quoted with \" \\ \n \t
   *  \u{hex} escapes) unescaped into `dst`, replacing its text. Returns its length, -1
   *  when none is left, or -Code.Parse when malformed or longer than dst's capacity,
   *  after which this is empty. */
  nextValue(dst: Out): i32 {
    dst.clear();
    const n = sfy_values_next(changetype<usize>(this), dst.ptr, dst.cap);
    if (n > 0) dst.len = n;
    return n;
  }

  /** Points `s` at the next string of a readStrings buffer (u32 LE length + bytes each)
   *  and consumes it; false when none is left or the rest is truncated. */
  nextString(s: Str): bool {
    const buf = this.ptr;
    if (!sfy_strings_next(buf, this.len, AT, changetype<usize>(s))) return false;
    this.set(buf + load<u32>(AT), this.len - load<u32>(AT));
    store<u32>(AT, 0);
    return true;
  }
}

const AT = memory.data(4);

// ---- Output (ABI §7) ----

/** An append-only text buffer over static memory (the C ABI's sch_out): the event's output
 *  records, or any text you compose (a log message, an edit's ops). Once full, `overflow` is
 *  set and appends are dropped. Every put takes a string (written as UTF-8), a Str (bytes
 *  verbatim) or, for put, an integer (decimal). */
export class Out extends Str {
  cap: u32;
  overflow: u32 = 0;

  /** A buffer of `cap` bytes at `ptr`, e.g. `new Out(memory.data(N), N)` at top level,
   *  so the object is allocated once, by the start function. */
  constructor(ptr: usize, cap: u32) {
    super(ptr, 0);
    this.cap = cap;
  }

  private get me(): usize {
    return changetype<usize>(this);
  }

  /** Empties the buffer and clears `overflow`. */
  clear(): Out {
    this.len = 0;
    this.overflow = 0;
    return this;
  }

  /** Raw text, or an integer in decimal. */
  put<T>(v: T): Out {
    if (isInteger<T>()) {
      const n = decimal(<i64>v);
      sfy_put(this.me, DIGITS + 20 - n, n);
    } else if (args1(v)) sfy_put(this.me, argA.ptr, argA.len);
    else this.overflow = 1;
    return this;
  }

  /** One raw byte. */
  putByte(b: u8): Out {
    store<u8>(DIGITS, b);
    sfy_put(this.me, DIGITS, 1);
    return this;
  }

  /** One line-record value: bare when legal, else quoted with \" \\ \n \t escaped and
   *  other control characters as \u{x} (lowercase hex, no leading zeros). */
  putValue<T>(v: T): Out {
    if (args1(v)) sfy_put_value(this.me, argA.ptr, argA.len);
    else this.overflow = 1;
    return this;
  }

  /** `contribute <kind>`: replaces this plugin's set of `kind` (a KIND_* constant) with
   *  `body`, line-record text with one record per line, written verbatim. */
  contribute<T>(kind: string, body: T): Out {
    if (args2(kind, body)) sfy_contribute(this.me, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }

  /** contribute for a kind with a scope (annotations). */
  contributeScoped<S, T>(kind: string, scope: S, body: T): Out {
    if (args2(kind, scope) && arg(body, argC))
      sfy_contribute_scoped(this.me, argA.ptr, argA.len, argB.ptr, argB.len, argC.ptr, argC.len);
    else this.overflow = 1;
    return this;
  }

  /** A staged edit of `doc`: the user reviews `ops` (edits spec §1, one per line) first. */
  stage<L, T>(doc: u32, label: L, ops: T): Out {
    return this.edit(doc, 1, label, ops);
  }

  /** An edit of `doc` applied at once, one undo step. */
  commit<L, T>(doc: u32, label: L, ops: T): Out {
    return this.edit(doc, 0, label, ops);
  }

  /** A simulation job; follow it with vary records for its variables. */
  run<B, C, K>(bench: B, config: C, corner: K): Out {
    if (args2(bench, config) && arg(corner, argC))
      sfy_run(this.me, argA.ptr, argA.len, argB.ptr, argB.len, argC.ptr, argC.len);
    else this.overflow = 1;
    return this;
  }

  /** Sets `name` to `value` in the run written just before. */
  vary<N, V>(name: N, value: V): Out {
    if (args2(name, value)) sfy_vary(this.me, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }

  /** This plugin's state projection; the first subscribes it to EventKind.StateChanged. */
  state<T>(body: T): Out {
    if (args1(body)) sfy_state(this.me, argA.ptr, argA.len);
    else this.overflow = 1;
    return this;
  }

  /** A command as the user's own input would run it (grant `commands`); `arg` may be empty. */
  command<N, A>(name: N, arg_: A): Out {
    if (args2(name, arg_)) sfy_command(this.me, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }

  /** The visual diff of `doc` against `old`, a whole older file text (empty: clears it). */
  compare<L, T>(doc: u32, label: L, old: T): Out {
    if (args2(label, old)) sfy_compare(this.me, doc, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }

  /** A read-only text tab; replaces this plugin's own of that title. */
  textTab<N, T>(title: N, body: T): Out {
    if (args2(title, body)) sfy_text(this.me, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }

  /** Asks for a timer event `id` after `ms` (at most 86 400 000). */
  timer(id: u32, ms: u32): Out {
    sfy_timer(this.me, id, ms);
    return this;
  }

  /** A log line, queued with the other outputs (hostLog writes at once). */
  log<T>(level: Level, text: T): Out {
    if (args1(text)) sfy_log(this.me, level, argA.ptr, argA.len);
    else this.overflow = 1;
    return this;
  }

  private edit<L, T>(doc: u32, stage: u32, label: L, ops: T): Out {
    if (args2(label, ops)) sfy_edit(this.me, doc, stage, argA.ptr, argA.len, argB.ptr, argB.len);
    else this.overflow = 1;
    return this;
  }
}

const DIGITS = memory.data(20);

// v in decimal at the end of DIGITS; its length.
function decimal(v: i64): u32 {
  let n: u32 = 0;
  let u = v < 0 ? 0 - <u64>v : <u64>v;
  do {
    store<u8>(DIGITS + 19 - n++, <u8>(0x30 + u % 10));
    u /= 10;
  } while (u);
  if (v < 0) store<u8>(DIGITS + 19 - n++, 0x2d);
  return n;
}

// ---- String arguments: a string encoded into SCRATCH, a Str as is ----

const SCRATCH = memory.data(SCRATCH_MAX);
let used: u32 = 0;
const argA = new Str();
const argB = new Str();
const argC = new Str();

function arg<T>(v: T, dst: Str): bool {
  if (!isString<T>()) {
    const s = changetype<Str>(v);
    dst.set(s.ptr, s.len);
    return true;
  }
  const str = changetype<string>(v);
  const n = <u32>String.UTF8.byteLength(str);
  if (n > SCRATCH_MAX - used) return false;
  String.UTF8.encodeUnsafe(changetype<usize>(str), str.length, SCRATCH + used);
  dst.set(SCRATCH + used, n);
  used += n;
  return true;
}

function args1<A>(a: A): bool {
  used = 0;
  return arg(a, argA);
}

function args2<A, B>(a: A, b: B): bool {
  used = 0;
  return arg(a, argA) && arg(b, argB);
}

// The import wrappers take a string or a Str for each text or data argument; a string
// over SCRATCH_MAX bytes of UTF-8 answers -Code.Space without calling the host.

/** Evaluates a scalar expression in `doc`'s cell scope. Inverted: returns a handle; the
 *  value arrives as an io_done event in the same delivery. */
export function evaluate<T>(doc: u32, expr: T): i32 {
  return args1(expr) ? eval_(doc, argA.ptr, argA.len) : -Code.Space;
}

/** Logs at once, truncated to 4 KiB; kept only if the event completes. */
export function hostLog<T>(level: Level, text: T): void {
  if (args1(text)) log_(level, argA.ptr, argA.len);
}

/** Reads a project file (grant `read_project` or `read:<NAME>`); handle for io_done. */
export function fsRead<T>(path: T): i32 {
  return args1(path) ? fs_read(argA.ptr, argA.len) : -Code.Space;
}

/** Lists the files under a directory, one relative path per line of io_done's bytes. */
export function fsList<T>(path: T): i32 {
  return args1(path) ? fs_list(argA.ptr, argA.len) : -Code.Space;
}

/** Writes a project file (grant `write_project`); handle for io_done. */
export function fsWrite<P, D>(path: P, data: D): i32 {
  return args2(path, data) ? fs_write(argA.ptr, argA.len, argB.ptr, argB.len) : -Code.Space;
}

/** Removes a file or tree strictly inside `.schemify/` (grant `write_project`). */
export function fsRemove<T>(path: T): i32 {
  return args1(path) ? fs_remove(argA.ptr, argA.len) : -Code.Space;
}

/** Runs a granted binary (`spawn:<binary>`): `argv` is one line of line-record values
 *  (build it with Out.putValue); io_done carries the exit status and stdout then stderr. */
export function spawn<A, S>(argv: A, stdin: S): i32 {
  return args2(argv, stdin) ? spawn_(argA.ptr, argA.len, argB.ptr, argB.len) : -Code.Space;
}

/** Fetches `url` (grant `network`), sending `body`; handle for io_done. */
export function fetch<U, B>(url: U, body: B): i32 {
  return args2(url, body) ? fetch_(argA.ptr, argA.len, argB.ptr, argB.len) : -Code.Space;
}

/** Sets the clipboard's text (grant `clipboard`); handle for io_done. */
export function clipboardSet<T>(text: T): i32 {
  return args1(text) ? clipboard_set(argA.ptr, argA.len) : -Code.Space;
}

/** Whether this machine holds an entitlement to `sku`, the plugin's own paid SKU. */
export function licensed<T>(sku: T): bool {
  return args1(sku) && sfy_licensed(argA.ptr, argA.len) == 1;
}

// ---- Events (ABI §6) ----

export enum EventKind {
  Load,
  Unload,
  Command,
  DocOpened,
  DocClosed,
  DocChanged,
  SelectionChanged,
  NetlistRequest,
  RunJob,
  RunDone,
  IoDone,
  Timer,
  Saved,
  Rejected,
  StateChanged,
  Pointer,
}

/** One event; the fields its kind uses are set, the rest are zero or empty. The handler
 *  gets the same object every time: copy out what must outlive the event. */
export class Event {
  kind: EventKind = EventKind.Load;
  /** command */
  name: Str = new Str();
  /** command: line-record values, walk them with args.nextValue */
  args: Str = new Str();
  /** netlist_request */
  dialect: Str = new Str();
  /** netlist_request */
  bench: Str = new Str();
  /** run_job */
  lang: Str = new Str();
  /** doc_opened, doc_closed, doc_changed, saved */
  doc: u32 = 0;
  /** doc_changed */
  epoch: u32 = 0;
  /** run_job, run_done */
  job: u32 = 0;
  /** io_done */
  handle: u32 = 0;
  /** io_done: >= 0 success (the exit status for spawn), < 0 a negated Code */
  status: i32 = 0;
  /** timer */
  id: u32 = 0;
  /** rejected: a Code */
  code: u32 = 0;
  /** io_done payload, rejected record (raw bytes after the NUL) */
  bytes: Str = new Str();
  /** pointer: down, move or up */
  phase: Str = new Str();
  /** pointer: left, middle, right or none */
  button: Str = new Str();
  /** pointer: snapped world milli-units, y down */
  x: i32 = 0;
  y: i32 = 0;
  /** pointer: 1 Ctrl, 2 Shift, 4 Alt, 8 Super */
  mods: u32 = 0;
}

// The C ABI's sch_event: kind, five strings, seven numbers, the payload, the pointer.
const RAW = memory.data(108);

function strAt(dst: Str, off: usize): void {
  dst.set(load<u32>(RAW + off), load<u32>(RAW + off + 4));
}

function readEvent(ev: Event): void {
  ev.kind = <EventKind>load<u32>(RAW);
  strAt(ev.name, 4);
  strAt(ev.args, 12);
  strAt(ev.dialect, 20);
  strAt(ev.bench, 28);
  strAt(ev.lang, 36);
  ev.doc = load<u32>(RAW + 44);
  ev.epoch = load<u32>(RAW + 48);
  ev.job = load<u32>(RAW + 52);
  ev.handle = load<u32>(RAW + 56);
  ev.status = load<i32>(RAW + 60);
  ev.id = load<u32>(RAW + 64);
  ev.code = load<u32>(RAW + 68);
  strAt(ev.bytes, 72);
  strAt(ev.phase, 80);
  strAt(ev.button, 88);
  ev.x = load<i32>(RAW + 96);
  ev.y = load<i32>(RAW + 100);
  ev.mods = load<u32>(RAW + 104);
}

// ---- The exports (ABI §2) ----

/** Handles one event, writing its outputs to `out`. Every import works here. */
export type EventHandler = (ev: Event, out: Out) => void;
/** Pure expression function `fnId` (D20): `args` are line-record values; write one
 *  canonical value to `result` and return 0, or return a Code. Every import is denied. */
export type CallHandler = (fnId: u32, args: Str, result: Out) => u32;

function noEvent(ev: Event, out: Out): void {}
function noCall(fnId: u32, args: Str, result: Out): u32 {
  return Code.Range;
}

let eventHandler: EventHandler = noEvent;
let callHandler: CallHandler = noCall;

/** Sets the event handler; call it at top level (the start function). */
export function onEvent(h: EventHandler): void {
  eventHandler = h;
}

/** Sets the expression-function handler; the entry file must also re-export schemify_call. */
export function onCall(h: CallHandler): void {
  callHandler = h;
}

let given = false;

/** The plugin's own static buffers (memory.data) instead of the 1 MiB ones. Call it at top
 *  level. */
export function buffers(input: usize, inputMax: u32, output: usize, outputMax: u32): void {
  given = true;
  if (inputMax) sfy_input(input, inputMax);
  if (outputMax) sfy_output(output, outputMax);
}

const output = new Out(0, 0);
const event = new Event();
const callArgs = new Str();

const IN = memory.data(1 << 20);
const OUT = memory.data(1 << 20);

export function schemify_abi(): u32 {
  if (!given) buffers(IN, 1 << 20, OUT, 1 << 20);
  return sfy_abi();
}

export function schemify_alloc(len: u32): usize {
  return sfy_alloc(len);
}

export function schemify_on_event(ptr: usize, len: u32): u64 {
  if (sfy_event_begin(ptr, len, RAW, changetype<usize>(output))) {
    readEvent(event);
    eventHandler(event, output);
  }
  return sfy_event_end(changetype<usize>(output));
}

export function schemify_call(fnId: u32, ptr: usize, len: u32): u64 {
  let code: u32 = Code.Range;
  if (sfy_call_begin(ptr, len, changetype<usize>(callArgs), changetype<usize>(output)))
    code = callHandler(fnId, callArgs, output);
  return sfy_call_end(changetype<usize>(output), code);
}
