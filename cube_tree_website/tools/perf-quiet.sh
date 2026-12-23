#!/bin/bash
# tools/perf-algs.js with the research searches paused, so that wall-clock times mean something.
cd "$(dirname "$0")/.." && bash tools/quiet.sh node tools/perf-algs.js "$@"
