// Package schemify is the Schemify plugin ABI v1 for Go (docs/spec/plugin-abi.md), built
// with TinyGo's wasm-unknown target (standard Go's wasm targets import WASI or gojs, which
// the host refuses):
//
//	tinygo build -target=wasm-unknown -no-debug -o plugin.wasm .
//
// The package provides the module's exports (schemify_abi, schemify_alloc,
// schemify_on_event, schemify_call); the plugin registers its handlers from an init
// function and keeps an empty main, which is never called:
//
//	func init() { schemify.Handle(onEvent) }
//	func main() {}
//
// wasm-unknown's garbage collector never frees, so nothing here allocates per event: the
// buffers are static, strings borrow them, and the plugin should do the same (fixed arrays,
// Out builders over them). An event over 1 MiB is refused (the host reports E_SPACE), and
// output past 1 MiB is replaced by one error log.
//
// Everything here is a call into the Zig SDK's C ABI: link ../lib/libschemify.a.
package schemify

// #cgo LDFLAGS: -L../lib -lschemify
import "C"

import "unsafe"

// ---- ABI numbers, from src/abi (zig build test-abi) ----
// BEGIN GENERATED
// AbiVersion is what schemify_abi returns.
const AbiVersion = 1

// Code is an error code (ABI §8); imports return them negated.
type Code uint32

const (
	EDenied  Code = 1
	EGone    Code = 2
	ESpace   Code = 3
	ETable   Code = 4
	EColumn  Code = 5
	ERange   Code = 6
	EParse   Code = 7
	EFuel    Code = 8
	EVersion Code = 9
	ETrap    Code = 10
	EModule  Code = 11
)

var codeNames = [...]string{"", "E_DENIED", "E_GONE", "E_SPACE", "E_TABLE", "E_COLUMN", "E_RANGE", "E_PARSE", "E_FUEL", "E_VERSION", "E_TRAP", "E_MODULE"}

// Table is a snapshot table id (ABI §4).
type Table uint32

const (
	Docs         Table = 0
	Instances    Table = 1
	Wires        Table = 2
	Labels       Table = 3
	Nets         Table = 4
	InstParams   Table = 5
	Paths        Table = 6
	NameMap      Table = 7
	Violations   Table = 8
	DocVars      Table = 9
	BenchSpecs   Table = 10
	BenchOutputs Table = 11
	Results      Table = 12
	Selection    Table = 13
	UiNodes      Table = 14
	Tabs         Table = 15
	Tool         Table = 16
	Status       Table = 17
	Options      Table = 18
	Camera       Table = 19
	Dialog       Table = 20
	DialogRows   Table = 21
)

