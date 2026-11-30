//! The module's exports ([`export!`]) and the host imports ([`Host`]), each a call into the
//! core's C ABI.
//!
//! ```ignore
//! use schemify_abi::guest::{self, Host};
//! use schemify_abi::{Event, Out, Table};
//!
//! guest::export!(on_event);
//!
//! fn on_event(ev: Event<'_>, host: &Host, out: &mut Out) {
//!     if let Event::Load = ev {
//!         let nets = host.len(Table::Nets).unwrap_or(0);
//!         out.log(&format!("{nets} nets"));
//!     }
//! }
//! ```
#![allow(unsafe_code)]

use std::mem;
use std::ops::Range;

use crate::{Code, ColType, Event, Level, Out, Scalar, Table, sys, text};

pub use crate::export;

/// Reads through the host imports. Exists only inside an event handler: [`export!`] passes
/// `&Host` to it; pure `schemify_call` functions get none, because every import is denied there.
#[derive(Debug)]
pub struct Host {
    _private: (),
}

const HOST: Host = Host { _private: () };

/// Emits the module's exports for a plugin crate (`crate-type = ["cdylib"]`).
///
/// `export!(on_event)` or `export!(on_event, call)` where
/// `on_event: fn(Event<'_>, &Host, &mut Out)` and
/// `call: fn(fn_id: u32, args: &str, result: &mut Out) -> Result<(), Code>`.
/// `args` is line-record values text (iterate with [`crate::text::values`]); `result` must
/// receive one canonical value. Use once per crate.
#[macro_export]
macro_rules! export {
    ($on_event:path) => {
        $crate::export!($on_event, $crate::guest::no_functions);
    };
    ($on_event:path, $call:path) => {
        #[allow(unsafe_code)]
        #[unsafe(no_mangle)]
        pub extern "C" fn schemify_abi() -> u32 {
            $crate::guest::__abi()
        }
        #[allow(unsafe_code)]
        #[unsafe(no_mangle)]
        pub extern "C" fn schemify_alloc(len: u32) -> usize {
            $crate::guest::__alloc(len)
        }
        #[allow(unsafe_code)]
        #[unsafe(no_mangle)]
        pub extern "C" fn schemify_on_event(ptr: usize, len: u32) -> u64 {
            $crate::guest::__on_event(ptr, len, $on_event)
        }
        #[allow(unsafe_code)]
        #[unsafe(no_mangle)]
        pub extern "C" fn schemify_call(fn_id: u32, ptr: usize, len: u32) -> u64 {
            $crate::guest::__call(fn_id, ptr, len, $call)
        }
    };
}

impl Host {
    /// Returns the row count of `table`.
    ///
    /// # Errors
    ///
    /// `E_DENIED` outside an event handler.
    pub fn len(&self, table: Table) -> Result<u32, Code> {
        // SAFETY: a scalar call.
        Code::check(unsafe { sys::sfy_table_len(table as u32) })
    }

    /// Returns whether `table` has no rows.
    ///
    /// # Errors
    ///
    /// As [`Host::len`].
    pub fn is_empty(&self, table: Table) -> Result<bool, Code> {
        self.len(table).map(|rows| rows == 0)
    }

    /// Returns a value that changes whenever `table` changes.
    ///
    /// # Errors
    ///
    /// `E_DENIED` outside an event handler.
    pub fn epoch(&self, table: Table) -> Result<u32, Code> {
        // SAFETY: a scalar call.
        Code::check(unsafe { sys::sfy_table_epoch(table as u32) })
    }

    /// Copies rows `rows` of a fixed-width column. Allocates one `Vec` of `rows.len()`
    /// elements; the host writes straight into it.
    ///
    /// # Errors
    ///
    /// `E_COLUMN` if the column is not of type `T` (checked here, before any call),
    /// `E_RANGE` if `rows` runs past the table.
    pub fn column<T: Scalar>(
        &self,
        table: Table,
        column: u32,
        rows: Range<u32>,
    ) -> Result<Vec<T>, Code> {
        let column_def = table.columns().get(column as usize).ok_or(Code::Column)?;
        if column_def.ty != T::TY || T::TY == ColType::Str {
            return Err(Code::Column);
        }
        let count = rows.end.checked_sub(rows.start).ok_or(Code::Range)?;
        let mut dst = vec![T::default(); count as usize];
        debug_assert_eq!(len32(&dst), count * u32::from(T::TY.width()));
        // SAFETY: `dst` is an initialized, exclusively borrowed buffer of exactly
        // `len32(&dst)` bytes; the host writes at most that many bytes into it, and any bit
        // pattern is a valid `u8`/`u16`/`u32`/`i32` (wasm32 is little-endian, like the wire).
        let ret = unsafe {
            let dst_len = len32(&dst);
            sys::sfy_read_column(
                table as u32,
                column,
                rows.start,
                count,
                addr_mut(&mut dst),
                dst_len,
            )
        };
        let written = Code::check(ret)?;
        debug_assert_eq!(written, len32(&dst));
        Ok(dst)
    }

