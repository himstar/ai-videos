"""Reel Maker: a small local web app. Run ./start.command, then open http://127.0.0.1:8765"""
import hmac, json, os, re, secrets, shutil, sys, threading, time, traceback, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import auth, config, gallery, pages, pictures, video, writer
from fit import fit
from config import DATA, MODELS, ROOT, UserError, key, save_settings, settings, usage

PORT = 8765
HOSTS = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
TYPES = {"js": "text/javascript; charset=utf-8", "html": "text/html; charset=utf-8", "mp4": "video/mp4", "jpg": "image/jpeg", "png": "image/png", "webp": "image/webp", "ttf": "font/ttf"}
# the looks drawn on one sheet (hf/looks.js); the rest are slides
DRAWN = ("blueprint", "sketchnote", "ipad-sketch", "stick-explainer", "halftone-dossier", "hardcore-info", "living-screencast",
         "hologram-hud", "firefly-pointillism", "isometric-picture-book")
LOOKS = {"background": ("paper", "blueprint", "brand", "navy", "light", "sky", "photo"), "style": ("calm", "smooth", "energetic", *DRAWN), "effect": ("lamp", "tools", "unroll", "wear", "none"), "transition": ("fade", "slide", "zoom"),
         "shape": ("reel", "wide"), "logo": ("clear", "auto", "card", "white")}  # first is the default
NEEDS = {"list": 2, "compare": 2, "stat": 1, "steps": 2, "message": 1}  # least number of text items
JOBS, ONE_AT_A_TIME = {}, threading.Lock()


def folder(pid):
    if not re.fullmatch(r"[0-9a-f]{12}", str(pid)) or not (DATA / pid).is_dir(): raise UserError("That project could not be found.")
    return DATA / pid


PAGES = {"/": "web/index.html", "/scene.html": "hf/template.html", "/icons.js": "hf/icons.js", "/wide.js": "hf/wide.js", "/sketch.js": "hf/sketch.js", "/looks.js": "hf/looks.js", "/drawn.js": "hf/drawn.js", "/fonts/Kalam-Regular.ttf": "hf/fonts/Kalam-Regular.ttf", "/fonts/Kalam-Bold.ttf": "hf/fonts/Kalam-Bold.ttf", "/fonts/Parkinsans.ttf": "hf/fonts/Parkinsans.ttf", "/gsap.min.js": "hf/node_modules/gsap/dist/gsap.min.js"}


def photos(d): return sorted((p for p in d.glob("photo-*.*")), key=lambda p: int(p.stem.split("-")[1]))


def store(d, stem, data):
    data, ext = gallery.normalise(data)
    (d / f"{stem}.{ext}").write_bytes(data); return f"{stem}.{ext}"


def into_project(d, data):
    """(file name, its number, whether it was new). The same picture is only copied into a video once."""
    data, ext = gallery.normalise(data)
    have = photos(d)
    for n, f in enumerate(have, 1):
        if f.stat().st_size == len(data) and f.read_bytes() == data: return f.name, n, False
    return store(d, f"photo-{len(have) + 1}", data), len(have) + 1, True


def add_picture(d, data):
    """Keep a picture in the gallery and give it to this video."""
    gallery.add(data)
    name, n, _ = into_project(d, data)
    return {"photo": name, "count": n, "card": pictures.card(d / name), "bare": pictures.cutout(d / name)}


def brand():
    s = settings()
    return {"lang": "en", "colors": s["colors"], "brand": {"name": s["brand"]["name"], "site": s["brand"]["site"], "logo": f"/brand/{s['brand']['logo']}" if s["brand"]["logo"] else "",
                                                     "backdrop": f"/brand/{s['brand']['backdrop']}" if s["brand"].get("backdrop") else ""}}