// Column ids, <Table><Column>.
const (
	DocsHandle         uint32 = 0 // u32
	DocsKind           uint32 = 1 // u8
	DocsDirty          uint32 = 2 // u8
	DocsPath           uint32 = 3 // str
	DocsCell           uint32 = 4 // str
	InstancesDoc       uint32 = 0 // u32
	InstancesId        uint32 = 1 // u32
	InstancesX         uint32 = 2 // i32
	InstancesY         uint32 = 3 // i32
	InstancesOrient    uint32 = 4 // u8
	InstancesCell      uint32 = 5 // str
	InstancesName      uint32 = 6 // str
	WiresDoc           uint32 = 0 // u32
	WiresId            uint32 = 1 // u32
	WiresX1            uint32 = 2 // i32
	WiresY1            uint32 = 3 // i32
	WiresX2            uint32 = 4 // i32
	WiresY2            uint32 = 5 // i32
	WiresNet           uint32 = 6 // u32
	LabelsDoc          uint32 = 0 // u32
	LabelsId           uint32 = 1 // u32
	LabelsX            uint32 = 2 // i32
	LabelsY            uint32 = 3 // i32
	LabelsNet          uint32 = 4 // u32
	LabelsText         uint32 = 5 // str
	NetsName           uint32 = 0 // str
	NetsWidth          uint32 = 1 // u16
	NetsGlobal         uint32 = 2 // u8
	NetsPinCount       uint32 = 3 // u32
	InstParamsInstRow  uint32 = 0 // u32
	InstParamsName     uint32 = 1 // str
	InstParamsValue    uint32 = 2 // str
	InstParamsSource   uint32 = 3 // u8
	PathsPath          uint32 = 0 // str
	PathsCell          uint32 = 1 // str
	PathsImpl          uint32 = 2 // str
	PathsParent        uint32 = 3 // u32
	NameMapPath        uint32 = 0 // str
	NameMapEmitted     uint32 = 1 // str
	ViolationsCode     uint32 = 0 // str
	ViolationsSeverity uint32 = 1 // u8
	ViolationsObject   uint32 = 2 // u32
	ViolationsParam    uint32 = 3 // str
	DocVarsName        uint32 = 0 // str
	DocVarsExpr        uint32 = 1 // str
	DocVarsValue       uint32 = 2 // str
	BenchSpecsName     uint32 = 0 // str
	BenchSpecsExpr     uint32 = 1 // str
	BenchSpecsMin      uint32 = 2 // str
	BenchSpecsMax      uint32 = 3 // str
	BenchOutputsName   uint32 = 0 // str
	BenchOutputsExpr   uint32 = 1 // str
	BenchOutputsMin    uint32 = 2 // str
	BenchOutputsMax    uint32 = 3 // str
	ResultsJob         uint32 = 0 // u32
	ResultsOutput      uint32 = 1 // str
	ResultsValue       uint32 = 2 // str
	ResultsPass        uint32 = 3 // u8
	SelectionDoc       uint32 = 0 // u32
	SelectionId        uint32 = 1 // u32
	UiNodesId          uint32 = 0 // str
	UiNodesKind        uint32 = 1 // u8
	UiNodesParent      uint32 = 2 // str
	UiNodesOwner       uint32 = 3 // u16
	TabsDoc            uint32 = 0 // u32
	TabsTitle          uint32 = 1 // str
	TabsActive         uint32 = 2 // u8
	TabsDirty          uint32 = 3 // u8
	TabsSymbol         uint32 = 4 // u8
	TabsText           uint32 = 5 // u8
	ToolName           uint32 = 0 // str
	ToolOwner          uint32 = 1 // u32
	StatusX            uint32 = 0 // i32
	StatusY            uint32 = 1 // i32
	StatusSelected     uint32 = 2 // u32
	StatusPath         uint32 = 3 // str
	StatusMessage      uint32 = 4 // str
	OptionsName        uint32 = 0 // str
	OptionsValue       uint32 = 1 // str
	CameraX            uint32 = 0 // i32
	CameraY            uint32 = 1 // i32
	CameraScale        uint32 = 2 // u32
	DialogKind         uint32 = 0 // str
	DialogPurpose      uint32 = 1 // str
	DialogTitle        uint32 = 2 // str
	DialogText         uint32 = 3 // str
	DialogNote         uint32 = 4 // str
	DialogRowsLabel    uint32 = 0 // str
	DialogRowsValue    uint32 = 1 // str
	DialogRowsEditable uint32 = 2 // u8
)

// Level is a log level.
type Level uint32

const (
	LevelError Level = 0
	LevelWarn  Level = 1
	LevelInfo  Level = 2
	LevelDebug Level = 3
)

// Kind is a contribution kind (ABI §1).
type Kind string

const (
	KindUi              Kind = "ui"
	KindCommands        Kind = "commands"
	KindKeymap          Kind = "keymap"
	KindAnnotations     Kind = "annotations"
	KindFunctions       Kind = "functions"
	KindDialects        Kind = "dialects"
	KindRunners         Kind = "runners"
	KindChecks          Kind = "checks"
	KindConstraintTypes Kind = "constraint_types"
	KindOptions         Kind = "options"
)

// END GENERATED

// Error returns the code's ABI name (E_PARSE, ...), so a Code is the error every import
// and parser here returns.
func (c Code) Error() string {
	if c == 0 || int(c) >= len(codeNames) {
		return "E_?"
	}
	return codeNames[c]
}

