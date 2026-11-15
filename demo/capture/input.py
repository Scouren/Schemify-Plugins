"""Persistent virtual pointer for the headless demo compositor.

Reads commands, one per line, from the fifo given as argv[1]:
  move X Y          jump to logical (X, Y) in the 1440x810 layout
  glide X Y MS      ease to (X, Y) over MS milliseconds at 60 Hz
  down | up | click left button
  scroll DY         vertical wheel, in pixels
Every command is appended to argv[2] as `t_ms verb x y` (t from the epoch), so the edit
can draw the cursor and click ripples over the footage.
"""
import math
import os
import sys
import time

# wlproto/: pywayland bindings generated from wayland.xml, wlr-virtual-pointer-unstable-v1.xml
# and virtual-keyboard-unstable-v1.xml (python -m pywayland.scanner -o proto/wlproto).
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "proto"))
from pywayland.client import Display  # noqa: E402
from wlproto.wayland import WlSeat  # noqa: E402
from wlproto.wlr_virtual_pointer_unstable_v1 import ZwlrVirtualPointerManagerV1  # noqa: E402
from wlproto.virtual_keyboard_unstable_v1 import ZwpVirtualKeyboardManagerV1  # noqa: E402

W, H = 1446, 840
BTN_LEFT = 0x110

d = Display()
d.connect()
reg = d.get_registry()
g = {}


def on_global(r, name, iface, ver):
    if iface == "zwlr_virtual_pointer_manager_v1":
        g["mgr"] = r.bind(name, ZwlrVirtualPointerManagerV1, 1)
    elif iface == "zwp_virtual_keyboard_manager_v1":
        g["kmgr"] = r.bind(name, ZwpVirtualKeyboardManagerV1, 1)
    elif iface == "wl_seat":
        g["seat"] = r.bind(name, WlSeat, 1)


reg.dispatcher["global"] = on_global
d.roundtrip()
assert "mgr" in g, "compositor has no virtual pointer manager"
ptr = g["mgr"].create_virtual_pointer(g.get("seat"))
kbd = g["kmgr"].create_virtual_keyboard(g["seat"])
_km = open(os.path.join(os.path.dirname(__file__), "us.xkb"), "rb").read() + b"\0"
_fd = os.memfd_create("keymap")
os.write(_fd, _km)
kbd.keymap(1, _fd, len(_km))
d.roundtrip()

# evdev codes, US layout
_rows = {"1234567890-=": 2, "qwertyuiop[]": 16, "asdfghjkl;'": 30, "zxcvbnm,./": 44}
_shift = {"!": "1", "@": "2", "#": "3", "$": "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9",
          ")": "0", "_": "-", "+": "=", "{": "[", "}": "]", ":": ";", '"': "'", "<": ",",
          ">": ".", "?": "/", "~": "`", "|": "\\"}
CODE = {c: base + i for row, base in _rows.items() for i, c in enumerate(row)}
CODE.update({"`": 41, "\\": 43, " ": 57})
NAMED = {"Escape": 1, "BackSpace": 14, "Tab": 15, "Return": 28, "ctrl": 29, "shift": 42,
         "alt": 56, "Delete": 111, "Up": 103, "Down": 108, "Left": 105, "Right": 106,
         "Home": 102, "End": 107, "F1": 59, "F2": 60, "F5": 63}
MODS = {"shift": 1, "ctrl": 4, "alt": 8}


def kraw(code, state):
    kbd.key(now_ms() & 0xFFFFFFFF, code, state)


def mods(m):
    kbd.modifiers(m, 0, 0, 0)


def chord(spec):
    parts = spec.split("+")
    m = 0
    for x in parts[:-1]:
        m |= MODS[x]
        kraw(NAMED[x], 1)
    if m:
        mods(m)
    last = parts[-1]
    code = NAMED.get(last) or CODE[last.lower()]
    kraw(code, 1)
    kraw(code, 0)
    for x in reversed(parts[:-1]):
        kraw(NAMED[x], 0)
    if m:
        mods(0)
    d.flush()


def type_char(c):
    up = c.isupper() or c in _shift
    base = _shift.get(c, c.lower())
    if up:
        kraw(42, 1)
        mods(1)
    kraw(CODE[base], 1)
    kraw(CODE[base], 0)
    if up:
        kraw(42, 0)
        mods(0)
    d.flush()

log = open(sys.argv[2], "a", buffering=1)
pos = [W / 2, H / 2]


def now_ms():
    return int(time.time() * 1000)


def put(x, y):
    pos[0], pos[1] = x, y
    ptr.motion_absolute(now_ms() & 0xFFFFFFFF, int(x * 4), int(y * 4), W * 4, H * 4)
    ptr.frame()
    d.flush()


def button(state):
    ptr.button(now_ms() & 0xFFFFFFFF, BTN_LEFT, state)
    ptr.frame()
    d.flush()


put(*pos)
while True:
    with open(sys.argv[1]) as f:
        for line in f:
            a = line.split()
            if not a:
                continue
            v = a[0]
            if v == "move":
                put(float(a[1]), float(a[2]))
            elif v == "glide":
                x0, y0 = pos
                x1, y1, ms = float(a[1]), float(a[2]), float(a[3])
                log.write(f"{now_ms()} glidefrom {x0:.1f} {y0:.1f} {x1:.1f} {y1:.1f} {ms:.0f}\n")
                n = max(1, int(ms / 16.67))
                for i in range(1, n + 1):
                    t = i / n
                    e = 0.5 - 0.5 * math.cos(math.pi * t)
                    put(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e)
                    time.sleep(ms / 1000 / n)
            elif v == "down":
                button(1)
            elif v == "up":
                button(0)
            elif v == "click":
                button(1)
                time.sleep(0.06)
                button(0)
            elif v == "key":
                chord(a[1])
            elif v == "type":
                text = line.rstrip("\n").split(" ", 1)[1]
                for c in text:
                    type_char(c)
                    time.sleep(0.045)
            elif v == "scroll":
                ptr.axis(now_ms() & 0xFFFFFFFF, 0, int(float(a[1]) * 256))
                ptr.frame()
                d.flush()
            log.write(f"{now_ms()} {v} {pos[0]:.1f} {pos[1]:.1f}\n")