    /// Copies rows `rows` of a string column.
    ///
    /// # Errors
    ///
    /// `E_COLUMN` for a non-string column, `E_RANGE` past the table, `E_PARSE` if the host
    /// sent malformed data.
    pub fn strings(
        &self,
        table: Table,
        column: u32,
        rows: Range<u32>,
    ) -> Result<Vec<String>, Code> {
        let column_def = table.columns().get(column as usize).ok_or(Code::Column)?;
        if column_def.ty != ColType::Str {
            return Err(Code::Column);
        }
        let count = rows.end.checked_sub(rows.start).ok_or(Code::Range)?;
        let bytes = fill_retrying(count as usize * 16, |dst| {
            // SAFETY: `dst` is an initialized, exclusively borrowed byte buffer of
            // `dst.len()` bytes; the host writes at most that many bytes into it.
            unsafe {
                let dst_len = len32(dst);
                sys::sfy_read_strings(
                    table as u32,
                    column,
                    rows.start,
                    count,
                    addr_mut(dst),
                    dst_len,
                )
            }
        })?;
        let mut out = Vec::with_capacity(count as usize);
        let (mut at, mut s) = (0, sys::Str::EMPTY);
        // SAFETY: the core walks `bytes`, which outlives every string it answers.
        while unsafe {
            sys::sfy_strings_next(bytes.as_ptr(), len32(&bytes), &raw mut at, &raw mut s)
        } != 0
        {
            // SAFETY: as above.
            let one = unsafe { s.bytes() };
            out.push(String::from_utf8(one.to_vec()).map_err(|_| Code::Parse)?);
        }
        if out.len() != count as usize || at != len32(&bytes) {
            return Err(Code::Parse);
        }
        debug_assert!(
            out.capacity() >= count as usize,
            "sized once, before the loop"
        );
        Ok(out)
    }

    /// Requests evaluation of `expr` in `doc`'s cell scope. Returns a handle at once; the
    /// value arrives as `Event::IoDone { handle, bytes, .. }` (inverted like all I/O).
    ///
    /// # Errors
    ///
    /// `E_GONE` for an unknown document, `E_SPACE` when the host queue is full.
    pub fn eval(&self, doc: u32, expr: &str) -> Result<u32, Code> {
        // SAFETY: the host only reads `expr.len()` bytes at `expr`'s address.
        Code::check(unsafe { sys::sfy_eval(doc, addr(expr.as_bytes()), len32(expr.as_bytes())) })
    }

    /// Logs `text` at `level`. Dropped silently outside an event handler.
    pub fn log(&self, level: Level, text: &str) {
        // SAFETY: the host only reads `text.len()` bytes at `text`'s address.
        unsafe { sys::sfy_host_log(level as u32, addr(text.as_bytes()), len32(text.as_bytes())) }
    }

    /// Requests the bytes of a file: project-relative (capability `read_project`), or
    /// `${NAME}/…` under the directory environment variable `NAME` names (capability
    /// `read:<NAME>`, plugin ABI §5). Completion arrives as `Event::IoDone`.
    ///
    /// # Errors
    ///
    /// `E_DENIED` without the grant or for a path that leaves the project (or the variable's
    /// directory); `E_SPACE` when the host queue is full.
    pub fn fs_read(&self, path: &str) -> Result<u32, Code> {
        // SAFETY: the host only reads the given byte range.
        Code::check(unsafe { sys::sfy_fs_read(addr(path.as_bytes()), len32(path.as_bytes())) })
    }

    /// Requests the files under a directory, paths as [`Host::fs_read`] takes them. The
    /// `Event::IoDone` bytes are one path relative to the directory per line, recursive in
    /// path order (each directory's entries by name), hidden entries and `target` left out,
    /// at most 65 536 (`-E_GONE` for a missing directory or an unset variable).
    ///
    /// # Errors
    ///
    /// As [`Host::fs_read`].
    pub fn fs_list(&self, dir: &str) -> Result<u32, Code> {
        // SAFETY: the host only reads the given byte range.
        Code::check(unsafe { sys::sfy_fs_list(addr(dir.as_bytes()), len32(dir.as_bytes())) })
    }

