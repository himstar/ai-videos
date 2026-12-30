"""A thumbnail for YouTube (1280x720) and a cover for reels (1080x1920), drawn on this computer."""
import json, os, subprocess, tempfile
from pathlib import Path
import auth
from config import ROOT, UserError

THEMES = ("dark", "light", "bold")


def make(folder, data, base_url):
    with tempfile.TemporaryDirectory(prefix="thumb-") as tmp:
        tmp = Path(tmp)
        (tmp / "thumb.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        try:
            r = subprocess.run(["node", ROOT / "hf" / "thumb.mjs", base_url, tmp / "thumb.json", tmp / "wide.png", tmp / "reel.png"],
                               capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=90, env={**os.environ, "REEL_KEY": auth.INTERNAL})
            if r.returncode: print("Thumbnail failed:", r.stderr[-800:]); raise UserError("The thumbnail could not be made. Details are in the window where Reel Maker is running.")
            for shape in ("wide", "reel"):   # YouTube takes up to 2 MB, so save as JPEG
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp / f"{shape}.png", "-q:v", "3", folder / f"thumb-{shape}.jpg"], check=True, capture_output=True, timeout=60)
        except (OSError, subprocess.SubprocessError): raise UserError("The thumbnail could not be made. Try again.")
