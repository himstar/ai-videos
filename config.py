"""Settings, keys and the monthly spending guard."""
import json, os, threading, time
from pathlib import Path

ROOT = Path(__file__).parent
DATA = ROOT / "data"; DATA.mkdir(exist_ok=True)
KEYS = (ROOT / ".env", Path.home() / ".reel-voice.env")  # first match wins
SETTINGS = ROOT / "settings.json"
_lock = threading.Lock()

DEFAULTS = {
    "brand": {"name": "Your brand", "site": "", "logo": ""},
    "colors": ["#14213D", "#E63946", "#FFB703", "#1D7874"],
    "model": "claude-opus-5-6",
    "monthly_cap_usd": 5.0,
}
# USD per million tokens (input, output). Haiku's rate is for prompts under 100k tokens, which ours always are.
MODELS = {
    "claude-opus-5-6": (4.0, 20.0),
    "claude-sonnet-5-6": (2.0, 10.0),
    "claude-haiku-5-5": (0.10, 0.50),
}
VOICE_USD_PER_TOKEN = 18 / 1e6  # Gemini 3.8 Flash TTS audio output from 1 Jan 2027; counted even if your key is on the free tier


class UserError(Exception):
    """A problem we can explain to staff in plain words."""


def key(name):
    if os.environ.get(name): return os.environ[name]
    for f in KEYS:
        if not f.exists(): continue
        for line in f.read_text(encoding="utf-8-sig").splitlines():
            k, _, v = line.partition("=")
            v = v.strip().strip("\"'“”‘’").strip()
            if k.strip().removeprefix("export ").strip() == name and v: return v
    return None


def settings():
    s = json.loads(json.dumps(DEFAULTS))
    if SETTINGS.exists(): s.update(json.loads(SETTINGS.read_text(encoding="utf-8")))
    return s


def save_settings(s): SETTINGS.write_text(json.dumps(s, ensure_ascii=False, indent=2), encoding="utf-8")


def _ledger():
    f = DATA / f"usage-{time.strftime('%Y-%m')}.json"
    return f, (json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"claude_usd": 0, "voice_usd": 0, "scripts": 0, "videos": 0})


def usage(): return _ledger()[1]


def spend(**add):
    with _lock:
        f, u = _ledger()
        for k, v in add.items(): u[k] = round(u.get(k, 0) + v, 6)
        f.write_text(json.dumps(u), encoding="utf-8")


def check_cap():
    u, cap = usage(), settings()["monthly_cap_usd"]
    if u["claude_usd"] + u["voice_usd"] >= cap:
        raise UserError(f"This month's spending limit (${cap:.2f}) has been reached. Raise it in Brand & limits to continue.")