def drawing(shapes):
    """A scene's drawing, with anything the renderer couldn't place taken out."""
    out = []
    for a in shapes if isinstance(shapes, list) else []:
        if len(out) == 14 or not isinstance(a, dict) or a.get("kind") not in writer.SHAPES: continue
        try: x, y, w, h = (int(a.get(k) or 0) for k in ("x", "y", "w", "h"))
        except (TypeError, ValueError): continue
        x, y, w = (min(100, max(0, v)) for v in (x, y, w)); h = min(270 if a["kind"] == "door" else 100, max(0, h))
        if a["kind"] in ("box", "circle", "stairs", "text"): w, h = max(4, min(w, 100 - x)), max(4, min(h, 100 - y))
        out.append({"kind": a["kind"], "x": x, "y": y, "w": w, "h": h, "tone": a.get("tone") if a.get("tone") in writer.TONES else "plain",
                    **{k: str(a.get(k) or "").strip()[:n] for k, n in (("label", 24), ("note", 24), ("cue", 40))}})
    return out


def art(a):
    """The hand-drawn picture chosen for a scene in the drawn looks."""
    a = a if isinstance(a, dict) else {}
    labels = a.get("labels") if isinstance(a.get("labels"), list) else []
    return {"piece": a.get("piece") if a.get("piece") in writer.PIECES else "none", "labels": [str(x).strip()[:44] for x in labels[:4]],
            "cue": str(a.get("cue") or "").strip()[:40], "stamp": str(a.get("stamp") or "").strip()[:14]}


def clean(p, d):
    """Turn whatever the editor sent into a script the renderer can always draw."""
    if p.get("kind") not in writer.KIND or p.get("lang") not in ("en", "hi"): raise UserError("Choose a video type and language.")
    voice = p.get("voice") if video.voices().get(p.get("voice"), ("",))[0] == p["lang"] else next(v for v, x in video.voices().items() if x[0] == p["lang"])
    names = [x.name for x in photos(d)]; scenes = []
    wide = p.get("shape") == "wide"; most, letters = (32, 3600) if wide else (14, 1600)
    if not 2 <= len(p.get("scenes") or []) <= most: raise UserError(f"This video needs between 2 and {most} scenes.")
    for i, s in enumerate(p["scenes"], 1):
        t = s.get("type"); say = re.sub(r"[<>\[\]{}*#_|]", " ", str(s.get("say", ""))); say = re.sub(r"\s+", " ", say).strip()[:400]
        title = str(s.get("title", "")).strip()[:70]; items = [str(x).strip()[:120] for x in (s.get("items") or []) if str(x).strip()][:5]
        if t not in writer.Scene.model_fields["type"].annotation.__args__: raise UserError(f"Scene {i} has an unknown layout.")
        if not say: raise UserError(f"Scene {i} has no voiceover text.")
        if len(items) < NEEDS.get(t, 0): raise UserError(f"Scene {i} needs {NEEDS[t]} text line{'s' if NEEDS[t] > 1 else ''} for this layout.")
        big = str(s.get("big", "")).strip()[:40]
        if t == "stat" and not big: raise UserError(f"Scene {i} needs a number to show.")
        photo, card, pic, used = "", False, "", None
        n = int(s.get("pic") or 0)
        if t != "photo" and 1 <= n <= len(names): used = d / names[n - 1]; pic = f"/files/{d.name}/{used.name}"
        x, y = (min(100, max(0, int(s.get(k) or 0))) for k in ("focus_x", "focus_y"))
        focus = None
        if t == "photo":
            n = int(s.get("photo") or 0)
            if not 1 <= n <= len(names): raise UserError(f"Scene {i} needs a picture. Choose one or use another layout.")
            used = d / names[n - 1]; photo = f"/files/{d.name}/{used.name}"
            if x or y:   # the area to frame: centre, then size, all in percent of the picture
                focus = [x, y, min(100, max(4, int(s.get("focus_w") or 26))), min(100, max(3, int(s.get("focus_h") or 10)))]
            card = bool(focus) or pictures.card(used)
        bare = bool(used) and not s.get("plate") and pictures.cutout(used)
        mark = "oval" if s.get("mark") == "oval" else "box"
        zoom = min(4.0, max(0.0, float(s.get("zoom") or 0)))
        if not video.END.search(say): say += "।" if p["lang"] == "hi" else "."
        scenes.append({"type": t, "title": title, "say": say, "icon": s.get("icon") if s.get("icon") in writer.ICONS else "star", "big": big, "items": items, "tap": int(s.get("tap") or 0), "photo": photo, "card": card, "pic": pic, "focus": focus, "bare": bare, "mark": mark, "zoom": zoom, "shapes": drawing(s.get("shapes")) if t in ("hook", "point") else [], "art": art(s.get("art") if t in ("hook", "point") else None)})
    if sum(len(s["say"]) for s in scenes) > letters: raise UserError(f"The voiceover is too long. Keep this video under about {'4 minutes' if wide else '90 seconds'}.")
    return {**brand(), "name": str(p.get("name") or "Untitled")[:80], "kind": p["kind"], "lang": p["lang"], "voice": voice, "scenes": scenes,
            **{k: p.get(k) if p.get(k) in v else v[0] for k, v in LOOKS.items()}}


