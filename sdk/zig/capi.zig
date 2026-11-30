//! capi.zig: the plugin ABI as a C ABI, over the Zig SDK (`schemify.zig`): the one
//! implementation every other language binds to. `zig build sdk` makes it
//! `libschemify.a` (linked into a module) and `schemify_core.wasm` (merged into one, for
//! languages that cannot link a C object); `../c/schemify.h` declares it.
//!
//! A plugin keeps the four module exports and forwards them: `sfy_abi`, `sfy_alloc`,
//! `sfy_event_begin` .. handler .. `sfy_event_end`, `sfy_call_begin` .. function ..
//! `sfy_call_end`. No function pointer crosses the boundary, so a merged module with its own
//! function table works too. Pointers are guest addresses, strings are (pointer, length):
//! every argument is a 32-bit scalar, so no language's struct-passing rule matters.
// tidy: allow-file(line-too-long) guest SDK (own toolchain)
const std = @import("std");
const numbers = @import("schemify/numbers.zig");
const imports = @import("schemify/imports.zig");
const values = @import("schemify/values.zig");
const Event = @import("schemify/event.zig").Event;
const out_mod = @import("schemify/out.zig");
const Out = out_mod.Out;
const EditMode = out_mod.EditMode;
const raw = imports.raw;

/// The fallback buffers are small: they are bytes of `libschemify.a`. A binding gives the
/// library its own (`sfy_input`, `sfy_output`), 1 MiB each, from its `schemify_abi`.
const BUF_MAX = 4 << 10;
var in_buf: [BUF_MAX]u8 = undefined;
var out_buf: [BUF_MAX]u8 = undefined;
var in_len: u32 = 0;
/// The buffers in use: the static ones, or the plugin's own larger ones (`sfy_input`,
/// `sfy_output`).
var input: []u8 = &in_buf;
var output: []u8 = &out_buf;

/// `sfy_str`.
const Str = extern struct {
    ptr: ?[*]const u8 = null,
    len: u32 = 0,

    fn of(s: []const u8) Str {
        return .{ .ptr = s.ptr, .len = @intCast(s.len) };
    }
    fn slice(s: Str) []const u8 {
        return bytes(s.ptr, s.len);
    }
};

/// `sfy_event`: the fields its kind uses are set, the rest are zero.
const CEvent = extern struct {
    kind: u32 = 0,
    name: Str = .{},
    args: Str = .{},
    dialect: Str = .{},
    bench: Str = .{},
    lang: Str = .{},
    doc: u32 = 0,
    epoch: u32 = 0,
    job: u32 = 0,
    handle: u32 = 0,
    status: i32 = 0,
    id: u32 = 0,
    code: u32 = 0,
    bytes: Str = .{},
    phase: Str = .{},
    button: Str = .{},
    x: i32 = 0,
    y: i32 = 0,
    mods: u32 = 0,
};

/// `sfy_out`: an `Out` over the caller's buffer.
const COut = extern struct {
    buf: [*]u8,
    len: u32,
    cap: u32,
    overflow: u32,

    fn with(o: *COut, comptime f: anytype, args: anytype) void {
        var z: Out = .{ .buf = o.buf[0..o.cap], .len = o.len, .overflow = o.overflow != 0 };
        @call(.auto, f, .{&z} ++ args);
        o.len = @intCast(z.len);
        o.overflow = @intFromBool(z.overflow);
    }
};

fn bytes(ptr: ?[*]const u8, len: u32) []const u8 {
    return if (len == 0) "" else ptr.?[0..len];
}

// ---- the module's exports ----

export fn sfy_abi() u32 {
    return numbers.abi_version;
}

export fn sfy_alloc(len: u32) usize {
    if (len > input.len) return 0; // the host reports E_SPACE
    in_len = len;
    return @intFromPtr(input.ptr);
}

/// Receives input in the plugin's own buffer from the next `sfy_alloc` on.
export fn sfy_input(buf: [*]u8, cap: u32) void {
    input = buf[0..cap];
    in_len = 0;
}

/// Writes outputs and results to the plugin's own buffer from the next event on.
export fn sfy_output(buf: [*]u8, cap: u32) void {
    output = buf[0..cap];
}

fn reset(out: *COut) void {
    out.* = .{ .buf = output.ptr, .len = 0, .cap = @intCast(output.len), .overflow = 0 };
}

/// Starts an event: 1 when the handler should run on `ev`; `out` is ready either way.
export fn sfy_event_begin(ptr: usize, len: u32, ev: *CEvent, out: *COut) u32 {
    reset(out);
    if (!ours(ptr, len)) return 0;
    const e = Event.parse(input[0..len]) catch |why| {
        // A newer host's event is ignored: additions never break a plugin.
        if (why == error.Parse) out.with(Out.log, .{ .@"error", "unparsable event" });
        return 0;
    };
    fill(ev, e);
    return 1;
}

