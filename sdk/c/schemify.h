/* schemify.h: the Schemify plugin ABI v1 for C and C++, over the C ABI of libschemify.a
 * (Zig, sdk/zig/capi.zig). In exactly one source file:
 *
 *     #define SCHEMIFY_IMPLEMENTATION
 *     #include "schemify.h"
 *
 *     void sch_on_event(const sch_event *ev, sch_out *out) { ... }
 *
 * That file then provides the module's exports (schemify_abi, schemify_alloc,
 * schemify_on_event and, with SCHEMIFY_FUNCTIONS defined, schemify_call), and the plugin
 * writes only sch_on_event (and sch_call). Build for wasm32 with no libc and no entry point,
 * linking the library: clang --target=wasm32 -nostdlib -Wl,--no-entry plugin.c libschemify.a
 * (or `zig cc -target wasm32-freestanding`, which needs no other toolchain).
 *
 * Buffers are static: an event over SCHEMIFY_INPUT_MAX bytes is refused (the host reports
 * E_SPACE), and output past SCHEMIFY_OUTPUT_MAX is replaced by one error log. Each is 1 MiB;
 * define it before the implementation to change it. */
/* tidy: allow-file(function-too-long,line-too-long,missing-assertion) guest SDK from main (own toolchain) */
#ifndef SCHEMIFY_H
#define SCHEMIFY_H

#include <stdint.h> /* the compiler's freestanding header */