    /// Requests writing `data` to a project-relative file (capability `write_project`).
    ///
    /// # Errors
    ///
    /// As [`Host::fs_read`].
    pub fn fs_write(&self, path: &str, data: &[u8]) -> Result<u32, Code> {
        let path = path.as_bytes();
        // SAFETY: the host only reads the given byte ranges.
        Code::check(unsafe { sys::sfy_fs_write(addr(path), len32(path), addr(data), len32(data)) })
    }

    /// Requests removing a project-relative file or directory tree (capability
    /// `write_project`, plugin ABI §5). Completion arrives as `Event::IoDone` (status 0, or
    /// `-E_GONE` when nothing was there).
    ///
    /// # Errors
    ///
    /// `E_DENIED` without the grant, for a path outside `.schemify/` (or `.schemify` itself),
    /// or one naming `schemify.project`/`schemify.lock`; `E_SPACE` when the host queue is full.
    pub fn fs_remove(&self, path: &str) -> Result<u32, Code> {
        let path = path.as_bytes();
        // SAFETY: the host only reads the given byte range.
        Code::check(unsafe { sys::sfy_fs_remove(addr(path), len32(path)) })
    }

    /// Requests running `argv` (capability `spawn:<argv[0]>`, native only); stdout arrives
    /// in `Event::IoDone` with the exit status.
    ///
    /// # Errors
    ///
    /// `E_DENIED` unless `argv[0]` is exactly a granted binary; `E_PARSE` for empty `argv`.
    pub fn spawn(&self, argv: &[&str], stdin: &[u8]) -> Result<u32, Code> {
        let mut line = String::new();
        for (index, arg) in argv.iter().enumerate() {
            if index > 0 {
                line.push(' ');
            }
            text::push_value(&mut line, arg);
        }
        debug_assert!(
            !line.contains(['\n', '\r', '\0']),
            "argv travels as one line of values"
        );
        let line = line.as_bytes();
        // SAFETY: the host only reads the given byte ranges.
        Code::check(unsafe { sys::sfy_spawn(addr(line), len32(line), addr(stdin), len32(stdin)) })
    }

    /// Requests an HTTP fetch of `url` with `body` (capability `network`).
    ///
    /// # Errors
    ///
    /// `E_DENIED` without the grant.
    pub fn fetch(&self, url: &str, body: &[u8]) -> Result<u32, Code> {
        let url = url.as_bytes();
        // SAFETY: the host only reads the given byte ranges.
        Code::check(unsafe { sys::sfy_fetch(addr(url), len32(url), addr(body), len32(body)) })
    }

    /// Requests the clipboard text (capability `clipboard`).
    ///
    /// # Errors
    ///
    /// `E_DENIED` without the grant.
    pub fn clipboard_get(&self) -> Result<u32, Code> {
        // SAFETY: a scalar call.
        Code::check(unsafe { sys::sfy_clipboard_get() })
    }

    /// Requests setting the clipboard text (capability `clipboard`).
    ///
    /// # Errors
    ///
    /// `E_DENIED` without the grant.
    pub fn clipboard_set(&self, text: &str) -> Result<u32, Code> {
        let text = text.as_bytes();
        // SAFETY: the host only reads the given byte range.
        Code::check(unsafe { sys::sfy_clipboard_set(addr(text), len32(text)) })
    }

    /// Whether the user holds a valid entitlement to `sku`, the SKU this plugin's package is
    /// sold under (the core verified it at load: store spec §8). Any other SKU, a refunded or
    /// expired entitlement, and a call outside an event are `false`. Needs no grant and no
    /// network; the plugin never sees the entitlement file.
    #[must_use]
    pub fn licensed(&self, sku: &str) -> bool {
        let sku = sku.as_bytes();
        // SAFETY: the host only reads the given byte range.
        unsafe { sys::sfy_licensed(addr(sku), len32(sku)) == 1 }
    }
}

#[doc(hidden)]
#[must_use]
pub fn __abi() -> u32 {
    output_max(1 << 20);
    // SAFETY: a scalar call.
    unsafe { sys::sfy_abi() }
}

