#!/bin/bash
# Runs a command with the research searches paused:  bash tools/quiet.sh node tools/perf-algs.js
# Only the engine processes of research/engine are paused; they go on when it ends, and in any case
# after 100 s (a separate process sees to it).
P=$(ps -axo pid=,command= | awk '$2 ~ /research\/engine\/stepsearch$/ {print $1}')
if [ -n "$P" ]; then
  nohup bash -c "sleep 100; kill -CONT $(echo $P) 2>/dev/null" > /dev/null 2>&1 &
  trap 'kill -CONT $P 2>/dev/null' EXIT
  trap 'exit 1' INT TERM HUP
  kill -STOP $P; sleep 1
fi
"$@"