export fn sfy_event_end(out: *COut) u64 {
    if (out.overflow != 0) {
        reset(out);
        out.with(Out.log, .{ .@"error", "output over the plugin's buffer, dropped" });
    }
    return if (out.len > 0) pack(@intFromPtr(out.buf), out.len) else 0;
}

/// Starts a function call: 1 when the function should run on `args`.
export fn sfy_call_begin(ptr: usize, len: u32, args: *Str, result: *COut) u32 {
    reset(result);
    if (!ours(ptr, len)) return 0;
    args.* = .of(input[0..len]);
    return 1;
}

/// Ends a call with `code` (0: `result` holds the value).
export fn sfy_call_end(result: *const COut, code: u32) u64 {
    if (code != 0) return pack(0, code);
    if (result.overflow != 0) return pack(0, @backingInt(numbers.Code.space));
    if (result.len == 0) return pack(0, @backingInt(numbers.Code.parse));
    return pack(@intFromPtr(result.buf), result.len);
}

/// The host wrote `len` bytes at `ptr`, and only `sfy_alloc` hands out that address.
fn ours(ptr: usize, len: u32) bool {
    return ptr == @intFromPtr(input.ptr) and len == in_len;
}

fn pack(ptr: usize, len: usize) u64 {
    return (@as(u64, ptr) << 32) | len;
}

// ---- events and values ----

export fn sfy_event_parse(in: ?[*]const u8, len: u32, ev: *CEvent) u32 {
    ev.* = .{};
    fill(ev, Event.parse(bytes(in, len)) catch return @backingInt(numbers.Code.parse));
    return 0;
}

fn fill(ev: *CEvent, e: Event) void {
    ev.* = .{};
    ev.kind = @backingInt(std.meta.activeTag(e));
    switch (e) {
        .load, .unload, .selection_changed, .state_changed => {},
        .pointer => |p| {
            ev.phase = .of(p.phase);
            ev.button = .of(p.button);
            ev.x = p.x;
            ev.y = p.y;
            ev.mods = p.mods;
        },
        .command => |c| {
            ev.name = .of(c.name);
            ev.args = .of(c.args);
        },
        .doc_opened, .doc_closed, .saved => |d| ev.doc = d,
        .doc_changed => |d| {
            ev.doc = d.doc;
            ev.epoch = d.epoch;
        },
        .netlist_request => |n| {
            ev.dialect = .of(n.dialect);
            ev.bench = .of(n.bench);
        },
        .run_job => |r| {
            ev.job = r.job;
            ev.lang = .of(r.lang);
        },
        .run_done => |j| ev.job = j,
        .timer => |i| ev.id = i,
        .io_done => |i| {
            ev.handle = i.handle;
            ev.status = i.status;
            ev.bytes = .of(i.bytes);
        },
        .rejected => |r| {
            ev.code = @backingInt(r.code);
            ev.bytes = .of(r.record);
        },
    }
}

/// The next value of `rest` unescaped into `dst`: its length, -1 at the end, or -E_PARSE.
export fn sfy_values_next(rest: *Str, dst: [*]u8, cap: u32) i32 {
    var v = values.values(rest.slice());
    const got = v.next(dst[0..cap]);
    rest.* = .of(v.rest);
    const s = got catch return -@as(i32, @backingInt(numbers.Code.parse));
    return if (s) |x| @intCast(x.len) else -1;
}

/// The next string of a `sfy_read_strings` buffer: 1, or 0 when none is left.
export fn sfy_strings_next(buf: ?[*]const u8, len: u32, at: *u32, s: *Str) u32 {
    if (at.* > len) return 0;
    var it: imports.Strings = .{ .buf = bytes(buf, len), .at = at.* };
    s.* = .of(it.next() orelse return 0);
    at.* = @intCast(it.at);
    return 1;
}

// ---- output ----

