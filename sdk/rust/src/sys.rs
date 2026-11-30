//! The C ABI (`schemify.h`, implemented in Zig by `libschemify.a`), declared for Rust. Every
//! argument is a 32-bit scalar or a pointer; a string is a pointer and a length.
#![allow(missing_docs, unsafe_code)]

/// `sch_str`.
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Str {
    pub ptr: *const u8,
    pub len: u32,
}

impl Str {
    pub const EMPTY: Str = Str {
        ptr: core::ptr::null(),
        len: 0,
    };

    #[must_use]
    pub fn of(s: &str) -> Str {
        Str {
            ptr: s.as_ptr(),
            len: s.len() as u32,
        }
    }

    /// # Safety
    /// `ptr` is null or names `len` bytes alive for `'a` (the core's input buffer, or a
    /// borrowed argument).
    #[must_use]
    pub unsafe fn bytes<'a>(self) -> &'a [u8] {
        if self.ptr.is_null() {
            return &[];
        }
        // SAFETY: the caller's contract.
        unsafe { core::slice::from_raw_parts(self.ptr, self.len as usize) }
    }
}

/// `sch_event`.
#[repr(C)]
pub struct Event {
    pub kind: u32,
    pub name: Str,
    pub args: Str,
    pub dialect: Str,
    pub bench: Str,
    pub lang: Str,
    pub doc: u32,
    pub epoch: u32,
    pub job: u32,
    pub handle: u32,
    pub status: i32,
    pub id: u32,
    pub code: u32,
    pub bytes: Str,
    pub phase: Str,
    pub button: Str,
    pub x: i32,
    pub y: i32,
    pub mods: u32,
}

/// `sch_out`.
#[repr(C)]
#[derive(Debug)]
pub struct Out {
    pub buf: *mut u8,
    pub len: u32,
    pub cap: u32,
    pub overflow: u32,
}

unsafe extern "C" {
    pub fn sfy_abi() -> u32;
    pub fn sfy_alloc(len: u32) -> usize;
    pub fn sfy_input(buf: *mut u8, cap: u32);
    pub fn sfy_output(buf: *mut u8, cap: u32);
    pub fn sfy_event_begin(ptr: usize, len: u32, ev: *mut Event, out: *mut Out) -> u32;
    pub fn sfy_event_end(out: *mut Out) -> u64;
    pub fn sfy_call_begin(ptr: usize, len: u32, args: *mut Str, out: *mut Out) -> u32;
    pub fn sfy_call_end(out: *const Out, code: u32) -> u64;
    pub fn sfy_values_next(rest: *mut Str, dst: *mut u8, cap: u32) -> i32;
    pub fn sfy_strings_next(buf: *const u8, len: u32, at: *mut u32, s: *mut Str) -> u32;
    pub fn sfy_put(o: *mut Out, s: *const u8, n: u32);
    pub fn sfy_put_value(o: *mut Out, v: *const u8, n: u32);
    pub fn sfy_contribute(o: *mut Out, kind: *const u8, kn: u32, body: *const u8, bn: u32);
    pub fn sfy_contribute_scoped(
        o: *mut Out,
        kind: *const u8,
        kn: u32,
        scope: *const u8,
        sn: u32,
        body: *const u8,
        bn: u32,
    );
    pub fn sfy_edit(
        o: *mut Out,
        doc: u32,
        stage: u32,
        l: *const u8,
        ln: u32,
        b: *const u8,
        bn: u32,
    );
    pub fn sfy_run(
        o: *mut Out,
        bench: *const u8,
        bn: u32,
        config: *const u8,
        cn: u32,
        corner: *const u8,
        rn: u32,
    );
    pub fn sfy_vary(o: *mut Out, var: *const u8, vn: u32, value: *const u8, xn: u32);
    pub fn sfy_timer(o: *mut Out, id: u32, ms: u32);
    pub fn sfy_log(o: *mut Out, level: u32, text: *const u8, n: u32);
    pub fn sfy_state(o: *mut Out, body: *const u8, n: u32);
    pub fn sfy_command(o: *mut Out, name: *const u8, nn: u32, arg: *const u8, an: u32);
    pub fn sfy_compare(o: *mut Out, doc: u32, l: *const u8, ln: u32, old: *const u8, on: u32);
    pub fn sfy_text(o: *mut Out, title: *const u8, tn: u32, body: *const u8, bn: u32);
    pub fn sfy_table_len(table: u32) -> i32;
    pub fn sfy_table_epoch(table: u32) -> i32;
    pub fn sfy_read_column(t: u32, c: u32, start: u32, n: u32, dst: *mut u8, dn: u32) -> i32;
    pub fn sfy_read_strings(t: u32, c: u32, start: u32, n: u32, dst: *mut u8, dn: u32) -> i32;
    pub fn sfy_eval(doc: u32, expr: *const u8, n: u32) -> i32;
    pub fn sfy_host_log(level: u32, text: *const u8, n: u32);
    pub fn sfy_fs_read(path: *const u8, n: u32) -> i32;
    pub fn sfy_fs_list(path: *const u8, n: u32) -> i32;
    pub fn sfy_fs_write(path: *const u8, n: u32, data: *const u8, dn: u32) -> i32;
    pub fn sfy_fs_remove(path: *const u8, n: u32) -> i32;
    pub fn sfy_spawn(argv: *const u8, n: u32, stdin: *const u8, sn: u32) -> i32;
    pub fn sfy_fetch(url: *const u8, n: u32, body: *const u8, bn: u32) -> i32;
    pub fn sfy_clipboard_get() -> i32;
    pub fn sfy_clipboard_set(text: *const u8, n: u32) -> i32;
    pub fn sfy_licensed(sku: *const u8, n: u32) -> i32;
}
