//! The Schemify plugin SDK for Rust: a thin binding of the C ABI that `libschemify.a` (Zig,
//! `sdk/zig/capi.zig`) exports. Parsing events, reading and writing values and records, and the
//! host imports are all the core's; this crate adds Rust types. It builds for
//! `wasm32-unknown-unknown` and links the library from `../lib` (or `SCHEMIFY_SDK_LIB`).
//! Start at [`guest`].

// `vocab` first: its `named_enum!` is textually scoped and `schema` uses it.
#[macro_use]
mod vocab;
mod event;
pub mod guest;
mod output;
pub mod schema;
pub mod sys;
pub mod text;

pub use event::Event;
pub use output::Out;
pub use schema::{ColType, ColumnDef, Scalar, Table, col};
pub use vocab::{Code, EditMode, Kind, Level};
