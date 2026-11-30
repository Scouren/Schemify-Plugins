// Package schemify: the Schemify plugin ABI v1 for Odin (docs/spec/plugin-abi.md).
//
// No allocator, no context: every procedure is "contextless", so it runs under the host's
// calls without an Odin context. The package itself exports `schemify_abi` and
// `schemify_alloc`; the plugin exports `schemify_on_event` (and, for `functions`,
// `schemify_call`) as one-liners that hand its handler to `on_event` (and `call`):
//
//     @(export)
//     schemify_on_event :: proc "contextless" (ptr, n: u32) -> u64 {
//         return schemify.on_event(ptr, n, handle)
//     }
//
// (Exports carry the handler because `@(init)` never runs without an entry point.) Build:
// odin build . -target:freestanding_wasm32 -no-entry-point -o:size
//
// Buffers are static: an event over 1 MiB is refused (the host reports E_SPACE), and output
// past 1 MiB is replaced by one error log. `buffers` gives the library larger ones.
package schemify

// ---- ABI numbers, generated from the host's ----
// BEGIN GENERATED
ABI_VERSION :: 1

// Error codes (ABI §8); imports return them negated.
Code :: enum u32 {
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
// Wire names of `Code`.
CODE_NAMES :: [Code]string {
	.Denied = "E_DENIED",
	.Gone = "E_GONE",
	.Space = "E_SPACE",
	.Table = "E_TABLE",
	.Column = "E_COLUMN",
	.Range = "E_RANGE",
	.Parse = "E_PARSE",
	.Fuel = "E_FUEL",
	.Version = "E_VERSION",
	.Trap = "E_TRAP",
	.Module = "E_MODULE",
}

// Snapshot tables (ABI §4).
Table :: enum u32 {
	Docs,
	Instances,
	Wires,
	Labels,
	Nets,
	Inst_Params,
	Paths,
	Name_Map,
	Violations,
	Doc_Vars,
	Bench_Specs,
	Bench_Outputs,
	Results,
	Selection,
	Ui_Nodes,
	Tabs,
	Tool,
	Status,
	Options,
	Camera,
	Dialog,
	Dialog_Rows,
}

// Column ids per table: `u32(Nets_Col.Pin_Count)`.
Docs_Col :: enum u32 {
	Handle, // u32
	Kind, // u8
	Dirty, // u8
	Path, // str
	Cell, // str
}
Instances_Col :: enum u32 {
	Doc, // u32
	Id, // u32
	X, // i32
	Y, // i32
	Orient, // u8
	Cell, // str
	Name, // str
}
Wires_Col :: enum u32 {
	Doc, // u32
	Id, // u32
	X1, // i32
	Y1, // i32
	X2, // i32
	Y2, // i32
	Net, // u32
}
Labels_Col :: enum u32 {
	Doc, // u32
	Id, // u32
	X, // i32
	Y, // i32
	Net, // u32
	Text, // str
}
Nets_Col :: enum u32 {
	Name, // str
	Width, // u16
	Global, // u8
	Pin_Count, // u32
}
Inst_Params_Col :: enum u32 {
	Inst_Row, // u32
	Name, // str
	Value, // str
	Source, // u8
}
Paths_Col :: enum u32 {
	Path, // str
	Cell, // str
	Impl, // str
	Parent, // u32
}
Name_Map_Col :: enum u32 {
	Path, // str
	Emitted, // str
}
Violations_Col :: enum u32 {
	Code, // str
	Severity, // u8
	Object, // u32
	Param, // str
}
Doc_Vars_Col :: enum u32 {
	Name, // str
	Expr, // str
	Value, // str
}
Bench_Specs_Col :: enum u32 {
	Name, // str
	Expr, // str
	Min, // str
	Max, // str
}
Bench_Outputs_Col :: enum u32 {
	Name, // str
	Expr, // str
	Min, // str
	Max, // str
}
Results_Col :: enum u32 {
	Job, // u32
	Output, // str
	Value, // str
	Pass, // u8
}
Selection_Col :: enum u32 {
	Doc, // u32
	Id, // u32
}
Ui_Nodes_Col :: enum u32 {
	Id, // str
	Kind, // u8
	Parent, // str
	Owner, // u16
}
Tabs_Col :: enum u32 {
	Doc, // u32
	Title, // str
	Active, // u8
	Dirty, // u8
	Symbol, // u8
	Text, // u8
}
Tool_Col :: enum u32 {
	Name, // str
	Owner, // u32
}
Status_Col :: enum u32 {
	X, // i32
	Y, // i32
	Selected, // u32
	Path, // str
	Message, // str
}
Options_Col :: enum u32 {
	Name, // str
	Value, // str
}
Camera_Col :: enum u32 {
	X, // i32
	Y, // i32
	Scale, // u32
}
Dialog_Col :: enum u32 {
	Kind, // str
	Purpose, // str
	Title, // str
	Text, // str
	Note, // str
}
Dialog_Rows_Col :: enum u32 {
	Label, // str
	Value, // str
	Editable, // u8
}

// Log levels.
Level :: enum u32 {
	Error,
	Warn,
	Info,
	Debug,
}

// Contribution kinds (ABI §1).
Kind :: enum {
	Ui,
	Commands,
	Keymap,
	Annotations,
	Functions,
	Dialects,
	Runners,
	Checks,
	Constraint_Types,
	Options,
}
// Wire names of `Kind`.
KIND_NAMES :: [Kind]string {
	.Ui = "ui",
	.Commands = "commands",
	.Keymap = "keymap",
	.Annotations = "annotations",
	.Functions = "functions",
	.Dialects = "dialects",
	.Runners = "runners",
	.Checks = "checks",
	.Constraint_Types = "constraint_types",
	.Options = "options",
}
// END GENERATED

// The success value of a `Call_Handler`; every other `Code` is a failure.
OK :: Code(0)

// ---- The C ABI (schemify_core.wasm, sdk/zig/capi.zig). Negative returns are -Code. ----
// Odin imports a foreign wasm library rather than linking it: join the built module with the
// core by `sdk/merge.sh plugin.wasm`.

foreign import host "schemify_core"

@(default_calling_convention = "contextless")
foreign host {
	// Rows in `table` (a `Table`, or any number: unknown ones are -E_TABLE).
	@(link_name = "sfy_table_len")
	table_len :: proc(table: Table) -> i32 ---
	// Bumps whenever `table`'s rows change; equal epochs mean an unchanged table.
	@(link_name = "sfy_table_epoch")
	table_epoch :: proc(table: Table) -> i32 ---
	// Returns a handle for the `io_done` that carries the clipboard text.
	@(link_name = "sfy_clipboard_get")
	clipboard_get :: proc() -> i32 ---
	@(private, link_name = "sfy_read_column")
	raw_read_column :: proc(table: Table, column, start, count: u32, dst: rawptr, dst_len: u32) -> i32 ---
	@(private, link_name = "sfy_read_strings")
	raw_read_strings :: proc(table: Table, column, start, count: u32, dst: rawptr, dst_len: u32) -> i32 ---
	@(private, link_name = "sfy_eval")
	raw_eval :: proc(doc: u32, expr: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_host_log")
	raw_log :: proc(level: Level, text: [^]u8, len: u32) ---
	@(private, link_name = "sfy_fs_read")
	raw_fs_read :: proc(path: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_fs_list")
	raw_fs_list :: proc(path: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_fs_write")
	raw_fs_write :: proc(path: [^]u8, path_len: u32, data: [^]u8, data_len: u32) -> i32 ---
	@(private, link_name = "sfy_fs_remove")
	raw_fs_remove :: proc(path: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_spawn")
	raw_spawn :: proc(argv: [^]u8, argv_len: u32, stdin: [^]u8, stdin_len: u32) -> i32 ---
	@(private, link_name = "sfy_fetch")
	raw_fetch :: proc(url: [^]u8, url_len: u32, body: [^]u8, body_len: u32) -> i32 ---
	@(private, link_name = "sfy_clipboard_set")
	raw_clipboard_set :: proc(text: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_licensed")
	c_licensed :: proc(sku: [^]u8, len: u32) -> i32 ---
	@(private, link_name = "sfy_abi")
	c_abi :: proc() -> u32 ---
	@(private, link_name = "sfy_alloc")
	c_alloc :: proc(len: u32) -> u32 ---
	@(private, link_name = "sfy_input")
	c_input :: proc(buf: [^]u8, cap: u32) ---
	@(private, link_name = "sfy_output")
	c_output :: proc(buf: [^]u8, cap: u32) ---
	@(private, link_name = "sfy_event_begin")
	c_event_begin :: proc(ptr, len: u32, ev: ^C_Event, out: ^Raw_Out) -> u32 ---
	@(private, link_name = "sfy_event_end")
	c_event_end :: proc(out: ^Raw_Out) -> u64 ---
	@(private, link_name = "sfy_call_begin")
	c_call_begin :: proc(ptr, len: u32, args: ^Str, out: ^Raw_Out) -> u32 ---
	@(private, link_name = "sfy_call_end")
	c_call_end :: proc(out: ^Raw_Out, code: u32) -> u64 ---
	@(private, link_name = "sfy_values_next")
	c_values_next :: proc(rest: ^Str, dst: [^]u8, cap: u32) -> i32 ---
	@(private, link_name = "sfy_strings_next")
	c_strings_next :: proc(buf: [^]u8, len: u32, at: ^u32, s: ^Str) -> u32 ---
	@(private, link_name = "sfy_put")
	c_put :: proc(o: ^Raw_Out, s: [^]u8, len: u32) ---
	@(private, link_name = "sfy_put_u32")
	c_put_u32 :: proc(o: ^Raw_Out, v: u32) ---
	@(private, link_name = "sfy_put_i32")
	c_put_i32 :: proc(o: ^Raw_Out, v: i32) ---
	@(private, link_name = "sfy_put_value")
	c_put_value :: proc(o: ^Raw_Out, v: [^]u8, len: u32) ---
	@(private, link_name = "sfy_contribute")
	c_contribute :: proc(o: ^Raw_Out, kind: [^]u8, kn: u32, body: [^]u8, bn: u32) ---
	@(private, link_name = "sfy_contribute_scoped")
	c_contribute_scoped :: proc(o: ^Raw_Out, kind: [^]u8, kn: u32, scope: [^]u8, sn: u32, body: [^]u8, bn: u32) ---
	@(private, link_name = "sfy_edit")
	c_edit :: proc(o: ^Raw_Out, doc, stage: u32, label: [^]u8, ln: u32, ops: [^]u8, on: u32) ---
	@(private, link_name = "sfy_run")
	c_run :: proc(o: ^Raw_Out, bench: [^]u8, bn: u32, config: [^]u8, cn: u32, corner: [^]u8, rn: u32) ---
	@(private, link_name = "sfy_vary")
	c_vary :: proc(o: ^Raw_Out, var: [^]u8, vn: u32, value: [^]u8, xn: u32) ---
	@(private, link_name = "sfy_state")
	c_state :: proc(o: ^Raw_Out, body: [^]u8, n: u32) ---
	@(private, link_name = "sfy_command")
	c_command :: proc(o: ^Raw_Out, name: [^]u8, nn: u32, arg: [^]u8, an: u32) ---
	@(private, link_name = "sfy_compare")
	c_compare :: proc(o: ^Raw_Out, doc: u32, label: [^]u8, ln: u32, old: [^]u8, on: u32) ---
	@(private, link_name = "sfy_text")
	c_text :: proc(o: ^Raw_Out, title: [^]u8, tn: u32, body: [^]u8, bn: u32) ---
	@(private, link_name = "sfy_timer")
	c_timer :: proc(o: ^Raw_Out, id, ms: u32) ---
	@(private, link_name = "sfy_log")
	c_log :: proc(o: ^Raw_Out, level: Level, text: [^]u8, n: u32) ---
}

// Copies rows start..start+count of a fixed-width column (little-endian) into `dst`, whose
// element type must match the column's (`u32` for `Nets_Col.Pin_Count`); returns bytes
// written. -E_COLUMN for a string column, -E_RANGE for rows past the table or a short `dst`.
read_column :: proc "contextless" (table: Table, column: u32, start, count: u32, dst: []$T) -> i32 {
	return raw_read_column(table, column, start, count, raw_data(dst), u32(len(dst) * size_of(T)))
}

// Copies `count` strings as u32 length + UTF-8 bytes each into `dst`; walk them with
// `strings_next`. On -E_SPACE the needed size is in the first 4 bytes of `dst`.
read_strings :: proc "contextless" (table: Table, column: u32, start, count: u32, dst: []u8) -> i32 {
	return raw_read_strings(table, column, start, count, raw_data(dst), u32(len(dst)))
}

// Inverted: returns a handle; the value arrives as an `io_done` event.
eval :: proc "contextless" (doc: u32, expr: string) -> i32 {
	return raw_eval(doc, raw_data(expr), u32(len(expr)))
}

// Logs at once, bypassing the output buffer: survives an event that later traps.
host_log :: proc "contextless" (level: Level, text: string) {
	raw_log(level, raw_data(text), u32(len(text)))
}

// Capability imports (grant them in schemify.project); each returns a handle for `io_done`.
// Paths are project-relative; anything else is -E_DENIED.
fs_read :: proc "contextless" (path: string) -> i32 {
	return raw_fs_read(raw_data(path), u32(len(path)))
}
// `io_done` bytes: one path relative to `path` per line, recursive.
fs_list :: proc "contextless" (path: string) -> i32 {
	return raw_fs_list(raw_data(path), u32(len(path)))
}
fs_write :: proc "contextless" (path: string, data: []u8) -> i32 {
	return raw_fs_write(raw_data(path), u32(len(path)), raw_data(data), u32(len(data)))
}
fs_remove :: proc "contextless" (path: string) -> i32 {
	return raw_fs_remove(raw_data(path), u32(len(path)))
}
// `argv` is one line of line-record values (write it with `put_value`); `io_done` status is
// the exit status, bytes are stdout then stderr.
spawn :: proc "contextless" (argv: string, stdin: []u8) -> i32 {
	return raw_spawn(raw_data(argv), u32(len(argv)), raw_data(stdin), u32(len(stdin)))
}
fetch :: proc "contextless" (url: string, body: []u8) -> i32 {
	return raw_fetch(raw_data(url), u32(len(url)), raw_data(body), u32(len(body)))
}
clipboard_set :: proc "contextless" (text: string) -> i32 {
	return raw_clipboard_set(raw_data(text), u32(len(text)))
}

// Whether this machine holds an entitlement to `sku`, the plugin's own paid SKU.
licensed :: proc "contextless" (sku: string) -> bool {return c_licensed(raw_data(sku), u32(len(sku))) == 1}

// Next string of a `read_strings` buffer, advancing `rest` past it (start with
// `buf[:written]`); false when none is left or the buffer is truncated. The string borrows
// the buffer.
strings_next :: proc "contextless" (rest: ^[]u8) -> (s: string, ok: bool) {
	at: u32
	c: Str
	if c_strings_next(raw_data(rest^), u32(len(rest^)), &at, &c) == 0 do return
	rest^ = rest[at:]
	return text(c), true
}

// The C ABI's `sch_str`, `sch_event` and `sch_out`.
@(private)
Str :: struct {
	ptr: [^]u8,
	len: u32,
}
@(private)
C_Event :: struct {
	kind:                             u32,
	name, args, dialect, bench, lang: Str,
	doc, epoch, job, handle:          u32,
	status:                           i32,
	id:                               u32,
	code:                             Code,
	bytes, phase, button:             Str,
	x, y:                             i32,
	mods:                             u32,
}
@(private)
Raw_Out :: struct {
	buf:                [^]u8,
	len, cap, overflow: u32,
}

@(private)
text :: proc "contextless" (s: Str) -> string {return string(s.ptr[:s.len])}

@(private)
raw :: proc "contextless" (o: ^Out) -> Raw_Out {
	return {raw_data(o.buf), u32(o.len), u32(len(o.buf)), u32(o.overflow)}
}

@(private)
keep :: proc "contextless" (o: ^Out, r: Raw_Out) {
	o.len = int(r.len)
	o.overflow = r.overflow != 0
}

// ---- Events (ABI §6) ----

Event_Kind :: enum u8 {
	Load,
	Unload,
	Command,
	Doc_Opened,
	Doc_Closed,
	Doc_Changed,
	Selection_Changed,
	Netlist_Request,
	Run_Job,
	Run_Done,
	Io_Done,
	Timer,
	Saved,
	Rejected,
	State_Changed,
	Pointer,
}

// One event; the fields its kind uses are set, the rest are zero. Strings borrow the input
// buffer, which lives until the handler returns.
Event :: struct {
	kind:    Event_Kind,
	name:    string, // command
	args:    string, // command: line-record values, walk with `values_next`
	dialect: string, // netlist_request
	bench:   string, // netlist_request
	lang:    string, // run_job
	doc:     u32, // doc_opened, doc_closed, doc_changed, saved
	epoch:   u32, // doc_changed
	job:     u32, // run_job, run_done
	handle:  u32, // io_done
	status:  i32, // io_done: >= 0 success (exit status for spawn), < 0 -Code
	id:      u32, // timer
	code:    Code, // rejected
	bytes:   string, // io_done payload, rejected record
	phase:   string, // pointer: down, move or up
	button:  string, // pointer: left, middle, right or none
	x, y:    i32, // pointer: snapped world milli-units, y down
	mods:    u32, // pointer: 1 Ctrl, 2 Shift, 4 Alt, 8 Super
}

// ---- Line-record values (format spec §2): `bare` or "quoted \"escaped\"" ----

// A cursor over line-record values: `it := Values{rest = ev.args}`, then
// `for v in values_next(&it, buf[:]) {...}`; afterwards `it.malformed` tells a bad value
// from the end.
Values :: struct {
	rest:      string,
	malformed: bool, // set when values_next stopped on a malformed value (or one over dst)
}

// The next value, unescaped into `dst` (the result borrows it); false at the end or on a
// malformed value, which also sets `it.malformed` and stops the cursor.
values_next :: proc "contextless" (it: ^Values, dst: []u8) -> (value: string, ok: bool) {
	rest := Str{raw_data(it.rest), u32(len(it.rest))}
	n := c_values_next(&rest, raw_data(dst), u32(len(dst)))
	it.rest = text(rest)
	if n < -1 do it.malformed = true
	if n < 0 do return
	return string(dst[:n]), true
}

// ---- Output (ABI §7) ----

// An append-only text buffer: the event's output records, or any text you compose (a log
// message, an edit's ops) over your own `[N]u8`: `t := schemify.Out{buf = mem[:]}`. Once
// full, `overflow` is set and appends are dropped.
Out :: struct {
	buf:      []u8,
	len:      int,
	overflow: bool,
}

// What has been written so far; borrows `o.buf`.
out_str :: proc "contextless" (o: ^Out) -> string {return string(o.buf[:o.len])}

// Constants cannot be indexed by a variable; this copy can.
@(private, rodata)
kind_names := KIND_NAMES

// Raw text.
put :: proc "contextless" (o: ^Out, s: string) {
	r := raw(o)
	c_put(&r, raw_data(s), u32(len(s)))
	keep(o, r)
}

// Decimal.
put_u32 :: proc "contextless" (o: ^Out, v: u32) {
	r := raw(o)
	c_put_u32(&r, v)
	keep(o, r)
}

// Decimal, `-` for negatives.
put_i32 :: proc "contextless" (o: ^Out, v: i32) {
	r := raw(o)
	c_put_i32(&r, v)
	keep(o, r)
}

// One value: bare if legal, else quoted with \" \\ \n \t and other controls as \u{x}.
put_value :: proc "contextless" (o: ^Out, v: string) {
	r := raw(o)
	c_put_value(&r, raw_data(v), u32(len(v)))
	keep(o, r)
}

// Records. A body is line-record text, one record per line; it is written verbatim.
// Contributions are immediate-mode: each one replaces the plugin's whole set of that kind.
contribute :: proc "contextless" (o: ^Out, kind: Kind, body: string) {
	k := kind_names[kind]
	r := raw(o)
	c_contribute(&r, raw_data(k), u32(len(k)), raw_data(body), u32(len(body)))
	keep(o, r)
}

// Like `contribute`, but replaces only the set under `scope` (e.g. one check's annotations).
contribute_scoped :: proc "contextless" (o: ^Out, kind: Kind, scope, body: string) {
	k := kind_names[kind]
	r := raw(o)
	c_contribute_scoped(&r, raw_data(k), u32(len(k)), raw_data(scope), u32(len(scope)), raw_data(body), u32(len(body)))
	keep(o, r)
}

// An edit of `doc`: staged (previewed, not yet on the undo stack) when `stage`, else
// committed as one undo step named `label`.
edit :: proc "contextless" (o: ^Out, doc: u32, stage: bool, label, ops: string) {
	r := raw(o)
	c_edit(&r, doc, u32(stage), raw_data(label), u32(len(label)), raw_data(ops), u32(len(ops)))
	keep(o, r)
}

// A simulation run; its `run_done` comes back to this plugin. Follow with `vary` calls.
run :: proc "contextless" (o: ^Out, bench, config, corner: string) {
	r := raw(o)
	c_run(&r, raw_data(bench), u32(len(bench)), raw_data(config), u32(len(config)), raw_data(corner), u32(len(corner)))
	keep(o, r)
}

// One variable override of the `run` written just before.
vary :: proc "contextless" (o: ^Out, var, value: string) {
	r := raw(o)
	c_vary(&r, raw_data(var), u32(len(var)), raw_data(value), u32(len(value)))
	keep(o, r)
}

// This plugin's state projection; the first subscribes it to State_Changed.
state :: proc "contextless" (o: ^Out, body: string) {
	r := raw(o)
	c_state(&r, raw_data(body), u32(len(body)))
	keep(o, r)
}

// A command as the user's own input would run it (grant `commands`); `arg` may be empty.
command :: proc "contextless" (o: ^Out, name, arg: string) {
	r := raw(o)
	c_command(&r, raw_data(name), u32(len(name)), raw_data(arg), u32(len(arg)))
	keep(o, r)
}

// The visual diff of `doc` against `old`, a whole older file text (empty: clears it).
compare :: proc "contextless" (o: ^Out, doc: u32, label, old: string) {
	r := raw(o)
	c_compare(&r, doc, raw_data(label), u32(len(label)), raw_data(old), u32(len(old)))
	keep(o, r)
}

// A read-only text tab; replaces this plugin's own of that title.
text_tab :: proc "contextless" (o: ^Out, title, body: string) {
	r := raw(o)
	c_text(&r, raw_data(title), u32(len(title)), raw_data(body), u32(len(body)))
	keep(o, r)
}

// A `timer` event with `id` at the first frame `ms` milliseconds or more from now.
timer :: proc "contextless" (o: ^Out, id, ms: u32) {
	r := raw(o)
	c_timer(&r, id, ms)
	keep(o, r)
}

// A log record; dropped with the rest of the output if the event traps (see `host_log`).
log :: proc "contextless" (o: ^Out, level: Level, text: string) {
	r := raw(o)
	c_log(&r, level, raw_data(text), u32(len(text)))
	keep(o, r)
}

// ---- The exports (ABI §2) ----

// The plugin's own static buffers instead of the 1 MiB ones; output from the next
// event on. Call it on Load; an empty one is kept.
buffers :: proc "contextless" (input, output: []u8) {
	if len(input) > 0 do c_input(raw_data(input), u32(len(input)))
	if len(output) > 0 do c_output(raw_data(output), u32(len(output)))
}

// The plugin's event handler; `out` is the event's output.
Handler :: proc "contextless" (ev: Event, out: ^Out)
// A pure expression function `fn_id` (D20): `args` are line-record values; write one
// canonical value into `result` and return OK, or a Code. Every import is denied here.
Call_Handler :: proc "contextless" (fn_id: u32, args: string, result: ^Out) -> Code

@(export)
schemify_abi :: proc "contextless" () -> u32 {
	buffers(in_buf[:], out_buf[:])
	return c_abi()
}

@(private)
in_buf: [1 << 20]u8
@(private)
out_buf: [1 << 20]u8

@(export)
schemify_alloc :: proc "contextless" (n: u32) -> u32 {return c_alloc(n)}

// The body of the plugin's `schemify_on_event` export: runs `handler` on the event in the
// input buffer; an unparsable event logs an error instead.
on_event :: proc "contextless" (ptr, n: u32, handler: Handler) -> u64 {
	c: C_Event
	r: Raw_Out
	if c_event_begin(ptr, n, &c, &r) != 0 {
		out := Out{buf = r.buf[:r.cap]}
		handler(Event{
			kind = Event_Kind(c.kind), name = text(c.name), args = text(c.args),
			dialect = text(c.dialect), bench = text(c.bench), lang = text(c.lang),
			doc = c.doc, epoch = c.epoch, job = c.job, handle = c.handle, status = c.status,
			id = c.id, code = c.code, bytes = text(c.bytes), phase = text(c.phase),
			button = text(c.button), x = c.x, y = c.y, mods = c.mods,
		}, &out)
		keep_raw(&r, out)
	}
	return c_event_end(&r)
}

// The body of the plugin's optional `schemify_call` export (for `functions`
// contributions): runs `handler` on the args; an empty or overflowing result is E_PARSE or
// E_SPACE.
call :: proc "contextless" (fn_id, ptr, n: u32, handler: Call_Handler) -> u64 {
	args: Str
	r: Raw_Out
	if c_call_begin(ptr, n, &args, &r) == 0 do return c_call_end(&r, u32(Code.Range))
	out := Out{buf = r.buf[:r.cap]}
	code := handler(fn_id, text(args), &out)
	keep_raw(&r, out)
	return c_call_end(&r, u32(code))
}

@(private)
keep_raw :: proc "contextless" (r: ^Raw_Out, o: Out) {
	r.len = u32(o.len)
	r.overflow = u32(o.overflow)
}