#ifdef __cplusplus
extern "C" {
#endif

/* ---- ABI numbers, from src/abi (zig build test-abi) ---- */
/* BEGIN GENERATED */
#define SCH_ABI_VERSION 1u

/* Error codes (ABI §8); imports return them negated. */
enum sch_code {
    SCH_E_DENIED = 1,
    SCH_E_GONE = 2,
    SCH_E_SPACE = 3,
    SCH_E_TABLE = 4,
    SCH_E_COLUMN = 5,
    SCH_E_RANGE = 6,
    SCH_E_PARSE = 7,
    SCH_E_FUEL = 8,
    SCH_E_VERSION = 9,
    SCH_E_TRAP = 10,
    SCH_E_MODULE = 11,
};
static const char *const sch_code_names[] = {
    0,
    "E_DENIED",
    "E_GONE",
    "E_SPACE",
    "E_TABLE",
    "E_COLUMN",
    "E_RANGE",
    "E_PARSE",
    "E_FUEL",
    "E_VERSION",
    "E_TRAP",
    "E_MODULE",
};

/* Snapshot tables (ABI §4). */
enum sch_table {
    SCH_DOCS = 0,
    SCH_INSTANCES = 1,
    SCH_WIRES = 2,
    SCH_LABELS = 3,
    SCH_NETS = 4,
    SCH_INST_PARAMS = 5,
    SCH_PATHS = 6,
    SCH_NAME_MAP = 7,
    SCH_VIOLATIONS = 8,
    SCH_DOC_VARS = 9,
    SCH_BENCH_SPECS = 10,
    SCH_BENCH_OUTPUTS = 11,
    SCH_RESULTS = 12,
    SCH_SELECTION = 13,
    SCH_UI_NODES = 14,
    SCH_TABS = 15,
    SCH_TOOL = 16,
    SCH_STATUS = 17,
    SCH_OPTIONS = 18,
    SCH_CAMERA = 19,
    SCH_DIALOG = 20,
    SCH_DIALOG_ROWS = 21,
};

/* Column ids, SCH_<TABLE>_<COLUMN>, with their element types. */
enum sch_column {
    SCH_DOCS_HANDLE = 0, /* u32 */
    SCH_DOCS_KIND = 1, /* u8 */
    SCH_DOCS_DIRTY = 2, /* u8 */
    SCH_DOCS_PATH = 3, /* str */
    SCH_DOCS_CELL = 4, /* str */
    SCH_INSTANCES_DOC = 0, /* u32 */
    SCH_INSTANCES_ID = 1, /* u32 */
    SCH_INSTANCES_X = 2, /* i32 */
    SCH_INSTANCES_Y = 3, /* i32 */
    SCH_INSTANCES_ORIENT = 4, /* u8 */
    SCH_INSTANCES_CELL = 5, /* str */
    SCH_INSTANCES_NAME = 6, /* str */
    SCH_WIRES_DOC = 0, /* u32 */
    SCH_WIRES_ID = 1, /* u32 */
    SCH_WIRES_X1 = 2, /* i32 */
    SCH_WIRES_Y1 = 3, /* i32 */
    SCH_WIRES_X2 = 4, /* i32 */
    SCH_WIRES_Y2 = 5, /* i32 */
    SCH_WIRES_NET = 6, /* u32 */
    SCH_LABELS_DOC = 0, /* u32 */
    SCH_LABELS_ID = 1, /* u32 */
    SCH_LABELS_X = 2, /* i32 */
    SCH_LABELS_Y = 3, /* i32 */
    SCH_LABELS_NET = 4, /* u32 */
    SCH_LABELS_TEXT = 5, /* str */
    SCH_NETS_NAME = 0, /* str */
    SCH_NETS_WIDTH = 1, /* u16 */
    SCH_NETS_GLOBAL = 2, /* u8 */
    SCH_NETS_PIN_COUNT = 3, /* u32 */
    SCH_INST_PARAMS_INST_ROW = 0, /* u32 */
    SCH_INST_PARAMS_NAME = 1, /* str */
    SCH_INST_PARAMS_VALUE = 2, /* str */
    SCH_INST_PARAMS_SOURCE = 3, /* u8 */
    SCH_PATHS_PATH = 0, /* str */
    SCH_PATHS_CELL = 1, /* str */
    SCH_PATHS_IMPL = 2, /* str */
    SCH_PATHS_PARENT = 3, /* u32 */
    SCH_NAME_MAP_PATH = 0, /* str */
    SCH_NAME_MAP_EMITTED = 1, /* str */
    SCH_VIOLATIONS_CODE = 0, /* str */
    SCH_VIOLATIONS_SEVERITY = 1, /* u8 */
    SCH_VIOLATIONS_OBJECT = 2, /* u32 */
    SCH_VIOLATIONS_PARAM = 3, /* str */
    SCH_DOC_VARS_NAME = 0, /* str */
    SCH_DOC_VARS_EXPR = 1, /* str */
    SCH_DOC_VARS_VALUE = 2, /* str */
    SCH_BENCH_SPECS_NAME = 0, /* str */
    SCH_BENCH_SPECS_EXPR = 1, /* str */
    SCH_BENCH_SPECS_MIN = 2, /* str */
    SCH_BENCH_SPECS_MAX = 3, /* str */
    SCH_BENCH_OUTPUTS_NAME = 0, /* str */
    SCH_BENCH_OUTPUTS_EXPR = 1, /* str */
    SCH_BENCH_OUTPUTS_MIN = 2, /* str */
    SCH_BENCH_OUTPUTS_MAX = 3, /* str */
    SCH_RESULTS_JOB = 0, /* u32 */
    SCH_RESULTS_OUTPUT = 1, /* str */
    SCH_RESULTS_VALUE = 2, /* str */
    SCH_RESULTS_PASS = 3, /* u8 */
    SCH_SELECTION_DOC = 0, /* u32 */
    SCH_SELECTION_ID = 1, /* u32 */
    SCH_UI_NODES_ID = 0, /* str */
    SCH_UI_NODES_KIND = 1, /* u8 */
    SCH_UI_NODES_PARENT = 2, /* str */
    SCH_UI_NODES_OWNER = 3, /* u16 */
    SCH_TABS_DOC = 0, /* u32 */
    SCH_TABS_TITLE = 1, /* str */
    SCH_TABS_ACTIVE = 2, /* u8 */
    SCH_TABS_DIRTY = 3, /* u8 */
    SCH_TABS_SYMBOL = 4, /* u8 */
    SCH_TABS_TEXT = 5, /* u8 */
    SCH_TOOL_NAME = 0, /* str */
    SCH_TOOL_OWNER = 1, /* u32 */
    SCH_STATUS_X = 0, /* i32 */
    SCH_STATUS_Y = 1, /* i32 */
    SCH_STATUS_SELECTED = 2, /* u32 */
    SCH_STATUS_PATH = 3, /* str */
    SCH_STATUS_MESSAGE = 4, /* str */
    SCH_OPTIONS_NAME = 0, /* str */
    SCH_OPTIONS_VALUE = 1, /* str */
    SCH_CAMERA_X = 0, /* i32 */
    SCH_CAMERA_Y = 1, /* i32 */
    SCH_CAMERA_SCALE = 2, /* u32 */
    SCH_DIALOG_KIND = 0, /* str */
    SCH_DIALOG_PURPOSE = 1, /* str */
    SCH_DIALOG_TITLE = 2, /* str */
    SCH_DIALOG_TEXT = 3, /* str */
    SCH_DIALOG_NOTE = 4, /* str */
    SCH_DIALOG_ROWS_LABEL = 0, /* str */
    SCH_DIALOG_ROWS_VALUE = 1, /* str */
    SCH_DIALOG_ROWS_EDITABLE = 2, /* u8 */
};

/* Log levels. */
enum sch_level {
    SCH_ERROR = 0,
    SCH_WARN = 1,
    SCH_INFO = 2,
    SCH_DEBUG = 3,
};

/* Contribution kinds (ABI §1). */
#define SCH_KIND_UI "ui"
#define SCH_KIND_COMMANDS "commands"
#define SCH_KIND_KEYMAP "keymap"
#define SCH_KIND_ANNOTATIONS "annotations"
#define SCH_KIND_FUNCTIONS "functions"
#define SCH_KIND_DIALECTS "dialects"
#define SCH_KIND_RUNNERS "runners"
#define SCH_KIND_CHECKS "checks"
#define SCH_KIND_CONSTRAINT_TYPES "constraint_types"
#define SCH_KIND_OPTIONS "options"
/* END GENERATED */

/* ---- Strings: a borrowed byte range, never NUL-terminated ---- */

typedef struct sch_str {
    const char *ptr;
    uint32_t len;
} sch_str;

#ifdef __cplusplus
#define SCH_STR(lit) (sch_str{(lit), sizeof(lit) - 1})
#else
#define SCH_STR(lit) ((sch_str){(lit), sizeof(lit) - 1})
#endif

static inline sch_str sch_cstr(const char *s) {
    uint32_t n = 0;
    while (s[n]) n++;
    sch_str r = {s, n};
    return r;
}

static inline int sch_str_eq(sch_str a, sch_str b) {
    if (a.len != b.len) return 0;
    for (uint32_t i = 0; i < a.len; i++)
        if (a.ptr[i] != b.ptr[i]) return 0;
    return 1;
}

/* ======================================================================================= *
 * The C ABI: what libschemify.a (and schemify_core.wasm) exports. Every argument is a      *
 * 32-bit scalar or a pointer; a string is a pointer and a length. Other languages bind      *
 * these; the sch_* functions below are C's own inline spelling of them.                     *
 * ======================================================================================= */

struct sch_event;
struct sch_out;

/* The exports' halves (ABI §2): a plugin's four exports forward to these. */
uint32_t sfy_abi(void);
uint32_t sfy_alloc(uint32_t len);
uint32_t sfy_event_begin(uint32_t ptr, uint32_t len, struct sch_event *ev, struct sch_out *out); /* 1: run the handler */
uint64_t sfy_event_end(struct sch_out *out);
uint32_t sfy_call_begin(uint32_t ptr, uint32_t len, sch_str *args, struct sch_out *result); /* 1: run the function */
uint64_t sfy_call_end(const struct sch_out *result, uint32_t code);
/* The buffers the library uses, instead of its own 4 KiB ones: input from the next sfy_alloc,
 * output from the next event. A binding calls both in its schemify_abi, with 1 MiB each. They
 * must live as long as the module. */
void sfy_input(char *buf, uint32_t cap);
void sfy_output(char *buf, uint32_t cap);

/* Events and values. */
uint32_t sfy_event_parse(const char *in, uint32_t len, struct sch_event *ev); /* 0 or SCH_E_PARSE */
int32_t sfy_values_next(sch_str *rest, char *dst, uint32_t cap);
uint32_t sfy_strings_next(const void *buf, uint32_t buf_len, uint32_t *at, sch_str *s);

/* Output (ABI §7). */
void sfy_put(struct sch_out *o, const char *s, uint32_t s_len);
void sfy_put_u32(struct sch_out *o, uint32_t v);
void sfy_put_i32(struct sch_out *o, int32_t v);
void sfy_put_value(struct sch_out *o, const char *v, uint32_t v_len);
void sfy_contribute(struct sch_out *o, const char *kind, uint32_t kind_len, const char *body, uint32_t body_len);
void sfy_contribute_scoped(struct sch_out *o, const char *kind, uint32_t kind_len, const char *scope, uint32_t scope_len, const char *body, uint32_t body_len);
void sfy_edit(struct sch_out *o, uint32_t doc, uint32_t stage, const char *label, uint32_t label_len, const char *ops, uint32_t ops_len);
void sfy_run(struct sch_out *o, const char *bench, uint32_t bench_len, const char *config, uint32_t config_len, const char *corner, uint32_t corner_len);
void sfy_vary(struct sch_out *o, const char *variable, uint32_t variable_len, const char *value, uint32_t value_len);
void sfy_timer(struct sch_out *o, uint32_t id, uint32_t ms);
void sfy_log(struct sch_out *o, uint32_t level, const char *text, uint32_t text_len);
void sfy_state(struct sch_out *o, const char *body, uint32_t body_len);
void sfy_command(struct sch_out *o, const char *name, uint32_t name_len, const char *arg, uint32_t arg_len);
void sfy_compare(struct sch_out *o, uint32_t doc, const char *label, uint32_t label_len, const char *old_text, uint32_t old_len);
void sfy_text(struct sch_out *o, const char *title, uint32_t title_len, const char *body, uint32_t body_len);

/* Host imports (ABI §3, §5). Negative returns are -sch_code. */
int32_t sfy_table_len(uint32_t table);
int32_t sfy_table_epoch(uint32_t table);
int32_t sfy_read_column(uint32_t table, uint32_t column, uint32_t start, uint32_t count, void *dst, uint32_t dst_len);
int32_t sfy_read_strings(uint32_t table, uint32_t column, uint32_t start, uint32_t count, void *dst, uint32_t dst_len);
int32_t sfy_eval(uint32_t doc, const char *expr, uint32_t len);
void sfy_host_log(uint32_t level, const char *text, uint32_t len);
int32_t sfy_fs_read(const char *path, uint32_t len);
int32_t sfy_fs_list(const char *path, uint32_t len);
int32_t sfy_fs_write(const char *path, uint32_t path_len, const void *data, uint32_t data_len);
int32_t sfy_fs_remove(const char *path, uint32_t len);
int32_t sfy_spawn(const char *argv, uint32_t argv_len, const void *stdin_, uint32_t stdin_len);
int32_t sfy_fetch(const char *url, uint32_t url_len, const void *body, uint32_t body_len);
int32_t sfy_clipboard_get(void);
int32_t sfy_clipboard_set(const char *text, uint32_t len);
/* 1 when this machine holds an entitlement to the plugin's own paid SKU. */
int32_t sfy_licensed(const char *sku, uint32_t len);

/* ---- Events (ABI §6) ---- */

typedef enum sch_event_kind {
    SCH_EV_LOAD,
    SCH_EV_UNLOAD,
    SCH_EV_COMMAND,
    SCH_EV_DOC_OPENED,
    SCH_EV_DOC_CLOSED,
    SCH_EV_DOC_CHANGED,
    SCH_EV_SELECTION_CHANGED,
    SCH_EV_NETLIST_REQUEST,
    SCH_EV_RUN_JOB,
    SCH_EV_RUN_DONE,
    SCH_EV_IO_DONE,
    SCH_EV_TIMER,
    SCH_EV_SAVED,
    SCH_EV_REJECTED,
    SCH_EV_STATE_CHANGED,
    SCH_EV_POINTER,
} sch_event_kind;

/* One event; the fields its kind uses are set, the rest are zero. Strings borrow the
 * input buffer, which lives until sch_on_event returns. */
typedef struct sch_event {
    sch_event_kind kind;
    sch_str name;    /* command */
    sch_str args;    /* command: line-record values, walk with sch_values_next */
    sch_str dialect; /* netlist_request */
    sch_str bench;   /* netlist_request */
    sch_str lang;    /* run_job */
    uint32_t doc;    /* doc_opened, doc_closed, doc_changed, saved */
    uint32_t epoch;  /* doc_changed */
    uint32_t job;    /* run_job, run_done */
    uint32_t handle; /* io_done */
    int32_t status;  /* io_done: >= 0 success (exit status for spawn), < 0 -sch_code */
    uint32_t id;     /* timer */
    uint32_t code;   /* rejected: an sch_code */
    sch_str bytes;   /* io_done payload, rejected record */
    sch_str phase;   /* pointer: down, move or up */
    sch_str button;  /* pointer: left, middle, right or none */
    int32_t x, y;    /* pointer: snapped world milli-units, y down */
    uint32_t mods;   /* pointer: 1 Ctrl, 2 Shift, 4 Alt, 8 Super */
} sch_event;

/* An append-only text buffer: the event's output records, or any text you compose (a log
 * message, an edit's ops). Once full, `overflow` is set and appends are dropped. */
typedef struct sch_out {
    char *buf;
    uint32_t len, cap, overflow;
} sch_out;

#define SCH_OUT(array) {(array), 0, sizeof(array), 0}

/* ---- C's spelling: the same calls over sch_str ---- */

static inline sch_str sch_out_str(const sch_out *o) {
    sch_str s = {o->buf, o->len};
    return s;
}
static inline int32_t sch_table_len(uint32_t t) { return sfy_table_len(t); }
static inline int32_t sch_table_epoch(uint32_t t) { return sfy_table_epoch(t); }
/* Fixed-width column slice, little-endian, into dst; returns bytes written. */
static inline int32_t sch_read_column(uint32_t t, uint32_t c, uint32_t start, uint32_t n, void *dst, uint32_t dst_len) { return sfy_read_column(t, c, start, n, dst, dst_len); }
/* `n` strings as u32 length + UTF-8 bytes each; walk them with sch_strings_next. On
 * -SCH_E_SPACE the needed size is in the first 4 bytes of dst. */
static inline int32_t sch_read_strings(uint32_t t, uint32_t c, uint32_t start, uint32_t n, void *dst, uint32_t dst_len) { return sfy_read_strings(t, c, start, n, dst, dst_len); }
/* Inverted: returns a handle; the value arrives as an io_done event. */
static inline int32_t sch_eval(uint32_t doc, const char *expr, uint32_t len) { return sfy_eval(doc, expr, len); }
static inline void sch_host_log(uint32_t level, const char *text, uint32_t len) { sfy_host_log(level, text, len); }
/* Capability imports (grant in schemify.project); each returns a handle for io_done. */
static inline int32_t sch_fs_read(const char *p, uint32_t n) { return sfy_fs_read(p, n); }
static inline int32_t sch_fs_list(const char *p, uint32_t n) { return sfy_fs_list(p, n); }
static inline int32_t sch_fs_write(const char *p, uint32_t n, const void *d, uint32_t dn) { return sfy_fs_write(p, n, d, dn); }
static inline int32_t sch_fs_remove(const char *p, uint32_t n) { return sfy_fs_remove(p, n); }
static inline int32_t sch_spawn(const char *argv, uint32_t n, const void *in, uint32_t in_len) { return sfy_spawn(argv, n, in, in_len); }
static inline int32_t sch_fetch(const char *url, uint32_t n, const void *body, uint32_t bn) { return sfy_fetch(url, n, body, bn); }
static inline int32_t sch_clipboard_get(void) { return sfy_clipboard_get(); }
static inline int32_t sch_clipboard_set(const char *t, uint32_t n) { return sfy_clipboard_set(t, n); }
static inline int32_t sch_licensed(const char *sku, uint32_t n) { return sfy_licensed(sku, n); }
/* Next string of a sch_read_strings buffer; 0 when none is left. `*at` starts at 0. */
static inline uint32_t sch_strings_next(const void *b, uint32_t n, uint32_t *at, sch_str *s) { return sfy_strings_next(b, n, at, s); }
/* Parses the wire form; returns 0 or SCH_E_PARSE. */
static inline uint32_t sch_event_parse(sch_str in, sch_event *ev) { return sfy_event_parse(in.ptr, in.len, ev); }
/* Line-record values (format spec §2), `bare` or "quoted \"escaped\"": copies the next value
 * of *rest, unescaped, into dst; returns its length, -1 when none is left, or -SCH_E_PARSE
 * (malformed, or longer than cap). Advances *rest. */
static inline int32_t sch_values_next(sch_str *rest, char *dst, uint32_t cap) { return sfy_values_next(rest, dst, cap); }

static inline void sch_put(sch_out *o, sch_str s) { sfy_put(o, s.ptr, s.len); }          /* raw text */
static inline void sch_put_c(sch_out *o, const char *s) { sch_put(o, sch_cstr(s)); }     /* NUL-terminated */
static inline void sch_put_u32(sch_out *o, uint32_t v) { sfy_put_u32(o, v); }            /* decimal */
static inline void sch_put_i32(sch_out *o, int32_t v) { sfy_put_i32(o, v); }             /* decimal */
static inline void sch_put_value(sch_out *o, sch_str v) { sfy_put_value(o, v.ptr, v.len); } /* bare if legal, else quoted */

/* Records. A body is line-record text, one record per line; it is written verbatim.
 * `kind` is a SCH_KIND_*. */
static inline void sch_contribute(sch_out *o, const char *kind, sch_str body) {
    sch_str k = sch_cstr(kind);
    sfy_contribute(o, k.ptr, k.len, body.ptr, body.len);
}
static inline void sch_contribute_scoped(sch_out *o, const char *kind, sch_str scope, sch_str body) {
    sch_str k = sch_cstr(kind);
    sfy_contribute_scoped(o, k.ptr, k.len, scope.ptr, scope.len, body.ptr, body.len);
}
static inline void sch_edit(sch_out *o, uint32_t doc, int stage, sch_str label, sch_str ops) {
    sfy_edit(o, doc, (uint32_t)stage, label.ptr, label.len, ops.ptr, ops.len);
}
static inline void sch_run(sch_out *o, sch_str bench, sch_str config, sch_str corner) {
    sfy_run(o, bench.ptr, bench.len, config.ptr, config.len, corner.ptr, corner.len);
}
static inline void sch_vary(sch_out *o, sch_str var, sch_str value) { /* right after sch_run */
    sfy_vary(o, var.ptr, var.len, value.ptr, value.len);
}
/* This plugin's state projection; the first subscribes it to SCH_EV_STATE_CHANGED. */
static inline void sch_state(sch_out *o, sch_str body) { sfy_state(o, body.ptr, body.len); }
/* A command as the user's own input would run it (grant `commands`); `arg` may be empty. */
static inline void sch_command(sch_out *o, sch_str name, sch_str arg) { sfy_command(o, name.ptr, name.len, arg.ptr, arg.len); }
/* The visual diff of `doc` against `old`, a whole older file text (empty: clears it). */
static inline void sch_compare(sch_out *o, uint32_t doc, sch_str label, sch_str old) { sfy_compare(o, doc, label.ptr, label.len, old.ptr, old.len); }
/* A read-only text tab; replaces this plugin's own of that title. */
static inline void sch_text(sch_out *o, sch_str title, sch_str body) { sfy_text(o, title.ptr, title.len, body.ptr, body.len); }
static inline void sch_timer(sch_out *o, uint32_t id, uint32_t ms) { sfy_timer(o, id, ms); }
static inline void sch_log(sch_out *o, enum sch_level level, sch_str text) { sfy_log(o, level, text.ptr, text.len); }

/* ---- What the plugin writes ---- */

void sch_on_event(const sch_event *ev, sch_out *out);
#ifdef SCHEMIFY_FUNCTIONS
/* Pure expression function `fn_id` (D20): args are line-record values; write one
 * canonical value into result. Return 0, or an sch_code. Every import is denied here. */
uint32_t sch_call(uint32_t fn_id, sch_str args, sch_out *result);
#endif

#ifdef __cplusplus
}
#endif

