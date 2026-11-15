# Demo video: designing an op-amp with Schemify

`../assets/demo.mp4` (and the README preview `../assets/demo.webp`) is built from this folder.
Everything on screen is the real Schemify app, recorded headlessly; the cards,
zooms, chapter labels, callouts and captions are added in the edit. Every number on screen comes
from a run.

| Path | What |
|---|---|
| `script.json` | The narration: `text` is the caption, `say` the spelling the voice pronounces |
| `capture/tts.py` | Voices each line with Piper (`en_US-lessac-high`, offline) and writes their lengths |
| `capture/input.py` | The persistent virtual pointer and keyboard (wlr virtual-pointer, virtual-keyboard): eased glides, clicks, typing, all logged with timestamps for the edit's click ripples |
| `capture/scenes.sh`, `capture/rpc.py` | The scripted takes (store PDKs, Simulators, Layout) and the dev `--rpc` helper |
| `video/` | The Remotion project: `src/Demo.tsx` is the edit as data (shots, footage windows, camera keys, narration cues) |

## How the footage was made

- **App**: a dev-cli release build of `schemify-gui` (Schemify main 5b9a55fb) in `cage` with the
  headless wlroots backend (pixman), output 2892x1680 at scale 2, recorded with `wf-recorder` at
  30 fps, inside a user and mount namespace whose home is `/home/demo`, so no real path or account
  shows. Clicks and typing are real input from a virtual pointer and keyboard (`capture/input.py`):
  every consent-gated button (Probe, Save, Use, Install, Accept, Allow) was clicked, never called.
- **Agent**: the real harness on a real model (the local dev gateway's Claude Code route, model
  `sonnet`), from the specifications prompt, in one continuous 96-minute take, shown sped up where
  the badge says. The top-down burn-down is the harness's own default method; nothing in the
  project told it what to do. Every reply and nudge from us is typed in the chat on camera. Off
  camera, and said in the chat on camera: the store's OpenVAF-r download was patched with
  `patchelf` to run on NixOS, and a `block opamp opamp.shcomp` line was added to the project's gate
  state (there is no command for it yet). Accepted edits were saved with Ctrl+S after each Accept.
  The agent skipped its equivalence gate at our request: the harness cannot yet run two configs in
  one run. The gm/Id tables were characterized before the take.
- **Simulators**: every number is from Schemify's Simulate, with the simulator switched in the
  store. Xyce and ngspice run here; Spectre and HSPICE run on a licensed server reached as the SSH
  alias `lab-server`, with the kit's models sent along.

## Recordings (not in git)

| File | Take |
|---|---|
| `t1` | store PDKs: FreePDK45 Install, Use in project |
| `t2`, `t2b`, `t3c` | store Simulators: Spectre and HSPICE over SSH, OpenVAF sandbox |
| `t3`, `t3b` | store Layout: Magic and netgen, the checks display |
| `bt5` | the agent: specs to the all-transistor design (96 min) |
| `bt6` | the Bode plot of the final design |
| `bt9` | Simulate on Xyce, Spectre and HSPICE, with each job's `deck.py` |

## Results shown

| Run | Gain | GBW | Phase margin | Power |
|---|---|---|---|---|
| Golden Verilog-A model, ngspice | 35.60 dB | 156.1 MHz | 90.95° | 71.5 µW |
| Tail as transistors | 35.60 dB | 155.5 MHz | 90.95° | 61.2 µW |
| Tail and pair as transistors | 35.89 dB | 154.2 MHz | 90.66° | 78.2 µW |
| All transistors, ngspice | 36.30 dB | 152.24 MHz | 89.34° | 78.2 µW |
| All transistors, Xyce | 36.30 dB | 152.24 MHz | 89.34° | |
| All transistors, Spectre (lab-server) | 36.30 dB | 152.25 MHz | 89.34° | |
| All transistors, HSPICE (lab-server) | 36.30 dB | 152.24 MHz | 89.34° | |

Specs: gain ≥ 30 dB, GBW ≥ 100 MHz, phase margin ≥ 60°, power ≤ 150 µW (the agent's own
margins: 33 dB, 120 MHz, 65°, 120 µW). TT corner, 27 °C, 0.7 V common mode.

## Rebuild

```sh
cd video && npm ci
# recordings go in public/rec/ (not in git); narration:
python3 ../capture/tts.py ../script.json en_US-lessac-high.onnx public/vo && cp public/vo/lines.json src/
npx remotion render Demo out/video.mkv --codec=prores --prores-profile=hq --muted && node srt.mjs
sh master.sh <music-bed.wav>        # mixes the narration, writes out/demo.mp4 and out/demo.webp
```

On NixOS the Remotion compositor binaries need `patchelf` (interpreter and rpath to glibc,
gcc-lib and zlib) and `--browser-executable` pointing at a Chromium.
