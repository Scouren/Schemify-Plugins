//! Events (ABI §6): the C ABI's `sch_event`, as a Rust enum.
#![allow(unsafe_code)]

use crate::{Code, sys};

/// One event. Borrowed from the buffer it was parsed from; identifier fields (`name`,
/// `dialect`, `bench`, `lang`) are bare values and never need unescaping.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Event<'buf> {
    /// The plugin was just loaded: declare contributions.
    Load,
    /// The plugin is about to be unloaded; contributions it makes now are dropped.
    Unload,
    /// A command the plugin contributed was invoked. `args` is raw line-record values text;
    /// iterate it with [`crate::text::values`].
    Command {
        /// Command name (`count_nets.run`).
        name: &'buf str,
        /// Arguments as line-record values, possibly empty.
        args: &'buf str,
    },
    /// A document was opened.
    DocOpened {
        /// Document handle (the `Docs.handle` column).
        doc: u32,
    },
    /// A document was closed; its handle is now stale.
    DocClosed {
        /// Document handle.
        doc: u32,
    },
    /// A document changed.
    DocChanged {
        /// Document handle.
        doc: u32,
        /// New epoch of the document's tables.
        epoch: u32,
    },
    /// The selection changed (read the `Selection` table).
    SelectionChanged,
    /// A netlist in a plugin-claimed dialect was requested.
    NetlistRequest {
        /// Dialect tag.
        dialect: &'buf str,
        /// Bench as `lib:cell`.
        bench: &'buf str,
    },
    /// A job in a plugin-claimed runner language should run.
    RunJob {
        /// Job id.
        job: u32,
        /// Runner language tag.
        lang: &'buf str,
    },
    /// A job finished; its rows are in the `Results` table.
    RunDone {
        /// Job id.
        job: u32,
    },
    /// An inverted I/O or `eval` request completed (§5).
    IoDone {
        /// Handle the import returned.
        handle: u32,
        /// `>= 0` success (exit status for `spawn`), `< 0` a negated [`Code`].
        status: i32,
        /// Result bytes: file contents, response body, stdout, clipboard text, eval value.
        bytes: &'buf [u8],
    },
    /// A timer the plugin requested fired.
    Timer {
        /// Timer id the plugin chose.
        id: u32,
    },
    /// A document was saved.
    Saved {
        /// Document handle.
        doc: u32,
    },
    /// One of the session-state tables (`Tabs`, `Tool`, `Status`, `Options`, `Camera`,
    /// `Dialog`, `DialogRows`) changed. Sent only to a plugin that has written a `state`
    /// record (§7), so a plugin built before this event never sees it.
    StateChanged,
    /// A canvas pointer event while this plugin's tool is active (`tool.plugin`, §7).
    Pointer {
        /// `down`, `move` or `up`.
        phase: &'buf str,
        /// `left`, `middle`, `right`, or `none` (a move).
        button: &'buf str,
        /// Snapped pointer x in world milli-units.
        x: i32,
        /// Snapped pointer y in world milli-units (y down).
        y: i32,
        /// Modifier bits: 1 Ctrl, 2 Shift, 4 Alt, 8 Super.
        mods: u32,
    },
    /// An output record of this plugin was rejected (§8).
    Rejected {
        /// Why.
        code: Code,
        /// The rejected record, truncated by the host; not necessarily UTF-8.
        record: &'buf [u8],
    },
}

impl<'buf> Event<'buf> {
    /// The C event as the enum.
    ///
    /// # Safety
    /// `e` was filled by the core in this call; its strings borrow the input buffer, which
    /// lives until the handler returns.
    pub(crate) unsafe fn of(e: &sys::Event) -> Event<'buf> {
        // SAFETY: the caller's contract; the core's identifier fields are bare values, and the
        // host sends UTF-8 (a stray byte shows as an empty string, never undefined behaviour).
        let text = |s: sys::Str| core::str::from_utf8(unsafe { s.bytes() }).unwrap_or("");
        // SAFETY: the caller's contract.
        let bytes: &'buf [u8] = unsafe { e.bytes.bytes() };
        match e.kind {
            0 => Event::Load,
            1 => Event::Unload,
            2 => Event::Command {
                name: text(e.name),
                args: text(e.args),
            },
            3 => Event::DocOpened { doc: e.doc },
            4 => Event::DocClosed { doc: e.doc },
            5 => Event::DocChanged {
                doc: e.doc,
                epoch: e.epoch,
            },
            6 => Event::SelectionChanged,
            7 => Event::NetlistRequest {
                dialect: text(e.dialect),
                bench: text(e.bench),
            },
            8 => Event::RunJob {
                job: e.job,
                lang: text(e.lang),
            },
            9 => Event::RunDone { job: e.job },
            10 => Event::IoDone {
                handle: e.handle,
                status: e.status,
                bytes,
            },
            11 => Event::Timer { id: e.id },
            12 => Event::Saved { doc: e.doc },
            13 => Event::Rejected {
                code: Code::from_raw(e.code).unwrap_or(Code::Range),
                record: bytes,
            },
            14 => Event::StateChanged,
            _ => Event::Pointer {
                phase: text(e.phase),
                button: text(e.button),
                x: e.x,
                y: e.y,
                mods: e.mods,
            },
        }
    }
}