def article_pictures(d, page, link, limit=20):
    """Save the article's pictures. Icons, avatars and tracking dots are too small to keep."""
    near, stop = {}, time.time() + 60
    listed = page["pictures"] or ([{"url": page["image"], "near": ""}] if page["image"] else [])
    for p in listed:
        if len(near) == limit or time.time() > stop: break
        try: name, _, new = into_project(d, pages.get(p["url"], 12_000_000, referer=link)[0])
        except UserError: continue   # one missing picture shouldn't stop the script
        s = pictures.size(d / name)
        if s and (s[0] < 200 or s[1] < 80 or s[0] * s[1] < 40_000):
            if new: (d / name).unlink()
        else: near[name] = p["near"]; gallery.add((d / name).read_bytes())
    return near


def illustrate(d, scenes, limit=3):
    """Add free pictures to the scenes that ask for one. Returns what was added, for the editor to show."""
    added, used, stop = [], {}, time.time() + 30
    for i, s in enumerate(scenes, 1):
        if s["type"] not in ("hook", "point") or s.get("shapes") or not s.get("picture") or time.time() > stop: continue
        try:
            hit = pictures.best(s["picture"])
            if not hit: continue
            if hit["url"] not in used:
                if len(used) == limit: continue
                used[hit["url"]] = add_picture(d, pictures.fetch(hit["url"]))["count"]
                added.append({**hit, "scene": i})
            s["pic"] = used[hit["url"]]
        except UserError: break  # pictures are a bonus, never a reason to lose the script
    return added


def looked_at(files, ours, near, names):
    """What Claude is shown. Fewer pictures are sent larger, so small labels on a screenshot stay readable."""
    seen, total, edge = [], 0, 1568 if len(files) <= 12 else 1100
    for x in files:
        data = pictures.small(x, edge); total += len(data or b"")
        if total > 18_000_000: break   # the most one request can safely carry
        seen.append({"ours": x.name in ours, "name": str(names.get(x.name) or "")[:80], "near": near.get(x.name, ""), "data": data})
    return seen


def picture_notes(out, seen, ours, names):
    """Tell staff what happened to their screenshots, and which steps still need one."""
    shown = {s["photo"] for s in out["scenes"] if s["type"] == "photo"} | {s.get("pic") for s in out["scenes"] if s["type"] != "photo"}
    why = {p["n"]: p["why"] for p in out.get("pictures") or []}
    mine = [n for n, x in enumerate(seen, 1) if x["ours"]]
    notes = [f"Used {sum(n in shown for n in mine)} of your {len(mine)} pictures."] if mine else []
    notes += [f"Left out {seen[n - 1]['name'] or f'picture {n}'}: {why.get(n) or 'not needed for this script'}" for n in mine if n not in shown][:8]
    if seen and out.get("missing"): notes.append("No picture yet for: " + "; ".join(out["missing"][:6]))
    return notes


def run(pid, project, d):
    job = JOBS[pid]
    def progress(step, pct): job.update(step=step, pct=pct)
    with ONE_AT_A_TIME:
        work = d / "work"; shutil.rmtree(work, ignore_errors=True); work.mkdir()
        try:
            video.make(project, work, d / "new.mp4", f"http://127.0.0.1:{PORT}", progress)
            (d / "new.mp4").replace(d / "video.mp4"); (d / "done.json").write_text(json.dumps({"name": project["name"], "kind": project["kind"], "lang": project["lang"], "shape": project["shape"], "seconds": project["duration"], "at": time.time()}, ensure_ascii=False), encoding="utf-8")
            job.update(state="done", pct=100, seconds=project["duration"])
        except UserError as e: job.update(state="error", error=str(e))
        except Exception:
            traceback.print_exc(); job.update(state="error", error="The video could not be made. Details are in the window where Reel Maker is running.")
        finally: shutil.rmtree(work, ignore_errors=True)