// ---- The C ABI (libschemify.a, sdk/zig/capi.zig): every call below is one of these ----

//export sfy_table_len
func tableLen(table uint32) int32

//export sfy_table_epoch
func tableEpoch(table uint32) int32

//export sfy_read_column
func readColumn(table, column, start, count uint32, dst unsafe.Pointer, dstLen uint32) int32

//export sfy_read_strings
func readStrings(table, column, start, count uint32, dst unsafe.Pointer, dstLen uint32) int32

//export sfy_eval
func eval(doc uint32, expr unsafe.Pointer, n uint32) int32

//export sfy_host_log
func hostLog(level uint32, text unsafe.Pointer, n uint32)

//export sfy_fs_read
func fsRead(path unsafe.Pointer, n uint32) int32

//export sfy_fs_list
func fsList(path unsafe.Pointer, n uint32) int32

//export sfy_fs_write
func fsWrite(path unsafe.Pointer, n uint32, data unsafe.Pointer, dataLen uint32) int32

//export sfy_fs_remove
func fsRemove(path unsafe.Pointer, n uint32) int32

//export sfy_spawn
func spawn(argv unsafe.Pointer, n uint32, stdin unsafe.Pointer, stdinLen uint32) int32

//export sfy_fetch
func fetch(url unsafe.Pointer, n uint32, body unsafe.Pointer, bodyLen uint32) int32

//export sfy_clipboard_get
func clipboardGet() int32

//export sfy_clipboard_set
func clipboardSet(text unsafe.Pointer, n uint32) int32

//export sfy_licensed
func licensed(sku unsafe.Pointer, n uint32) int32

//export sfy_abi
func cAbi() uint32

//export sfy_alloc
func cAlloc(n uint32) uint32

//export sfy_input
func cInput(buf unsafe.Pointer, n uint32)

//export sfy_output
func cOutput(buf unsafe.Pointer, n uint32)

//export sfy_event_begin
func cEventBegin(ptr, n uint32, ev, out unsafe.Pointer) uint32

//export sfy_event_end
func cEventEnd(out unsafe.Pointer) uint64

//export sfy_call_begin
func cCallBegin(ptr, n uint32, args, out unsafe.Pointer) uint32

//export sfy_call_end
func cCallEnd(out unsafe.Pointer, code uint32) uint64

//export sfy_values_next
func cValuesNext(rest unsafe.Pointer, dst unsafe.Pointer, n uint32) int32

//export sfy_strings_next
func cStringsNext(buf unsafe.Pointer, n uint32, at, s unsafe.Pointer) uint32

//export sfy_put
func cPut(o, s unsafe.Pointer, n uint32)

//export sfy_put_u32
func cPutU32(o unsafe.Pointer, v uint32)

//export sfy_put_i32
func cPutI32(o unsafe.Pointer, v int32)

//export sfy_put_value
func cPutValue(o, v unsafe.Pointer, n uint32)

//export sfy_contribute
func cContribute(o, kind unsafe.Pointer, kn uint32, body unsafe.Pointer, bn uint32)

//export sfy_contribute_scoped
func cContributeScoped(o, kind unsafe.Pointer, kn uint32, scope unsafe.Pointer, sn uint32, body unsafe.Pointer, bn uint32)

//export sfy_edit
func cEdit(o unsafe.Pointer, doc, stage uint32, label unsafe.Pointer, ln uint32, ops unsafe.Pointer, on uint32)

//export sfy_run
func cRun(o, bench unsafe.Pointer, bn uint32, config unsafe.Pointer, cn uint32, corner unsafe.Pointer, rn uint32)

//export sfy_vary
func cVary(o, variable unsafe.Pointer, vn uint32, value unsafe.Pointer, xn uint32)

//export sfy_timer
func cTimer(o unsafe.Pointer, id, ms uint32)

//export sfy_log
func cLog(o unsafe.Pointer, level uint32, text unsafe.Pointer, n uint32)

//export sfy_state
func cState(o, body unsafe.Pointer, n uint32)

//export sfy_command
func cCommand(o, name unsafe.Pointer, nn uint32, arg unsafe.Pointer, an uint32)

