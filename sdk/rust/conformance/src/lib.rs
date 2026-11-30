//! The Rust binding's conformance guest (../../CONFORMANCE.md). Build:
//! `cargo build --release --target wasm32-unknown-unknown`.
use schemify_abi::guest::{self, Host};
use schemify_abi::{Code, EditMode, Event, Kind, Level, Out, Table, col, text};

guest::export!(on_event, call);

fn on_event(ev: Event<'_>, host: &Host, out: &mut Out) {
    let line = match ev {
        Event::Load => {
            out.contribute(
                Kind::Commands,
                "command conf.echo \"Echo\"\ncommand conf.out \"Out\"\ncommand conf.read \"Read\"",
            );
            out.contribute(Kind::Functions, "function conf.add 0 2\nfunction conf.greet 1 1");
            "load".into()
        }
        Event::Unload => "unload".into(),
        Event::SelectionChanged => "selection_changed".into(),
        Event::StateChanged => "state_changed".into(),
        Event::Command { name: "conf.out", .. } => return records(out),
        Event::Command { name: "conf.read", .. } => return read(host, out),
        Event::Command { name, args } => {
            let mut t = format!("command {name}");
            for v in text::values(args) {
                match v {
                    Ok(v) => t += &format!(" [{v}]"),
                    Err(_) => t += " !parse",
                }
            }
            t
        }
        Event::DocOpened { doc } => format!("doc_opened {doc}"),
        Event::DocClosed { doc } => format!("doc_closed {doc}"),
        Event::Saved { doc } => format!("saved {doc}"),
        Event::DocChanged { doc, epoch } => format!("doc_changed {doc} {epoch}"),
        Event::NetlistRequest { dialect, bench } => format!("netlist_request {dialect} {bench}"),
        Event::RunJob { job, lang } => format!("run_job {job} {lang}"),
        Event::RunDone { job } => format!("run_done {job}"),
        Event::Timer { id } => format!("timer {id}"),
        Event::IoDone { handle, status, bytes } => {
            format!("io_done {handle} {status} {}", std::str::from_utf8(bytes).unwrap_or(""))
        }
        Event::Rejected { code, record } => {
            format!("rejected {} {}", code as u32, std::str::from_utf8(record).unwrap_or(""))
        }
        Event::Pointer { phase, button, x, y, mods } => {
            format!("pointer {phase} {button} {x} {y} {mods}")
        }
    };
    out.log(&line);
}

fn records(out: &mut Out) {
    out.contribute_scoped(Kind::Annotations, "erc pass", "mark R1 warn \"hi\"");
    out.stage(1, "size it", "set_attr M1 w 2u");
    out.edit(1, EditMode::Commit, "move", "set_attr R1 at 10 20\nset_attr R2 at 0 0");
    out.run("lib:tb", "default", "tt", &[("vdd", "1.8"), ("w", "two words")]);
    out.timer(7, 250);
    out.log_at(Level::Warn, "q\"\\\tx\ny\u{1}");
    out.log("done");
}

fn read(host: &Host, out: &mut Out) {
    let n = host.len(Table::Nets).unwrap_or(0);
    let pins = host.column::<u32>(Table::Nets, col::nets::PIN_COUNT, 0..n).unwrap_or_default();
    let names = host.strings(Table::Nets, col::nets::NAME, 0..n).unwrap_or_default();
    let mut t = format!("nets {n}:");
    for (name, pins) in names.iter().zip(&pins) {
        t += &format!(" {name}={pins}");
    }
    out.log(&t);
    let code = |r: Result<Vec<u32>, Code>| r.err().map_or(0, |c| c as u32);
    let mut none = [0u8; 4];
    // SAFETY: a scalar call and a null-free buffer; table 99 does not exist.
    #[allow(unsafe_code)]
    let gone = unsafe {
        schemify_abi::sys::sfy_read_column(99, 0, 0, 1, none.as_mut_ptr(), 4).unsigned_abs()
    };
    let text = code(host.column::<u32>(Table::Nets, col::nets::NAME, 0..n));
    let past = code(host.column::<u32>(Table::Nets, col::nets::PIN_COUNT, 0..n + 1));
    out.log(&format!("errors {gone} {text} {past}"));
}

fn call(fn_id: u32, args: &str, result: &mut Out) -> Result<(), Code> {
    let mut vals = text::values(args);
    let mut next = || vals.next().unwrap_or(Err(Code::Parse));
    match fn_id {
        0 => {
            let int = |s: String| s.parse::<i64>().map_err(|_| Code::Parse);
            let (a, b) = (int(next()?)?, int(next()?)?);
            if vals.next().is_some() {
                return Err(Code::Parse);
            }
            result.put(&(a + b).to_string());
            Ok(())
        }
        1 => {
            let v = next()?;
            result.put_value(&format!("hi {v}"));
            Ok(())
        }
        _ => Err(Code::Range),
    }
}