def code():
    """The program files as they are on disk now. An update changes them while this process still runs the old ones."""
    return sorted((f.name, f.stat().st_mtime_ns) for f in ROOT.glob("*.py"))


STARTED = code()


def state():
    done = []
    for f in sorted(DATA.glob("*/done.json"), key=lambda f: -f.stat().st_mtime)[:12]: done.append({"id": f.parent.name, **json.loads(f.read_text(encoding="utf-8"))})
    s = settings()
    return {"stale": code() != STARTED, "login": bool(auth.TOKEN), "claude": bool(key("ANTHROPIC_API_KEY")), "gemini": bool(key("GEMINI_API_KEY")), "usage": usage(), "settings": s, "look": brand(), "models": list(MODELS),
            "voices": [{"id": k, "lang": v[0], "label": v[1]} for k, v in video.voices().items()], "chirp": {"on": bool(key(video.CHIRP_KEY)), "limit": video.CHIRP_STOP}, "icons": sorted(writer.ICONS), "recent": done}


def post(path, q, body):
    if path == "/api/project": pid = secrets.token_hex(6); (DATA / pid).mkdir(); return {"id": pid}
    if path == "/api/logo":
        s = settings(); s["brand"]["logo"] = store(DATA, f"logo-{secrets.token_hex(3)}", body); save_settings(s); return state()
    if path == "/api/backdrop":
        s = settings(); s["brand"]["backdrop"] = store(DATA, f"backdrop-{secrets.token_hex(3)}", body); save_settings(s); return state()
    if path == "/api/photo":
        return add_picture(folder(q.get("id")), body)
    if path == "/api/library":
        return {"file": gallery.add(body)}
    p = json.loads(body or b"{}")
    if path == "/api/write":
        d = folder(p.get("id")); text, title, cut = str(p.get("text") or "").strip(), "", False
        if p.get("kind") not in writer.KIND or p.get("lang") not in ("en", "hi"): raise UserError("Choose a video type and language.")
        near, notes = {}, []
        ours = {x.name for x in photos(d)}   # anything here now was uploaded; the link's pictures come after
        names = p.get("names") if isinstance(p.get("names"), dict) else {}
        link = str(p.get("url") or "").strip()
        if link:
            if not key("ANTHROPIC_API_KEY"): raise UserError("Claude isn't connected yet. Add your Claude API key, or start with a blank script.")
            try:
                page = pages.read(link); title = page["title"]
                if not text: text, cut = page["text"], page["cut"]   # pasted text wins; the link still gives its pictures
                if p.get("page_photo"):
                    near = article_pictures(d, page, link)
                    notes.append(f"Took {len(near)} picture{'s' if len(near) != 1 else ''} from the link." if near else
                                 "No pictures could be taken from that link. Add screenshots with Add picture on a scene.")
            except UserError as e:
                if not text: raise
                notes.append(f"The link could not be read, so only your text was used. {e}")
        topic = not link and not ours and len(text) < 400
        if not link and not ours and len(text) < 10: raise UserError("Paste a link, some text or screenshots, or type a topic.")
        cut = cut or len(text) > pages.LIMIT
        shape = "wide" if p.get("shape") == "wide" else "reel"
        seen = looked_at(photos(d)[:40], ours, near, names)   # each picture Claude looks at adds to the cost
        if len(photos(d)) > len(seen): notes.append(f"Claude looked at the first {len(seen)} pictures. Choose any of the others yourself.")
        seconds = min(200 if shape == "wide" else 75, max(15, int(p.get("seconds") or 30)))
        if topic:
            notes.append("You gave only a topic, so Claude added details from its own knowledge. Check every figure before publishing.")
            if seconds < 45: notes.append("Choose 45s or 60s next time: a topic like this has more to say than a short video can hold.")
        source = text[:pages.LIMIT] or "No text was given. The uploaded screenshots are the source."
        out = writer.write(source, title, p["kind"], p["lang"], seconds, shape, str(p.get("note") or "")[:500], seen, topic)
        out["scenes"] = [fit(s, len(photos(d)), i)[0] for i, s in enumerate(out["scenes"], 1)]
        notes += picture_notes(out, seen, ours, names)
        found = []
        if p.get("find_picture"): found = illustrate(d, out["scenes"])
        return {**out, "photos": [x.name for x in photos(d)], "cards": [x.name for x in photos(d) if pictures.card(x)],
                "bares": [x.name for x in photos(d) if pictures.cutout(x)], "found": found, "cut": cut, "notes": notes}
    if path == "/api/fit":
        return {"scene": fit(p["scene"], int(p.get("photos") or 0))[0]}
    if path == "/api/images":
        return {"results": pictures.search(p.get("q"))}
    if path == "/api/image":
        return add_picture(folder(p.get("id")), pictures.fetch(p.get("url")))
    if path == "/api/library/use":
        return add_picture(folder(p.get("id")), gallery.path(p.get("file")).read_bytes())
    if path == "/api/library/delete":
        gallery.remove(p.get("file")); return {"pictures": gallery.entries()}
    if path == "/api/render":
        d = folder(p.get("id"))
        fitted = [fit(s, len(photos(d)), i) for i, s in enumerate(p.get("scenes") or [], 1)]
        p["scenes"] = [s for s, _ in fitted]; project = clean(p, d)
        if JOBS.get(d.name, {}).get("state") == "working": raise UserError("This video is already being made.")
        (d / "script.json").write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
        JOBS[d.name] = {"state": "working", "step": "Waiting for its turn", "pct": 0}
        threading.Thread(target=run, args=(d.name, project, d), daemon=True).start()
        return {"ok": True, "scenes": p["scenes"], "notes": [note for _, note in fitted if note]}
    if path == "/api/settings":
        s = settings(); s["brand"].update(name=str(p["name"])[:60] or "Your brand", site=str(p["site"])[:60])
        if len(p["colors"]) != 4 or not all(re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in p["colors"]): raise UserError("Choose four colours.")
        if p["model"] not in MODELS: raise UserError("Unknown model.")
        s.update(colors=p["colors"], model=p["model"], monthly_cap_usd=min(500.0, max(0.0, float(p["cap"])))); save_settings(s); return state()
    raise UserError("Unknown request.")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 60   # a device that stops sending doesn't hold a connection open
    def log_message(self, *a): pass
    def end_headers(self):
        picture = re.match(r"/(library/|files/[0-9a-f]{12}/photo-)", self.path)   # these never change, so the editor needn't fetch them again
        for k, v in (("Cache-Control", "private, max-age=3600" if picture else "no-store"), ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "SAMEORIGIN"), ("Referrer-Policy", "same-origin")): self.send_header(k, v)
        super().end_headers()
    def reply(self, code, data, kind="application/json"):
        if not isinstance(data, bytes): data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def redirect(self, to, cookie=None):
        self.send_response(303); self.send_header("Location", to); self.send_header("Content-Length", "0")
        if cookie: self.send_header("Set-Cookie", cookie)
        self.end_headers()
    def login(self, u, posting):
        if not posting:
            said = {"e=wrong": "That token isn't right.", "e=wait": "Too many wrong tries. Wait ten minutes, then try again."}.get(u.query)
            page = (ROOT / "web" / "login.html").read_bytes().replace(b"<!--message-->", f'<p class="bad" role="alert">{said}</p>'.encode() if said else b"")
            return self.reply(200, page, TYPES["html"])
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n <= 2000: self.close_connection = True; return self.redirect("/login")
        given = dict(urllib.parse.parse_qsl(self.rfile.read(n).decode("utf-8", "replace"))).get("token", "")
        who = self.client_address[0]
        # through a Cloudflare tunnel every visitor arrives from this computer, so count them by their real address
        if who == "127.0.0.1": who = self.headers.get("Cf-Connecting-Ip") or who
        result = auth.attempt(who, given)
        print(f"Sign-in from {who}: " + {"ok": "accepted", "wrong": "wrong token", "wait": "locked after too many wrong tries"}[result], flush=True)
        if result != "ok": return self.redirect(f"/login?e={result}")
        return self.redirect("/", auth.session(self.headers.get("X-Forwarded-Proto") == "https"))
    def file(self, f, download=None):
        size = f.stat().st_size; a, b = 0, size - 1; m = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range") or "")
        if m and int(m[1]) < size: a, b = int(m[1]), min(int(m[2] or b), b)
        self.send_response(206 if m else 200); self.send_header("Content-Type", TYPES[f.suffix[1:]]); self.send_header("Content-Length", str(b - a + 1)); self.send_header("Accept-Ranges", "bytes")
        if m: self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        if download: self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{urllib.parse.quote(download)}")
        self.end_headers()
        with f.open("rb") as h: h.seek(a); chunk = h.read(b - a + 1)
        self.wfile.write(chunk)
    def handle_one(self, posting):
        u = urllib.parse.urlsplit(self.path); q = dict(urllib.parse.parse_qsl(u.query))
        try:
            host = self.headers.get("Host") or ""
            # without a login wall only this computer's own address is accepted; a form or script must come from our own page
            if (not auth.TOKEN and host not in HOSTS) or (posting and self.headers.get("Origin") not in (f"http://{host}", f"https://{host}")):
                self.close_connection = True; return self.reply(403, {"error": "Not allowed."})
            if auth.TOKEN:
                if u.path == "/login": return self.login(u, posting)
                renderer = not posting and u.path.startswith(("/files/", "/brand/")) and hmac.compare_digest((self.headers.get("X-Reel-Key") or "").encode(), auth.INTERNAL.encode())
                if not renderer and not auth.signed_in(self.headers.get("Cookie")):
                    self.close_connection = True   # nothing is read from someone who hasn't signed in
                    if posting or u.path.startswith("/api/"): return self.reply(401, {"error": "Please sign in again."})
                    return self.redirect("/login")
                if posting and u.path == "/logout": self.close_connection = True; return self.redirect("/login", auth.signed_out())
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 <= n <= 15_000_000: self.close_connection = True; return self.reply(413, {"error": "That file is too large (15 MB maximum)."})
            body = self.rfile.read(n) if n else b""
            if posting: return self.reply(200, post(u.path, q, body))
            if u.path in PAGES: return self.file(ROOT / PAGES[u.path])
            if u.path == "/api/state": return self.reply(200, state())
            if u.path == "/api/library": return self.reply(200, {"pictures": gallery.entries()})
            if u.path.startswith("/library/"): return self.file(gallery.path(u.path[len("/library/"):]))
            if u.path == "/api/job": return self.reply(200, JOBS.get(q.get("id"), {"state": "none"}))
            m = re.fullmatch(r"/files/([0-9a-f]{12})/(video\.mp4|photo-\d+\.(?:jpg|png|webp))", u.path); b = re.fullmatch(r"/brand/((?:logo|backdrop)-[0-9a-f]{6}\.(?:jpg|png|webp))", u.path)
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
    # Windows would let a second copy share the port, and the old one would go on answering
    allow_reuse_address = os.name != "nt"
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(request, client_address)


if __name__ == "__main__":
    if auth.TOKEN and len(auth.TOKEN) < auth.SHORTEST:
        sys.exit(f"APP_TOKEN in .env is too short. Use at least {auth.SHORTEST} characters, or leave it empty to use Reel Maker on this computer only.")
    host = auth.address()
    try: server = Server((host, PORT), Handler)
    except OSError: sys.exit(f"Reel Maker is already running, or another program uses port {PORT}. Close the other Reel Maker window, then start it again.")
    print(f"Reel Maker is running. Open http://127.0.0.1:{PORT}  (press Ctrl+C to stop)")
    if host == "0.0.0.0" and auth.network_ip(): print(f"Staff on your network: http://{auth.network_ip()}:{PORT}")
    print("Sign-in with APP_TOKEN is on." if auth.TOKEN else "No APP_TOKEN in .env, so only this computer can open it.", flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: sys.exit(0)