//export sfy_compare
func cCompare(o unsafe.Pointer, doc uint32, label unsafe.Pointer, ln uint32, old unsafe.Pointer, on uint32)

//export sfy_text
func cText(o, title unsafe.Pointer, tn uint32, body unsafe.Pointer, bn uint32)

func result(r int32) (int, error) {
	if r < 0 {
		return 0, Code(-r)
	}
	return int(r), nil
}

func handle(r int32) (uint32, error) {
	n, err := result(r)
	return uint32(n), err
}

func sp(s string) (unsafe.Pointer, uint32) {
	return unsafe.Pointer(unsafe.StringData(s)), uint32(len(s))
}

func bp(b []byte) (unsafe.Pointer, uint32) {
	return unsafe.Pointer(unsafe.SliceData(b)), uint32(len(b))
}

// str borrows b as a string without copying; b must not change while the string is used.
func str(b []byte) string { return unsafe.String(unsafe.SliceData(b), len(b)) }

// TableLen is the row count of a snapshot table (at most 2^24).
func TableLen(t Table) (int, error) { return result(tableLen(uint32(t))) }

// TableEpoch changes whenever the table changes (31-bit, wraps): a cheap staleness check.
func TableEpoch(t Table) (int, error) { return result(tableEpoch(uint32(t))) }

// Fixed is an element type of a fixed-width column (the column comments in the generated
// list name each column's type; using another width reads garbage, not an error).
type Fixed interface {
	~uint8 | ~uint16 | ~uint32 | ~int32
}

// ReadColumn copies rows start..start+len(dst) of a fixed-width column into dst and returns
// the rows read. ECOLUMN for a string column, ERANGE past the table's end.
func ReadColumn[T Fixed](t Table, column, start uint32, dst []T) (int, error) {
	size := uint32(unsafe.Sizeof(*new(T)))
	n, err := result(readColumn(uint32(t), column, start, uint32(len(dst)), unsafe.Pointer(unsafe.SliceData(dst)), uint32(len(dst))*size))
	return n / int(size), err
}

// ReadStrings copies `count` rows of a string column into dst and returns a walker over
// them, which borrows dst. On ESpace the size needed is the u32 LE in dst's first 4 bytes.
func ReadStrings(t Table, column, start, count uint32, dst []byte) (Strings, error) {
	p, n := bp(dst)
	got, err := result(readStrings(uint32(t), column, start, count, p, n))
	return Strings{buf: dst[:got]}, err
}

// Strings walks a ReadStrings buffer: each string is a u32 LE length and its UTF-8 bytes.
type Strings struct {
	buf []byte
	at  uint32
}

// NewStrings walks buf, the bytes a read_strings call wrote.
func NewStrings(buf []byte) Strings { return Strings{buf: buf} }

// Next returns the next string, borrowing the buffer; false when none is left or the
// rest is truncated.
func (s *Strings) Next() (string, bool) {
	p, n := bp(s.buf)
	if cStringsNext(p, n, unsafe.Pointer(&s.at), unsafe.Pointer(&scratch)) == 0 {
		return "", false
	}
	return scratch.text(), true
}

// cstr is the C ABI's sch_str.
type cstr struct {
	ptr *byte
	len uint32
}

func (c cstr) text() string { return unsafe.String(c.ptr, c.len) }

var scratch cstr // static: a pointer to it never moves it to the heap

// Eval evaluates expr in document doc; the value arrives later as an EventIoDone with the
// returned handle.
func Eval(doc uint32, expr string) (uint32, error) {
	p, n := sp(expr)
	return handle(eval(doc, p, n))
}

// Log writes to the host's log at once; it does nothing outside an event. Out.Log instead
// queues a log record with the event's other outputs.
func Log(level Level, text string) {
	p, n := sp(text)
	hostLog(uint32(level), p, n)
}

// The capability imports need a grant in schemify.project (EDenied otherwise). Each returns
// a handle; the result arrives as an EventIoDone with Event.Bytes holding the data.

// FsRead reads a file under the project root.
func FsRead(path string) (uint32, error) { p, n := sp(path); return handle(fsRead(p, n)) }

