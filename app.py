"""Reel Maker: a small local web app. Run ./start.command, then open http://127.0.0.1:8765"""
import json, re, secrets, shutil, sys, threading, time, traceback, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import config, pages, video, writer
from config import DATA, MODELS, ROOT, UserError, key, save_settings, settings, usage

PORT = 8765
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
TYPES = {"js": "text/javascript; charset=utf-8", "html": "text/html; charset=utf-8", "mp4": "video/mp4", "jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
NEEDS = {"list": 2, "compare": 2, "stat": 1, "steps": 2, "message": 1}  # least number of text items
JOBS, ONE_AT_A_TIME = {}, threading.Lock()


def folder(pid):
    if not re.fullmatch(r"[0-9a-f]{12}", str(pid)) or not (DATA / pid).is_dir(): raise UserError("That project could not be found.")
    return DATA / pid


PAGES = {"/": "web/index.html", "/scene.html": "hf/template.html", "/icons.js": "hf/icons.js", "/gsap.min.js": "hf/node_modules/gsap/dist/gsap.min.js"}


def photos(d): return sorted((p for p in d.glob("photo-*.*")), key=lambda p: int(p.stem.split("-")[1]))


def store(d, stem, data):
    ext = pages.image_kind(data)
    if not ext: raise UserError("Please use a JPG, PNG or WebP image.")
    (d / f"{stem}.{ext}").write_bytes(data); return f"{stem}.{ext}"


def brand():
    s = settings()
    return {"lang": "en", "colors": s["colors"], "brand": {"name": s["brand"]["name"], "site": s["brand"]["site"], "logo": f"/brand/{s['brand']['logo']}" if s["brand"]["logo"] else ""}}


def clean(p, d):
    """Turn whatever the editor sent into a script the renderer can always draw."""
    if p.get("kind") not in writer.KIND or p.get("lang") not in ("en", "hi"): raise UserError("Choose a video type and language.")
    voice = p.get("voice") if video.VOICES.get(p.get("voice"), ("",))[0] == p["lang"] else next(v for v, x in video.VOICES.items() if x[0] == p["lang"])
    names = [x.name for x in photos(d)]; scenes = []
    if not 2 <= len(p.get("scenes") or []) <= 14: raise UserError("A video needs between 2 and 14 scenes.")
    for i, s in enumerate(p["scenes"], 1):
        t = s.get("type"); say = re.sub(r"[<>\[\]{}*#_|]", " ", str(s.get("say", ""))); say = re.sub(r"\s+", " ", say).strip()[:400]
        title = str(s.get("title", "")).strip()[:70]; items = [str(x).strip()[:120] for x in (s.get("items") or []) if str(x).strip()][:5]
        if t not in writer.Scene.model_fields["type"].annotation.__args__: raise UserError(f"Scene {i} has an unknown layout.")
        if not say: raise UserError(f"Scene {i} has no voiceover text.")
        if len(items) < NEEDS.get(t, 0): raise UserError(f"Scene {i} needs {NEEDS[t]} text line{'s' if NEEDS[t] > 1 else ''} for this layout.")
        big = str(s.get("big", "")).strip()[:40]
        if t == "stat" and not big: raise UserError(f"Scene {i} needs a number to show.")
        photo = ""
        if t == "photo":
            n = int(s.get("photo") or 0)
            if not 1 <= n <= len(names): raise UserError(f"Scene {i} needs a photo. Add one or choose another layout.")
            photo = f"/files/{d.name}/{names[n - 1]}"
        if not video.END.search(say): say += "।" if p["lang"] == "hi" else "."
        scenes.append({"type": t, "title": title, "say": say, "icon": s.get("icon") if s.get("icon") in writer.ICONS else "star", "big": big, "items": items, "tap": int(s.get("tap") or 0), "photo": photo})
    if sum(len(s["say"]) for s in scenes) > 1600: raise UserError("The voiceover is too long. Keep videos under about 90 seconds.")
    return {**brand(), "name": str(p.get("name") or "Untitled")[:80], "kind": p["kind"], "lang": p["lang"], "voice": voice, "scenes": scenes}


def run(pid, project, d):
    job = JOBS[pid]
    def progress(step, pct): job.update(step=step, pct=pct)
    with ONE_AT_A_TIME:
        work = d / "work"; shutil.rmtree(work, ignore_errors=True); work.mkdir()
        try:
            video.make(project, work, d / "new.mp4", f"http://127.0.0.1:{PORT}", progress)
            (d / "new.mp4").replace(d / "video.mp4"); (d / "done.json").write_text(json.dumps({"name": project["name"], "kind": project["kind"], "lang": project["lang"], "seconds": project["duration"], "at": time.time()}, ensure_ascii=False), encoding="utf-8")
            job.update(state="done", pct=100, seconds=project["duration"])
        except UserError as e: job.update(state="error", error=str(e))
        except Exception:
            traceback.print_exc(); job.update(state="error", error="The video could not be made. Details are in the window where Reel Maker is running.")
        finally: shutil.rmtree(work, ignore_errors=True)


def state():
    done = []
    for f in sorted(DATA.glob("*/done.json"), key=lambda f: -f.stat().st_mtime)[:12]: done.append({"id": f.parent.name, **json.loads(f.read_text(encoding="utf-8"))})
    s = settings()
    return {"claude": bool(key("ANTHROPIC_API_KEY")), "gemini": bool(key("GEMINI_API_KEY")), "usage": usage(), "settings": s, "look": brand(), "models": list(MODELS),
            "voices": [{"id": k, "lang": v[0], "label": v[1]} for k, v in video.VOICES.items()], "icons": sorted(writer.ICONS), "recent": done}


def post(path, q, body):
    if path == "/api/project": pid = secrets.token_hex(6); (DATA / pid).mkdir(); return {"id": pid}
    if path == "/api/logo":
        s = settings(); s["brand"]["logo"] = store(DATA, f"logo-{secrets.token_hex(3)}", body); save_settings(s); return state()
    if path == "/api/photo":
        d = folder(q.get("id")); n = len(photos(d)) + 1
        if n > 10: raise UserError("Up to 10 photos per video.")
        return {"photo": store(d, f"photo-{n}", body), "count": n}
    p = json.loads(body or b"{}")
    if path == "/api/write":
        d = folder(p.get("id")); text, title, cut = str(p.get("text") or "").strip(), "", False
        if p.get("kind") not in writer.KIND or p.get("lang") not in ("en", "hi"): raise UserError("Choose a video type and language.")
        if p.get("url"):
            if not key("ANTHROPIC_API_KEY"): raise UserError("Claude isn't connected yet. Add your Claude API key, or start with a blank script.")
            r = pages.read(str(p["url"]).strip()); text = r["text"]; title = r["title"]; cut = r["cut"]
            if p.get("page_photo") and r["image"] and not photos(d):
                try: store(d, "photo-1", pages.get(r["image"], 12_000_000)[0])
                except UserError: pass  # the lead photo is optional
        if len(text) < 40: raise UserError("Paste a link, or at least a few sentences of text.")
        cut = cut or len(text) > pages.LIMIT
        out = writer.write(text[:pages.LIMIT], title, p["kind"], p["lang"], min(75, max(15, int(p.get("seconds") or 30))), str(p.get("note") or "")[:500], len(photos(d)))
        return {**out, "photos": [x.name for x in photos(d)], "cut": cut}
    if path == "/api/render":
        d = folder(p.get("id")); project = clean(p, d)
        if JOBS.get(d.name, {}).get("state") == "working": raise UserError("This video is already being made.")
        (d / "script.json").write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
        JOBS[d.name] = {"state": "working", "step": "Waiting for its turn", "pct": 0}
        threading.Thread(target=run, args=(d.name, project, d), daemon=True).start(); return {"ok": True}
    if path == "/api/settings":
        s = settings(); s["brand"].update(name=str(p["name"])[:60] or "Your brand", site=str(p["site"])[:60])
        if len(p["colors"]) != 4 or not all(re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in p["colors"]): raise UserError("Choose four colours.")
        if p["model"] not in MODELS: raise UserError("Unknown model.")
        s.update(colors=p["colors"], model=p["model"], monthly_cap_usd=min(500.0, max(0.0, float(p["cap"])))); save_settings(s); return state()
    raise UserError("Unknown request.")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def reply(self, code, data, kind="application/json"):
        if not isinstance(data, bytes): data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store"); self.send_header("X-Content-Type-Options", "nosniff"); self.end_headers(); self.wfile.write(data)
    def file(self, f, download=None):
        size = f.stat().st_size; a, b = 0, size - 1; m = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range") or "")
        if m and int(m[1]) < size: a, b = int(m[1]), min(int(m[2] or b), b)
        self.send_response(206 if m else 200); self.send_header("Content-Type", TYPES[f.suffix[1:]]); self.send_header("Content-Length", str(b - a + 1)); self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-store"); self.send_header("X-Content-Type-Options", "nosniff")
        if m: self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        if download: self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{urllib.parse.quote(download)}")
        self.end_headers()
        with f.open("rb") as h: h.seek(a); chunk = h.read(b - a + 1)
        self.wfile.write(chunk)
    def handle_one(self, posting):
        u = urllib.parse.urlsplit(self.path); q = dict(urllib.parse.parse_qsl(u.query))
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 15_000_000: self.close_connection = True; return self.reply(413, {"error": "That file is too large (15 MB maximum)."})
            body = self.rfile.read(n) if n else b""
            if self.headers.get("Host") not in HOSTS or (posting and self.headers.get("Origin") not in {f"http://{h}" for h in HOSTS}): return self.reply(403, {"error": "Not allowed."})
            if posting: return self.reply(200, post(u.path, q, body))
            if u.path in PAGES: return self.file(ROOT / PAGES[u.path])
            if u.path == "/api/state": return self.reply(200, state())
            if u.path == "/api/job": return self.reply(200, JOBS.get(q.get("id"), {"state": "none"}))
            m = re.fullmatch(r"/files/([0-9a-f]{12})/(video\.mp4|photo-\d+\.(?:jpg|png|webp))", u.path); b = re.fullmatch(r"/brand/(logo-[0-9a-f]{6}\.(?:jpg|png|webp))", u.path)
            f = DATA / m[1] / m[2] if m else DATA / b[1] if b else None
            if f and f.is_file(): return self.file(f, (re.sub(r'[\\/:*?"<>|]', "", q["name"])[:80] or "video") + ".mp4" if q.get("name") else None)
            self.reply(404, {"error": "Not found."})
        except UserError as e: self.reply(400, {"error": str(e)})
        except (BrokenPipeError, ConnectionResetError): pass
        except Exception: traceback.print_exc(); self.reply(500, {"error": "Something went wrong. Details are in the window where Reel Maker is running."})
    def do_GET(self): self.handle_one(False)
    def do_POST(self): self.handle_one(True)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(request, client_address)


if __name__ == "__main__":
    print(f"Reel Maker is running. Open http://127.0.0.1:{PORT}  (press Ctrl+C to stop)", flush=True)
    try: Server(("127.0.0.1", PORT), Handler).serve_forever()
    except KeyboardInterrupt: sys.exit(0)
