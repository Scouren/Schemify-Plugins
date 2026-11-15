#!/usr/bin/env python3
"""Voice every narration line with Piper and measure it.

    tts.py <script.json> <voice.onnx> <out-dir>

script.json is a list of {"id", "text", "say"?}: `text` is what the captions show, `say` the
spelling Piper pronounces well (defaults to text). Writes <out-dir>/<id>.wav (48 kHz mono) and
<out-dir>/lines.json with each line's duration, which the Remotion timeline reads.
"""
import json
import os
import subprocess
import sys
import wave

PIPER = os.environ.get("PIPER", "piper")
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")


def main():
    script, voice, out = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(out, exist_ok=True)
    lines = json.load(open(script))
    meta = []
    for ln in lines:
        raw = os.path.join(out, f"{ln['id']}.raw.wav")
        wav = os.path.join(out, f"{ln['id']}.wav")
        subprocess.run([PIPER, "-m", voice, "-f", raw, "--sentence-silence", "0.25",
                        "--length-scale", str(ln.get("pace", 1.0))],
                       input=ln.get("say", ln["text"]).encode(), check=True, capture_output=True)
        # trim edge silence, 48 kHz, a touch of warmth and loudness normalisation
        subprocess.run([FFMPEG, "-loglevel", "error", "-y", "-i", raw, "-af",
                        "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                        "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                        "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=7",
                        "-ar", "48000", "-ac", "1", wav], check=True)
        os.remove(raw)
        with wave.open(wav) as w:
            dur = w.getnframes() / w.getframerate()
        meta.append({"id": ln["id"], "text": ln["text"], "dur": round(dur, 3)})
        print(f"{ln['id']:<10} {dur:5.2f}s  {ln['text']}")
    json.dump(meta, open(os.path.join(out, "lines.json"), "w"), indent=1)
    print(f"total {sum(m['dur'] for m in meta):.1f}s")


if __name__ == "__main__":
    main()