// FsList lists a directory under the project root.
func FsList(path string) (uint32, error) { p, n := sp(path); return handle(fsList(p, n)) }

// FsWrite replaces a file under the project root with data.
func FsWrite(path string, data []byte) (uint32, error) {
	p, n := sp(path)
	d, dn := bp(data)
	return handle(fsWrite(p, n, d, dn))
}

// FsRemove removes a file under the project root.
func FsRemove(path string) (uint32, error) { p, n := sp(path); return handle(fsRemove(p, n)) }

// Spawn runs a program (argv as line-record values, argv[0] found on PATH) with stdin;
// Event.Status is its exit status and Event.Bytes its stdout then stderr.
func Spawn(argv string, stdin []byte) (uint32, error) {
	p, n := sp(argv)
	d, dn := bp(stdin)
	return handle(spawn(p, n, d, dn))
}

// Fetch requests url, POSTing body when it is non-empty.
func Fetch(url string, body []byte) (uint32, error) {
	p, n := sp(url)
	d, dn := bp(body)
	return handle(fetch(p, n, d, dn))
}

// ClipboardGet reads the clipboard text.
func ClipboardGet() (uint32, error) { return handle(clipboardGet()) }

// ClipboardSet replaces the clipboard text.
func ClipboardSet(text string) (uint32, error) { p, n := sp(text); return handle(clipboardSet(p, n)) }

// Licensed says whether this machine holds an entitlement to sku, the plugin's own paid SKU.
func Licensed(sku string) bool { p, n := sp(sku); return licensed(p, n) == 1 }

// ---- Events (ABI §6) ----

// EventKind says which Event fields are set.
type EventKind uint8

const (
	EventLoad EventKind = iota
	EventUnload
	EventCommand
	EventDocOpened
	EventDocClosed
	EventDocChanged
	EventSelectionChanged
	EventNetlistRequest
	EventRunJob
	EventRunDone
	EventIoDone
	EventTimer
	EventSaved
	EventRejected
	EventStateChanged
	EventPointer
)

// Event is one parsed event; the fields its kind uses are set, the rest are zero. Strings
// and Bytes borrow the input buffer, which the next event overwrites: copy what you keep.
type Event struct {
	Kind    EventKind
	Name    string // command
	Args    string // command: line-record values, walk with NewValues
	Dialect string // netlist_request
	Bench   string // netlist_request
	Lang    string // run_job
	Doc     uint32 // doc_opened, doc_closed, doc_changed, saved
	Epoch   uint32 // doc_changed
	Job     uint32 // run_job, run_done
	Handle  uint32 // io_done
	Status  int32  // io_done: >= 0 success (exit status for spawn), < 0 -Code
	ID      uint32 // timer
	Code    Code   // rejected
	Bytes   []byte // io_done payload, rejected record
	Phase   string // pointer: down, move or up
	Button  string // pointer: left, middle, right or none
	X, Y    int32  // pointer: snapped world milli-units, y down
	Mods    uint32 // pointer: 1 Ctrl, 2 Shift, 4 Alt, 8 Super
}

// cevent is the C ABI's sch_event.
type cevent struct {
	kind                             uint32
	name, args, dialect, bench, lang cstr
	doc, epoch, job, handle          uint32
	status                           int32
	id, code                         uint32
	bytes                            cstr
	phase, button                    cstr
	x, y                             int32
	mods                             uint32
}

func (c *cevent) event() Event {
	return Event{
		Kind: EventKind(c.kind), Name: c.name.text(), Args: c.args.text(),
		Dialect: c.dialect.text(), Bench: c.bench.text(), Lang: c.lang.text(),
		Doc: c.doc, Epoch: c.epoch, Job: c.job, Handle: c.handle, Status: c.status,
		ID: c.id, Code: Code(c.code), Bytes: unsafe.Slice(c.bytes.ptr, c.bytes.len),
		Phase: c.phase.text(), Button: c.button.text(), X: c.x, Y: c.y, Mods: c.mods,
	}
}