#[doc(hidden)]
#[must_use]
pub fn __alloc(len: u32) -> usize {
    // SAFETY: a scalar call; the core owns the buffer it answers. A larger input gets a
    // buffer of its own, leaked on purpose: the next one that large reuses it, so at most
    // doublings of the largest input are ever lost.
    unsafe {
        let ptr = sys::sfy_alloc(len);
        if ptr != 0 {
            return ptr;
        }
        let Some(cap) = len.max(1 << 16).checked_next_power_of_two() else {
            return 0;
        };
        let mut buf = Vec::new();
        if buf.try_reserve_exact(cap as usize).is_err() {
            return 0;
        }
        buf.resize(cap as usize, 0u8);
        sys::sfy_input(buf.leak().as_mut_ptr(), cap);
        sys::sfy_alloc(len)
    }
}

/// Gives the plugin `bytes` of output per event instead of 1 MiB; call it once, from the
/// handler of `Event::Load`. It holds from the next event.
pub fn output_max(bytes: u32) {
    let buf = vec![0u8; bytes as usize].leak();
    // SAFETY: the leaked buffer lives as long as the module.
    unsafe { sys::sfy_output(buf.as_mut_ptr(), bytes) }
}

#[doc(hidden)]
pub fn __on_event(ptr: usize, len: u32, handler: fn(Event<'_>, &Host, &mut Out)) -> u64 {
    let mut ev = mem::MaybeUninit::<sys::Event>::uninit();
    let mut out = Out::empty();
    // SAFETY: the core fills `ev` when it answers 1, and its strings borrow the input buffer,
    // which lives until this export returns; it always fills `out`.
    unsafe {
        if sys::sfy_event_begin(ptr, len, ev.as_mut_ptr(), out.raw()) != 0 {
            handler(Event::of(ev.assume_init_ref()), &HOST, &mut out);
        }
        sys::sfy_event_end(out.raw())
    }
}

#[doc(hidden)]
pub fn __call(
    fn_id: u32,
    ptr: usize,
    len: u32,
    call: fn(u32, &str, &mut Out) -> Result<(), Code>,
) -> u64 {
    let mut args = sys::Str::EMPTY;
    let mut out = Out::empty();
    // SAFETY: the core fills `args` (borrowing the input buffer) when it answers 1 and always
    // fills `out`.
    unsafe {
        let code = if sys::sfy_call_begin(ptr, len, &raw mut args, out.raw()) == 0 {
            Code::Range as u32
        } else {
            match std::str::from_utf8(args.bytes()) {
                Ok(text) => call(fn_id, text, &mut out).map_or_else(|c| c as u32, |()| 0),
                Err(_) => Code::Parse as u32,
            }
        };
        sys::sfy_call_end(out.raw(), code)
    }
}

/// `schemify_call` handler for plugins that export no functions.
///
/// # Errors
///
/// Always `E_RANGE` (no such function id).
pub fn no_functions(_fn_id: u32, _args: &str, _result: &mut Out) -> Result<(), Code> {
    Err(Code::Range)
}

// ---- private ----

/// Calls a variable-size read; on `-E_SPACE` the host put the needed size in the first
/// four bytes, so grow once and retry.
fn fill_retrying(guess: usize, mut read: impl FnMut(&mut [u8]) -> i32) -> Result<Vec<u8>, Code> {
    let mut buf = vec![0u8; guess.max(4)];
    for _ in 0..2 {
        match Code::check(read(&mut buf)) {
            Ok(written) => {
                buf.truncate(written as usize);
                return Ok(buf);
            }
            Err(Code::Space) => {
                let Some(&need) = buf.first_chunk::<4>() else {
                    unreachable!("the buffer starts at 4 bytes and only grows");
                };
                let need = u32::from_le_bytes(need) as usize;
                if need <= buf.len() {
                    return Err(Code::Space);
                }
                buf = vec![0u8; need];
                debug_assert!(buf.len() > 4);
            }
            Err(code) => return Err(code),
        }
    }
    Err(Code::Space)
}

/// Address of a slice the host only reads.
fn addr(slice: &[u8]) -> *const u8 {
    slice.as_ptr()
}

/// Address of a buffer the host writes into; derived from a unique borrow so the write is
/// permitted.
fn addr_mut<T>(slice: &mut [T]) -> *mut u8 {
    slice.as_mut_ptr().cast()
}

/// Byte length of a slice as the ABI's `u32` length (guest memory is below 4 GiB).
fn len32<T>(slice: &[T]) -> u32 {
    u32::try_from(mem::size_of_val(slice)).expect("wasm32 slices fit u32")
}
