//! Line-record values (format spec §2), read and written by the core.
#![allow(unsafe_code)]

use crate::{Code, sys};

/// An iterator over line-record values, unescaped. A malformed value yields one `Err` and
/// ends it.
#[derive(Debug)]
pub struct Values<'text> {
    rest: &'text str,
}

/// The values of `text` (a command's or a function's args).
#[must_use]
pub fn values(text: &str) -> Values<'_> {
    Values { rest: text }
}

impl Iterator for Values<'_> {
    type Item = Result<String, Code>;

    fn next(&mut self) -> Option<Self::Item> {
        let mut rest = sys::Str::of(self.rest);
        // An unescaped value is never longer than its text.
        let mut dst = vec![0u8; self.rest.len()];
        // SAFETY: the core reads `rest` and writes at most `dst.len()` bytes.
        let n = unsafe { sys::sfy_values_next(&raw mut rest, dst.as_mut_ptr(), dst.len() as u32) };
        self.rest = self
            .rest
            .get(self.rest.len() - (rest.len as usize).min(self.rest.len())..)
            .unwrap_or("");
        if n == -1 {
            return None;
        }
        if n < 0 {
            return Some(Err(Code::Parse));
        }
        dst.truncate(n as usize);
        Some(String::from_utf8(dst).map_err(|_| Code::Parse))
    }
}

/// Appends `value` to `out`: bare when legal, else quoted and escaped.
pub fn push_value(out: &mut String, value: &str) {
    // The longest escape of one byte is `\u{7f}`, 6 bytes; two quotes.
    let mut buf = vec![0u8; value.len() * 6 + 2];
    let mut o = sys::Out {
        buf: buf.as_mut_ptr(),
        len: 0,
        cap: buf.len() as u32,
        overflow: 0,
    };
    // SAFETY: the core appends to `buf` within its capacity.
    unsafe { sys::sfy_put_value(&raw mut o, value.as_ptr(), value.len() as u32) };
    buf.truncate(o.len as usize);
    out.push_str(core::str::from_utf8(&buf).unwrap_or(""));
}