// ---- Line-record values (format spec §2): `bare` or "quoted \"escaped\"" ----

// Values walks a line of line-record values, like bufio.Scanner: call Next until it
// returns false, then Err.
type Values struct {
	rest cstr
	err  error
}

// NewValues walks line (a command's Args, a function's arguments).
func NewValues(line string) Values {
	return Values{rest: cstr{unsafe.StringData(line), uint32(len(line))}}
}

// Err is EParse once a value was malformed or longer than the dst given to Next, else nil.
func (v *Values) Err() error { return v.err }

// Next unescapes the next value into dst (never past cap(dst), so it never allocates)
// and returns it; false when none is left or on an error, after which Next stays false.
func (v *Values) Next(dst []byte) ([]byte, bool) {
	dst = dst[:cap(dst)]
	p, n := bp(dst)
	r := cValuesNext(unsafe.Pointer(&v.rest), p, n)
	if r < -1 {
		v.err = EParse
	}
	if r < 0 {
		return nil, false
	}
	return dst[:r], true
}

// ---- Output (ABI §7) ----

// Out is an append-only text builder over a fixed buffer (the C ABI's sch_out): the event's
// output records, or any text you compose (a log message, an edit's ops). Once full it drops
// every later append and Overflowed reports it; it never allocates.
type Out struct {
	buf            *byte
	len, cap, over uint32
}

// NewOut builds into buf, whose length is the capacity.
func NewOut(buf []byte) Out { return Out{buf: unsafe.SliceData(buf), cap: uint32(len(buf))} }

func (o *Out) p() unsafe.Pointer { return unsafe.Pointer(o) }

// Text is the text so far, borrowing the buffer: valid until the next Reset.
func (o *Out) Text() string { return unsafe.String(o.buf, o.len) }

// Bytes is the text so far, borrowing the buffer.
func (o *Out) Bytes() []byte { return unsafe.Slice(o.buf, o.len) }

// Overflowed is true once an append did not fit; the text then misses it and all later ones.
func (o *Out) Overflowed() bool { return o.over != 0 }

// Reset empties the builder and clears the overflow.
func (o *Out) Reset() { o.len, o.over = 0, 0 }

// Put appends raw text.
func (o *Out) Put(s string) { p, n := sp(s); cPut(o.p(), p, n) }

// PutBytes appends raw bytes.
func (o *Out) PutBytes(b []byte) { p, n := bp(b); cPut(o.p(), p, n) }

// PutU32 appends v in decimal.
func (o *Out) PutU32(v uint32) { cPutU32(o.p(), v) }

// PutI32 appends v in decimal.
func (o *Out) PutI32(v int32) { cPutI32(o.p(), v) }

// PutValue appends one line-record value: bare when legal, else quoted with \" \\ \n \t
// escaped and other control characters as \u{hex}.
func (o *Out) PutValue(v string) { p, n := sp(v); cPutValue(o.p(), p, n) }

// Contribute replaces this plugin's set of kind with body: line-record text, one record
// per line, written verbatim. Contributions are immediate-mode: send the whole set.
func (o *Out) Contribute(kind Kind, body string) {
	k, kn := sp(string(kind))
	b, bn := sp(body)
	cContribute(o.p(), k, kn, b, bn)
}

// ContributeScoped is Contribute for kinds kept per scope (annotations).
func (o *Out) ContributeScoped(kind Kind, scope, body string) {
	k, kn := sp(string(kind))
	s, sn := sp(scope)
	b, bn := sp(body)
	cContributeScoped(o.p(), k, kn, s, sn, b, bn)
}

// EditMode says whether an edit commits (one undo step) or stages a preview.
type EditMode uint8

const (
	Commit EditMode = iota
	Stage
)

// Edit requests a transaction on document doc; ops is line-record text, one op per line.
func (o *Out) Edit(doc uint32, mode EditMode, label, ops string) {
	l, ln := sp(label)
	p, n := sp(ops)
	cEdit(o.p(), doc, uint32(mode), l, ln, p, n)
}

