#!/bin/zsh
# Double-click to start Reel Maker.
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for t in python3 node ffmpeg; do command -v $t >/dev/null || { echo "Missing: $t. Install it with: brew install python node ffmpeg"; exit 1; }; done
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=19)?0:1)' || { echo "Node.js 22.19 or newer is needed. Run: brew upgrade node"; exit 1; }
[ -f hf/node_modules/hyperframes/package.json ] || (cd hf && npm ci --ignore-scripts --no-audit --no-fund) || { echo "Could not install the video renderer."; exit 1; }
[ -f .env ] || (umask 077; cp .env.example .env)
[ -x .venv/bin/python ] && .venv/bin/python -c "import anthropic" 2>/dev/null || { python3 -m venv --clear .venv && .venv/bin/pip -q install -r requirements.txt; } || exit 1
(sleep 1.5; open http://127.0.0.1:8765) &
exec .venv/bin/python app.py
