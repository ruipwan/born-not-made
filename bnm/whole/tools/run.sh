#!/bin/bash
# run.sh out_prefix 'steps' [w h] [query]
cd ${SITE:-/home/claude/born-not-made}
python3 -m http.server 8812 >/dev/null 2>&1 &
HP=$!
sleep 0.7
timeout 105 python3 /tmp/shoot2.py 8812 "$@"
kill $HP
