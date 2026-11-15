# source after w.sh: one function per recorded scene. Coordinates are logical (1446x840 output).
glide_to() { p glide "$1" "$2" "${3:-450}"; sleep "$(awk "BEGIN{print ${3:-450}/1000+0.08}")"; }
ck() { glide_to "$1" "$2" "$3"; sleep 0.12; p click; }
pause() { sleep "$1"; }

# Starts recording to /tmp/demo/rec/$1.mkv; stop with recstop.
rec() {
  mkdir -p /tmp/demo/rec
  echo "$(date +%s%3N) rec $1" >> /tmp/demo/events.log
  wf-recorder -f "/tmp/demo/rec/$1.mkv" -c libx264 -p preset=veryfast -p crf=14 -r 30 > "/tmp/demo/rec/$1.log" 2>&1 &
  echo $! > /tmp/demo/rec.pid
  sleep 1.2
}
recstop() { sleep 0.8; kill -INT "$(cat /tmp/demo/rec.pid)"; sleep 1.5; echo "$(date +%s%3N) recstop" >> /tmp/demo/events.log; }

scene_pdk() {   # store PDKs tab -> freepdk45 -> Install -> Use in opamp
  ck 22 199 700; pause 1.2          # Store icon in the left bar
  ck 235 41 500; pause 1.0          # PDKs tab
  ck 200 395 600; pause 1.6         # freepdk45
  ck 506 376 600; pause 0.5         # Install
  pause "${PDK_WAIT:-12}"
  ck 602 173 600; pause 2.5         # Use in opamp
}

sim_prep() {    # before recording: Simulators tab filtered to Licensed (the open list has a tile we do not show)
  ck 158 41 400; pause 0.5; ck 322 119 400; pause 0.8
}

scene_sim() {   # (after sim_prep) Spectre -> SSH card -> Probe -> Save
  ck 200 262 700; pause 1.4         # Spectre
  ck 456 431 600; pause 0.6         # SSH card
  ck 556 497 400; pause 0.3; typ "lab-server"; pause 0.5
  ck 782 497 450; pause 0.3; typ "lab-spectre"; pause 0.6
  ck 638 173 600; pause 2.5         # Probe
  ck 575 173 400; pause 2.2         # Save
}

scene_layout() {  # Layout tab -> Magic -> Probe/Save -> Checks -> Use for DRC; netgen; workspace
  ck 299 41 600; pause 1.0          # Layout tab
  ck 200 262 500; pause 1.2         # Magic
  ck 638 173 500; pause 2.0         # Probe
  ck 575 173 400; pause 1.2         # Save
  ck 531 224 450; pause 1.0         # Checks
  ck 766 303 500; pause 1.5         # Use for DRC
  ck 200 358 600; pause 1.2         # netgen (moved down to row 2 after Magic installed)
  ck 638 173 500; pause 2.0         # Probe
  ck 575 173 400; pause 1.2         # Save
}
