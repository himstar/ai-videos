"""Make every scene drawable: fill a layout's missing lines from the scene's own words, or switch layout."""
import re

NAMES = {"list": "Checklist", "compare": "Wrong vs right", "stat": "Big number", "steps": "Phone screen", "message": "Chat message", "photo": "Screenshot or photo"}
SPLIT = r"[.!?।]+(?=\s|$)|[,;:](?=\s)|\s[–—-]\s"
FIGURE = r"(?:₹|\$)\s?\d+(?:,\d+)*(?:\.\d+)?|\d+(?:,\d+)*(?:\.\d+)?\s?%|\d{2,}(?:,\d+)*"


def phrases(say):
    """Short lines cut out of the voiceover, so nothing new is ever claimed on screen."""
    parts = [p for p in re.split(SPLIT, say) if p.strip()]
    if len(parts) < 2: parts = [x for p in parts for x in re.split(r"\s(?:and then|and|then|और|फिर)\s", p)]
    out = []
    for p in parts:
        p = re.sub(r"^(?:and|then|or|और|फिर)\s+", "", p.strip(), flags=re.I)
        if p and len(p) <= 32: out.append(p[0].upper() + p[1:])
    return out


def fit(scene, photos, number=0):
    """Return (scene, note). The note says what changed, or is None."""
    s = dict(scene); t = s.get("type")
    say, title = str(s.get("say") or ""), str(s.get("title") or "").strip()
    items = [str(x).strip() for x in (s.get("items") or []) if str(x).strip()]
    big = str(s.get("big") or "").strip()
    did, ok = None, True
    if t in ("list", "steps") and len(items) < 2:
        items = (items + [p for p in phrases(say) if p not in items])[:4]
        ok, did = len(items) >= 2, "its lines were filled in from the voiceover"
    elif t == "compare" and len(items) < 2: ok = False
    elif t == "stat" and not (big and items):
        if not big:
            m = re.search(FIGURE, f"{title} {say}")
            big = m[0][:11] if m else ""
        if not items and title: items = [title]
        ok, did = bool(big and items), "the number and label were filled in from the scene's text"
    elif t == "message" and not items:
        items = [title or say[:90]]; ok, did = bool(items[0]), "the message was filled in from the headline"
    elif t == "photo" and not 1 <= int(s.get("photo") or 0) <= photos:
        s["photo"] = 1 if photos else 0; ok, did = bool(photos), "the first photo was chosen"
    if not ok:
        s["type"] = "point"
        return s, f"Scene {number}: the {NAMES[t]} layout had nothing to show, so it uses the Icon layout."
    s["items"], s["big"] = items, big
    return s, f"Scene {number}: {did}." if did else None