/* ======================================================================================= */
/* The module's exports, in the one file that defines SCHEMIFY_IMPLEMENTATION. The code
 * behind them is libschemify.a (Zig). */
#ifdef SCHEMIFY_IMPLEMENTATION
#ifdef __cplusplus
extern "C" {
#endif
#define SCH_EXPORT(name) __attribute__((export_name(#name))) name

#ifndef SCHEMIFY_INPUT_MAX
#define SCHEMIFY_INPUT_MAX (1u << 20)
#endif
#ifndef SCHEMIFY_OUTPUT_MAX
#define SCHEMIFY_OUTPUT_MAX (1u << 20)
#endif
static char sch__in[SCHEMIFY_INPUT_MAX];
static char sch__out[SCHEMIFY_OUTPUT_MAX];

uint32_t SCH_EXPORT(schemify_abi)(void) {
    sfy_input(sch__in, sizeof sch__in);
    sfy_output(sch__out, sizeof sch__out);
    return sfy_abi();
}
uint32_t SCH_EXPORT(schemify_alloc)(uint32_t len) { return sfy_alloc(len); }
uint64_t SCH_EXPORT(schemify_on_event)(uint32_t ptr, uint32_t len) {
    sch_event ev;
    sch_out out;
    if (sfy_event_begin(ptr, len, &ev, &out)) sch_on_event(&ev, &out);
    return sfy_event_end(&out);
}
#ifdef SCHEMIFY_FUNCTIONS
uint64_t SCH_EXPORT(schemify_call)(uint32_t fn_id, uint32_t ptr, uint32_t len) {
    sch_str args;
    sch_out result;
    if (!sfy_call_begin(ptr, len, &args, &result)) return sfy_call_end(&result, SCH_E_RANGE);
    return sfy_call_end(&result, sch_call(fn_id, args, &result));
}
#endif

#ifdef __cplusplus
}
#endif
#endif /* SCHEMIFY_IMPLEMENTATION */
#endif /* SCHEMIFY_H */