export fn sfy_put(o: *COut, s: ?[*]const u8, s_len: u32) void {
    o.with(Out.put, .{bytes(s, s_len)});
}
export fn sfy_put_u32(o: *COut, v: u32) void {
    o.with(putInt, .{@as(i64, v)});
}
export fn sfy_put_i32(o: *COut, v: i32) void {
    o.with(putInt, .{@as(i64, v)});
}
export fn sfy_put_value(o: *COut, v: ?[*]const u8, v_len: u32) void {
    o.with(Out.putValue, .{bytes(v, v_len)});
}
export fn sfy_contribute(o: *COut, kind: ?[*]const u8, kind_len: u32, body: ?[*]const u8, body_len: u32) void {
    o.with(contribute, .{ bytes(kind, kind_len), @as(?[]const u8, null), bytes(body, body_len) });
}
export fn sfy_contribute_scoped(o: *COut, kind: ?[*]const u8, kind_len: u32, scope: ?[*]const u8, scope_len: u32, body: ?[*]const u8, body_len: u32) void {
    o.with(contribute, .{ bytes(kind, kind_len), @as(?[]const u8, bytes(scope, scope_len)), bytes(body, body_len) });
}
export fn sfy_edit(o: *COut, doc: u32, stage: u32, label: ?[*]const u8, label_len: u32, ops: ?[*]const u8, ops_len: u32) void {
    const mode: EditMode = if (stage != 0) .stage else .commit;
    o.with(Out.edit, .{ doc, mode, bytes(label, label_len), bytes(ops, ops_len) });
}
export fn sfy_run(o: *COut, bench: ?[*]const u8, bench_len: u32, config: ?[*]const u8, config_len: u32, corner: ?[*]const u8, corner_len: u32) void {
    o.with(Out.run, .{ bytes(bench, bench_len), bytes(config, config_len), bytes(corner, corner_len) });
}
export fn sfy_vary(o: *COut, variable: ?[*]const u8, variable_len: u32, value: ?[*]const u8, value_len: u32) void {
    o.with(Out.vary, .{ bytes(variable, variable_len), bytes(value, value_len) });
}
export fn sfy_timer(o: *COut, id: u32, ms: u32) void {
    o.with(Out.timer, .{ id, ms });
}
export fn sfy_log(o: *COut, level: u32, text: ?[*]const u8, text_len: u32) void {
    o.with(Out.log, .{ @as(numbers.Level, @fromBackingInt(@intCast(level & 3))), bytes(text, text_len) });
}

export fn sfy_state(o: *COut, body: ?[*]const u8, body_len: u32) void {
    o.with(Out.state, .{bytes(body, body_len)});
}
export fn sfy_command(o: *COut, name: ?[*]const u8, name_len: u32, arg: ?[*]const u8, arg_len: u32) void {
    o.with(Out.command, .{ bytes(name, name_len), bytes(arg, arg_len) });
}
export fn sfy_compare(o: *COut, doc: u32, label: ?[*]const u8, label_len: u32, old: ?[*]const u8, old_len: u32) void {
    o.with(Out.compare, .{ doc, bytes(label, label_len), bytes(old, old_len) });
}
export fn sfy_text(o: *COut, title: ?[*]const u8, title_len: u32, body: ?[*]const u8, body_len: u32) void {
    o.with(Out.textTab, .{ bytes(title, title_len), bytes(body, body_len) });
}

fn putInt(o: *Out, v: i64) void {
    o.print("{d}", .{v});
}

fn contribute(o: *Out, kind: []const u8, scope: ?[]const u8, body: []const u8) void {
    o.put("contribute ");
    o.put(kind);
    if (scope) |s| {
        o.put(" ");
        o.putValue(s);
    }
    o.put("\n");
    o.verbatim(body);
}

// ---- host imports ----

export fn sfy_table_len(table: u32) i32 {
    return raw.table_len(table);
}
export fn sfy_table_epoch(table: u32) i32 {
    return raw.table_epoch(table);
}
export fn sfy_read_column(table: u32, column: u32, start: u32, count: u32, dst: [*]u8, dst_len: u32) i32 {
    return raw.read_column(table, column, start, count, dst, dst_len);
}
export fn sfy_read_strings(table: u32, column: u32, start: u32, count: u32, dst: [*]u8, dst_len: u32) i32 {
    return raw.read_strings(table, column, start, count, dst, dst_len);
}
export fn sfy_eval(doc: u32, expr: [*]const u8, len: u32) i32 {
    return raw.eval(doc, expr, len);
}
export fn sfy_host_log(level: u32, text: [*]const u8, len: u32) void {
    raw.log(level, text, len);
}
export fn sfy_fs_read(path: [*]const u8, len: u32) i32 {
    return raw.fs_read(path, len);
}
export fn sfy_fs_list(path: [*]const u8, len: u32) i32 {
    return raw.fs_list(path, len);
}
export fn sfy_fs_write(path: [*]const u8, path_len: u32, data: [*]const u8, data_len: u32) i32 {
    return raw.fs_write(path, path_len, data, data_len);
}
export fn sfy_fs_remove(path: [*]const u8, len: u32) i32 {
    return raw.fs_remove(path, len);
}
export fn sfy_spawn(argv: [*]const u8, argv_len: u32, stdin: [*]const u8, stdin_len: u32) i32 {
    return raw.spawn(argv, argv_len, stdin, stdin_len);
}
export fn sfy_fetch(url: [*]const u8, url_len: u32, body: [*]const u8, body_len: u32) i32 {
    return raw.fetch(url, url_len, body, body_len);
}
export fn sfy_clipboard_get() i32 {
    return raw.clipboard_get();
}
export fn sfy_clipboard_set(text: [*]const u8, len: u32) i32 {
    return raw.clipboard_set(text, len);
}
export fn sfy_licensed(sku: [*]const u8, len: u32) i32 {
    return raw.licensed(sku, len);
}
