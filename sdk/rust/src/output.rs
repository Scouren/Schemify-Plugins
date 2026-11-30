//! Output records (ABI §7), written by the core into its output buffer.
#![allow(unsafe_code)]

use crate::{EditMode, Kind, Level, sys};

/// The records an event handler writes, or the value a function returns. Once full (1 MiB)
/// appends are dropped and the host gets one error log instead.
#[derive(Debug)]
pub struct Out {
    raw: sys::Out,
    /// The buffer of an `Out` made by `new`; an event's is the core's.
    _own: Vec<u8>,
}

/// Calls core function `f` with string arguments as pointer and length pairs.
macro_rules! put {
    ($f:ident, $o:expr $(, $n:expr)* ; $($s:expr),*) => {
        // SAFETY: the core reads the borrowed strings during the call and appends to `raw`'s
        // buffer within its capacity.
        unsafe { sys::$f(&raw mut $o.raw $(, $n)* $(, $s.as_ptr(), $s.len() as u32)*) }
    };
}

impl Out {
    pub(crate) fn empty() -> Out {
        Out {
            raw: sys::Out {
                buf: core::ptr::null_mut(),
                len: 0,
                cap: 0,
                overflow: 0,
            },
            _own: Vec::new(),
        }
    }

    /// An empty 1 MiB builder of its own: for a unit test, or text composed apart.
    #[must_use]
    pub fn new() -> Out {
        let mut own = vec![0u8; 1 << 20];
        let raw = sys::Out {
            buf: own.as_mut_ptr(),
            len: 0,
            cap: 1 << 20,
            overflow: 0,
        };
        Out { raw, _own: own }
    }

    /// The text so far, owned.
    #[must_use]
    pub fn into_string(self) -> String {
        self.as_str().to_owned()
    }

    pub(crate) fn raw(&mut self) -> &mut sys::Out {
        &mut self.raw
    }

    /// The text so far.
    #[must_use]
    pub fn as_str(&self) -> &str {
        if self.raw.len == 0 {
            return "";
        }
        // SAFETY: the core wrote `len` bytes at `buf`.
        let b = unsafe { core::slice::from_raw_parts(self.raw.buf, self.raw.len as usize) };
        core::str::from_utf8(b).unwrap_or("")
    }

    /// Raw text.
    pub fn put(&mut self, text: &str) {
        put!(sfy_put, self; text);
    }

    /// One line-record value: bare when legal, else quoted and escaped.
    pub fn put_value(&mut self, value: &str) {
        put!(sfy_put_value, self; value);
    }

    /// Replaces this plugin's set of `kind` with `body` (line-record text).
    pub fn contribute(&mut self, kind: Kind, body: &str) {
        put!(sfy_contribute, self; kind.as_str(), body);
    }

    /// Replaces this plugin's set of a scoped kind for `scope`.
    pub fn contribute_scoped(&mut self, kind: Kind, scope: &str, body: &str) {
        put!(sfy_contribute_scoped, self; kind.as_str(), scope, body);
    }

    /// Shortcut for `contribute(Kind::Ui, body)`.
    pub fn contribute_ui(&mut self, body: &str) {
        self.contribute(Kind::Ui, body);
    }

    /// Shortcut for `contribute(Kind::Commands, body)`.
    pub fn contribute_commands(&mut self, body: &str) {
        self.contribute(Kind::Commands, body);
    }

    /// Requests an edit transaction on `doc`; `ops` are op lines.
    pub fn edit(&mut self, doc: u32, mode: EditMode, label: &str, ops: &str) {
        let stage = u32::from(mode == EditMode::Stage);
        put!(sfy_edit, self, doc, stage; label, ops);
    }

    /// Shortcut for `edit(doc, EditMode::Stage, label, ops)`: the user reviews it first.
    pub fn stage(&mut self, doc: u32, label: &str, ops: &str) {
        self.edit(doc, EditMode::Stage, label, ops);
    }

    /// Requests a simulation job; `vary` overrides variables in order.
    pub fn run(&mut self, bench: &str, config: &str, corner: &str, vary: &[(&str, &str)]) {
        put!(sfy_run, self; bench, config, corner);
        for (var, value) in vary {
            put!(sfy_vary, self; var, value);
        }
    }

    /// Requests `Event::Timer { id }` after `ms` milliseconds.
    pub fn timer(&mut self, id: u32, ms: u32) {
        put!(sfy_timer, self, id, ms;);
    }

    /// Logs `text` at [`Level::Info`].
    pub fn log(&mut self, text: &str) {
        self.log_at(Level::Info, text);
    }

    /// Logs `text` at `level`; any string is safe (quoted and escaped as needed).
    pub fn log_at(&mut self, level: Level, text: &str) {
        put!(sfy_log, self, level as u32; text);
    }

    /// Replaces this plugin's state projection (UI records over the session-state tables);
    /// the first call subscribes it to `Event::StateChanged`.
    pub fn state(&mut self, body: &str) {
        put!(sfy_state, self; body);
    }

    /// Requests a command as the user's own input would run it (grant `commands`).
    pub fn command(&mut self, name: &str, arg: &str) {
        put!(sfy_command, self; name, arg);
    }

    /// Shows the visual diff of `doc` against `old`, a whole older file text (empty clears it).
    pub fn compare(&mut self, doc: u32, label: &str, old: &str) {
        put!(sfy_compare, self, doc; label, old);
    }

    /// Opens a read-only text tab, or replaces this plugin's own of that title.
    pub fn text_tab(&mut self, title: &str, body: &str) {
        put!(sfy_text, self; title, body);
    }
}

impl Default for Out {
    fn default() -> Out {
        Out::new()
    }
}
