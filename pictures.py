"""Free pictures from Wikimedia Commons: public domain and CC0 only, so no credit line is needed."""
import json, re, subprocess, time, urllib.parse
import pages, stock
from config import UserError

API = "https://commons.wikimedia.org/w/api.php"
FILES = ("https://upload.wikimedia.org/", "https://thumb.wikimedia.org/")


def ask(params, waits):
    query = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": "2", "prop": "imageinfo",
                                    "iiprop": "url|mime|extmetadata", "iiurlwidth": "960", **params})
    for wait in waits:
        time.sleep(wait)
        try: answer = json.loads(pages.get(f"{API}?{query}", 4_000_000)[0])
        except (UserError, ValueError): continue
        if "error" not in answer: return answer.get("query", {}).get("pages", [])
    return None


def free(found):
    """Keep only pictures that need no credit line, and say which ones are trademarks."""
    out = []
    for p in sorted(found, key=lambda p: p.get("index", 0)):
        i = (p.get("imageinfo") or [{}])[0]; meta = i.get("extmetadata") or {}
        value = lambda k: str((meta.get(k) or {}).get("value", ""))
        licence, url = value("LicenseShortName"), i.get("thumburl", "")
        if re.match(r"File:EFTA\d", p["title"]): continue   # court and investigation releases, never wanted in a business video
        if not re.search(r"public domain|^cc0|^pd\b", licence, re.I) or value("AttributionRequired") == "true": continue
        if i.get("mime") not in ("image/png", "image/jpeg", "image/svg+xml", "image/webp") or not url.startswith(FILES): continue
        out.append({"title": re.sub(r"^File:|\.\w+$", "", p["title"]), "url": url, "licence": licence, "trademark": "trademark" in value("Restrictions").lower(),
                    "drawing": i.get("mime") == "image/svg+xml"})
    return out


def by_name(start):
    """Files whose name begins with these words. None if Wikimedia didn't answer."""
    return ask({"generator": "allimages", "gaiprefix": start[0].upper() + start[1:], "gailimit": "100"}, (0, 3))


def official(name):
    """The product's own logo: a file called exactly that, newest year first."""
    squash = lambda s: re.sub(r"[\W_]", "", s).lower()
    if len(squash(name)) < 3: return []
    hits = []
    for start in (f"{name} logo", f"{name}-logo"):
        for r in free(by_name(start) or []):
            m = re.fullmatch(squash(name) + r"logo((?:19|20)\d\d)?", squash(r["title"]))
            if m: hits.append((int(m[1] or 0), r))
    return [r for _, r in sorted(hits, key=lambda h: -h[0])]


def search(q, limit=12):
    q = " ".join(str(q or "").split())[:60]
    if len(q) < 2: raise UserError("Type what the picture should show, such as server room.")
    name = re.sub(r"\s+(logo|icon)s?$", "", q, flags=re.I)
    logo = bool(re.search(r"\blogos?\b", q, re.I))
    first = official(name) if logo else []
    found = ask({"generator": "search", "gsrsearch": q, "gsrnamespace": "6", "gsrlimit": "50"}, (0, 2))
    if found is None:   # their search is sometimes "too busy"; listing files by name still works
        found = by_name(name)
        if found is None and not first: raise UserError("Wikimedia Commons is busy just now. Try again in a minute, or add your own picture.")
        found = [p for p in found or [] if not logo or "logo" in p["title"].lower()]
    seen, out = set(), []
    flat = lambda s: re.sub(r"[\W_]", "", s).lower()
    rest = [r for r in free(found) if not logo or flat(name) in flat(r["title"])]   # "cPanel logo" shouldn't list solar panels
    for r in first + rest:
        if r["url"] not in seen: seen.add(r["url"]); out.append(r)
    return out[:limit]


# words a file name may add around its subject and still be a plain picture of it
FILLER = r"icon|clip|art|illustration|symbol|svg|vector|flat|simple|colou?red|colou?r|black|white|blue|green|red|orange|drawing|logo|wordmark|official|new"


def best(query):
    """The picture to add without being asked, or None. Strict, because a wrong picture is worse than an icon:
    a product's own logo, or a drawing whose file name is just the subject. Never a photo."""
    words = re.findall(r"\w+", str(query or "").lower())
    if not words: return None
    logo = words[-1] == "logo" and len(words) > 1
    subject = words[:-1] if logo else words
    if logo:
        hit = next(iter(official(" ".join(str(query).split()[:-1]))), None)
        if hit: return hit
    found = ask({"generator": "search", "gsrsearch": f"{query} filetype:drawing", "gsrnamespace": "6", "gsrlimit": "50"}, (0, 2))
    if found is None: found = by_name(" ".join(subject))
    if found is None: raise UserError("Wikimedia Commons is busy just now.")
    for r in free(found):
        if not r["drawing"]: continue
        rest = re.sub(r"\(.*?\)", " ", r["title"].lower())
        for w in subject: rest, n = re.subn(rf"{re.escape(w)}s?", " ", rest, count=1); rest = rest if n else "missing"
        if not re.sub(rf"{FILLER}|[\W\d_]", "", rest): return r
    return None


def fetch(url):
    if not str(url).startswith(FILES + stock.FILES): raise UserError("Pictures can only be added from the free picture search.")
    return pages.get(url, 12_000_000)[0]


def size(path):
    """(width, height, pixel format), or None if ffprobe can't read it."""
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,pix_fmt", "-of", "csv=p=0", str(path)],
                           capture_output=True, text=True, timeout=20)
        w, h, fmt = r.stdout.strip().split(",")[:3]
        return int(w), int(h), fmt
    except (OSError, ValueError, subprocess.SubprocessError): return None


ALPHA = ("rgba", "bgra", "argb", "abgr", "ya", "pal", "yuva", "gbrap")


def cutout(path):
    """True for a picture with a see-through background, such as a logo. It is shown as it is, with nothing behind it.
    Screenshots that carry an alpha channel but are solid don't count."""
    s = size(path)
    if not s or not s[2].startswith(ALPHA): return False
    try:
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", "format=rgba,alphaextract,scale=128:128:flags=neighbor",
                            "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True, timeout=30)
    except (OSError, subprocess.SubprocessError): return False
    return sum(v < 200 for v in r.stdout) > len(r.stdout) * .03


def card(path):
    """Wide or see-through pictures are shown whole on a card; tall photos fill the screen."""
    s = size(path)
    return bool(s) and (s[0] > s[1] * 1.05 or s[2].startswith(ALPHA))


def small(path, edge=1100):
    """A smaller PNG copy for Claude to look at, which keeps the cost down."""
    try:
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"scale='min({edge},iw)':'min({edge},ih)':force_original_aspect_ratio=decrease",
                            "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True, timeout=30)
        return r.stdout or None
    except (OSError, subprocess.SubprocessError): return None
