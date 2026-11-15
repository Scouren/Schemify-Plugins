#!/bin/sh
# Joins the rendered chunks, mixes the narration over a ducked music bed, and writes the
# deliverables: out/demo.mp4 (1080p H.264 + AAC, -16 LUFS) and out/demo.webp (README loop).
#   master.sh <bed.wav>     bed: any music; ours is skill-video-studio's gen-bgm.py "minimal"
set -eu
cd "$(dirname "$0")/out"
bed=$1
name=${2:-demo}
ls chunks/c*.mkv | sed "s/^/file '/; s/$/'/" > chunks.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i chunks.txt -c copy video.mkv
# the narration: each line's wav at its cue start (out/demo.srt, in script order), 160 s long
python3 - <<'PY'
import json, re, subprocess
ids = [l["id"] for l in json.load(open("../src/lines.json"))]
starts = re.findall(r"(\d\d):(\d\d):(\d\d),(\d{3}) -->", open("demo.srt").read())
assert len(starts) == len(ids)
ms = [((int(h) * 60 + int(m)) * 60 + int(s)) * 1000 + int(f) for h, m, s, f in starts]
args, parts = [], []
for k, (i, t) in enumerate(zip(ids, ms)):
    args += ["-i", f"../public/vo/{i}.wav"]
    parts.append(f"[{k}:a]adelay={t}|{t}[a{k}]")
mix = "".join(f"[a{k}]" for k in range(len(ids)))
fc = ";".join(parts) + f";{mix}amix=inputs={len(ids)}:normalize=0,apad=whole_dur=186[v]"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args, "-filter_complex", fc,
                "-map", "[v]", "-ar", "48000", "-ac", "1", "audio.wav"], check=True)
PY
# voice to -16 LUFS, the bed to -33 LUFS and ducked ~8 dB more under the voice, a limiter on top
ffmpeg -loglevel error -y -i audio.wav -i "$bed" -filter_complex \
  "[0:a]loudnorm=I=-16:TP=-2:LRA=11,aresample=48000,aformat=channel_layouts=stereo[v0];\
   [1:a]loudnorm=I=-33:TP=-9:LRA=7,aresample=48000,afade=t=in:d=2,afade=t=out:st=178:d=6[b];\
   [v0]asplit=2[v][sc];[b][sc]sidechaincompress=threshold=0.03:ratio=4:attack=60:release=600[bd];\
   [v][bd]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89[a]" \
  -map "[a]" -ar 48000 mix.wav
ffmpeg -loglevel error -y -i video.mkv -i mix.wav -map 0:v -map 1:a -c:v libx264 -preset slower -tune animation \
  -crf 26 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 128k -shortest "$name.mp4"
# README preview: the staged schematic, the spec table and the four-simulator runs (15 s loop)
ffmpeg -loglevel error -y -ss 92 -t 5 -i "$name.mp4" -ss 125 -t 4 -i "$name.mp4" -ss 166 -t 6 -i "$name.mp4" -filter_complex \
  "[0:v][1:v][2:v]concat=n=3:v=1[c];[c]fps=10,scale=960:-1:flags=lanczos[v]" -map "[v]" \
  -c:v libwebp -lossless 0 -q:v 60 -compression_level 6 -loop 0 "$name.webp"
ls -la "$name.mp4" "$name.webp"
