"""Every picture the team adds is kept here, so it can be used again in any video."""
import hashlib, re, subprocess, tempfile
from pathlib import Path
import config, pages
from config import UserError

NAME = re.compile(r"[0-9a-f]{16}\.(?:jpg|png|webp)")


def normalise(data):
    """(bytes, extension). GIF, AVIF and BMP pictures are turned into PNG; anything else is refused."""
    ext = pages.image_kind(data)
    if ext: return data, ext
    if data[:6] in (b"GIF87a", b"GIF89a") or data[4:12] in (b"ftypavif", b"ftypavis") or data[:2] == b"BM":
        with tempfile.TemporaryDirectory() as tmp:
            src, out = Path(tmp) / "in", Path(tmp) / "out.png"
            src.write_bytes(data)
            subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-frames:v", "1", str(out)], capture_output=True, timeout=30)
            if out.is_file(): return out.read_bytes(), "png"
    raise UserError("Please use a JPG, PNG, WebP or GIF picture.")


def folder():
    d = config.data() / "library"
    if not d.is_dir():
        d.mkdir(parents=True)
        for f in sorted(config.data().glob("*/photo-*.*"), key=lambda f: f.stat().st_mtime):   # pictures from earlier videos, once
            try: _keep(d, f.read_bytes())
            except UserError: pass
    return d


def _keep(d, data):
    data, ext = normalise(data)
    f = d / f"{hashlib.sha256(data).hexdigest()[:16]}.{ext}"   # the same picture added twice is kept once
    if f.exists(): f.touch()
    else: f.write_bytes(data)
    return f.name


def add(data): return _keep(folder(), data)


def entries(): return [f.name for f in sorted(folder().iterdir(), key=lambda f: -f.stat().st_mtime) if NAME.fullmatch(f.name)]


def path(name):
    f = folder() / str(name)
    if not NAME.fullmatch(str(name)) or not f.is_file(): raise UserError("That picture is no longer in the gallery.")
    return f


def remove(name): path(name).unlink()
