"""Story pictures that need no credit line, from Pexels and Pixabay. Each needs its own free key in .env."""
import hashlib, json, time, urllib.error, urllib.parse, urllib.request
import config
from config import UserError, key

KEYS = {"Pexels": "PEXELS_API_KEY", "Pixabay": "PIXABAY_API_KEY"}
FILES = ("https://images.pexels.com/", "https://pixabay.com/get/", "https://cdn.pixabay.com/")


def connected(): return [name for name, k in KEYS.items() if key(k)]


def _ask(url, headers):
    """One search, remembered for a day, which Pixabay asks for and which spares both free allowances."""
    cache = config.DATA / "stock-cache"; cache.mkdir(exist_ok=True)
    kept = cache / (hashlib.sha256(url.encode()).hexdigest()[:24] + ".json")   # the hash, so no key ends up in a file name
    if kept.exists() and time.time() - kept.stat().st_mtime < 86400: return json.loads(kept.read_text(encoding="utf-8"))
    req = urllib.request.Request(url, headers={"User-Agent": "ReelMaker/1.0", **headers})
    with urllib.request.urlopen(req, timeout=20) as r: answer = json.load(r)
    for old in cache.glob("*.json"):
        if time.time() - old.stat().st_mtime > 86400: old.unlink()
    kept.write_text(json.dumps(answer), encoding="utf-8")
    return answer


def pexels(q, tall, n):
    url = "https://api.pexels.com/v1/search?" + urllib.parse.urlencode({"query": q, "orientation": "portrait" if tall else "landscape", "per_page": n})
    return [{"url": p["src"]["large2x"], "thumb": p["src"]["medium"], "title": p.get("alt") or q, "author": p.get("photographer", ""), "page": p["url"]}
            for p in _ask(url, {"Authorization": key(KEYS["Pexels"])}).get("photos", [])]


def pixabay(q, tall, n):
    url = "https://pixabay.com/api/?" + urllib.parse.urlencode({"key": key(KEYS["Pixabay"]), "q": q[:100], "orientation": "vertical" if tall else "horizontal",
                                                                "safesearch": "true", "per_page": max(3, n)})
    return [{"url": h["largeImageURL"], "thumb": h["webformatURL"], "title": h.get("tags") or q, "author": h.get("user", ""), "page": h["pageURL"]}
            for h in _ask(url, {}).get("hits", [])]


def find(q, tall=True, n=12):
    """Pictures from whichever services are connected. A service that is busy is skipped; a refused key is reported."""
    q = " ".join(str(q or "").split())[:80]; out, refused = [], []
    for name in connected():
        try: hits = {"Pexels": pexels, "Pixabay": pixabay}[name](q, tall, n)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403): refused.append(name)
            continue
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError, TypeError): continue
        out += [{**h, "source": name, "licence": f"{name} licence", "trademark": False} for h in hits if h["url"].startswith(FILES)]
    if refused and not out: raise UserError(f"{' and '.join(refused)} refused the key. Check it in the .env file.")
    return out[:n]
