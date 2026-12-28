#!/bin/zsh
# Double-click to start Reel Maker.
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for t in python3 node ffmpeg; do command -v $t >/dev/null || { echo "Missing: $t. Install it with: brew install python node ffmpeg"; exit 1; }; done
[ -f .env ] || (umask 077; cp .env.example .env)
[ -x .venv/bin/python ] && .venv/bin/python -c "import anthropic" 2>/dev/null || { python3 -m venv --clear .venv && .venv/bin/pip -q install -r requirements.txt; } || exit 1
(sleep 1.5; open http://127.0.0.1:8765) &
exec .venv/bin/python app.py