// Run requests a job; Vary records written right after it set its variables. The job's
// number arrives in EventRunJob, its end in EventRunDone.
func (o *Out) Run(bench, config, corner string) {
	b, bn := sp(bench)
	c, cn := sp(config)
	r, rn := sp(corner)
	cRun(o.p(), b, bn, c, cn, r, rn)
}

// Vary sets one variable of the Run written just before.
func (o *Out) Vary(variable, value string) {
	v, vn := sp(variable)
	x, xn := sp(value)
	cVary(o.p(), v, vn, x, xn)
}

// Timer requests an EventTimer with id after ms milliseconds.
func (o *Out) Timer(id, ms uint32) { cTimer(o.p(), id, ms) }

// State replaces this plugin's state projection (UI records over the session-state tables);
// the first call subscribes it to EventStateChanged.
func (o *Out) State(body string) { p, n := sp(body); cState(o.p(), p, n) }

// Command asks for a command as the user's own input would run it (grant `commands`).
func (o *Out) Command(name, arg string) {
	p, n := sp(name)
	a, an := sp(arg)
	cCommand(o.p(), p, n, a, an)
}

// Compare shows the visual diff of doc against old, a whole older file text ("" clears it).
func (o *Out) Compare(doc uint32, label, old string) {
	l, ln := sp(label)
	p, n := sp(old)
	cCompare(o.p(), doc, l, ln, p, n)
}

// TextTab opens a read-only text tab, or replaces this plugin's own of that title.
func (o *Out) TextTab(title, body string) {
	p, n := sp(title)
	b, bn := sp(body)
	cText(o.p(), p, n, b, bn)
}

// Log writes a log record.
func (o *Out) Log(level Level, text string) { p, n := sp(text); cLog(o.p(), uint32(level), p, n) }

// ---- The exports (ABI §2) ----

var (
	// Static, so passing them to the handler never moves them to the heap.
	raw         cevent
	event       Event
	out         Out
	args        cstr
	onEvent     func(ev *Event, out *Out)
	onCall      func(fnID uint32, args string, result *Out) Code
	initialized bool
)

// Buffers replaces the 1 MiB buffers with the plugin's own larger static arrays; call it
// from an init function. A nil one is kept.
func Buffers(in, out []byte) {
	if in != nil {
		p, n := bp(in)
		cInput(p, n)
	}
	if out != nil {
		p, n := bp(out)
		cOutput(p, n)
	}
}

// Handle registers the event handler; call it from an init function. It writes its outputs
// into out, which is empty on entry.
func Handle(f func(ev *Event, out *Out)) { onEvent = f }

// HandleCall registers the handler of the plugin's pure expression functions (D20): args
// are line-record values; write one canonical value into result and return 0, or a Code.
// Every import is denied there. Without one, every call answers ERange.
func HandleCall(f func(fnID uint32, args string, result *Out) Code) { onCall = f }

// TinyGo's reactor entry (heap, package init). The host never calls it, so the first
// export does.
//
//export _initialize
func initialize()

func start() {
	if !initialized {
		initialized = true
		initialize()
	}
}

var (
	input  [1 << 20]byte
	output [1 << 20]byte
)

//export schemify_abi
func schemifyAbi() uint32 {
	Buffers(input[:], output[:])
	start()
	return cAbi()
}

//export schemify_alloc
func schemifyAlloc(n uint32) uint32 { return cAlloc(n) }

//export schemify_on_event
func schemifyOnEvent(ptr, n uint32) uint64 {
	start()
	if cEventBegin(ptr, n, unsafe.Pointer(&raw), unsafe.Pointer(&out)) != 0 && onEvent != nil {
		event = raw.event()
		onEvent(&event, &out)
	}
	return cEventEnd(unsafe.Pointer(&out))
}

//export schemify_call
func schemifyCall(fnID, ptr, n uint32) uint64 {
	start()
	code := ERange
	if cCallBegin(ptr, n, unsafe.Pointer(&args), unsafe.Pointer(&out)) != 0 && onCall != nil {
		code = onCall(fnID, args.text(), &out)
	}
	return cCallEnd(unsafe.Pointer(&out), uint32(code))
}
