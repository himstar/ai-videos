"""The creator panel: channel profiles for story and information videos. Nothing here carries the business's name or logo."""
import functools, json, os, re, secrets, threading
import config
from config import UserError

PLATFORMS = ("instagram", "youtube")
# id: (label, look it up on the web?, how the closing starts in English, in Hindi, care the writer must take)
CATEGORIES = {
    "science": ("Science", True, "For more science", "ऐसी और साइंस की बातों के लिए", ""),
    "tech": ("Technology", True, "For more tech", "ऐसी और टेक की बातों के लिए", ""),
    "health": ("Health and wellness", True, "For more health tips", "ऐसी और सेहत की बातों के लिए",
               "Give general information only, never a diagnosis, dose or cure, and never speak as a doctor or other expert."),
    "religion": ("Religion and festivals", True, "For more stories like this", "ऐसी और धार्मिक कथाओं के लिए",
                 "Retell respectfully in your own words. Present belief and legend as belief and legend, not as proven fact, name the text or tradition it comes from, and never compare or criticise religions."),
    "stories": ("Stories", False, "For more stories", "ऐसी और कहानियों के लिए",
                "Unless the source says it happened, make clear it is a story. Write a new one or retell an old folk tale in your own words; never retell a modern author's, film's or show's story."),
    "motivation": ("Motivation", False, "For more motivation", "ऐसी और प्रेरणादायक बातों के लिए", "Never put a made-up quote in a real person's mouth."),
    "history": ("History", True, "For more history", "ऐसी और इतिहास की बातों के लिए", "Say when something is a legend or historians disagree."),
    "home": ("Home and design", True, "For more home ideas", "ऐसे और होम आइडिया के लिए", "Sizes and costs are typical examples, not rules. Say when local building rules differ."),
    "food": ("Food and kitchen", True, "For more kitchen tips", "ऐसी और रसोई की बातों के लिए", "Never claim a food cures or prevents an illness."),
    "travel": ("Travel and places", True, "For more places", "ऐसी और घूमने की जगहों के लिए", "Timings, prices and entry rules change, so say to check them before going."),
    "career": ("Study and career", True, "For more career tips", "ऐसी और करियर की बातों के लिए", "Never promise a job, rank, result or income."),
    "nature": ("Nature and animals", True, "For more about nature", "ऐसी और प्रकृति की बातों के लिए", ""),
    "habits": ("Everyday psychology", False, "For more like this", "ऐसी और काम की बातों के लिए", "Present it as general observation, not therapy or diagnosis, and never invent a study or a statistic."),
    "money": ("Money basics", True, "For more money basics", "ऐसी और पैसों की बातों के लिए", "General education only: no advice to buy or sell anything and no promised returns."),
}


def channels(): return config.creator_settings()["channels"]


def get(cid):
    for c in channels():
        if c["id"] == cid: return c
    raise UserError("Add a channel first, then choose it.")


_lock = threading.Lock()


def one_at_a_time(f):
    """Two people saving at the same moment must not undo each other's change."""
    @functools.wraps(f)
    def run(*a):
        with _lock: return f(*a)
    return run


def _write(s):
    config.CREATOR_SETTINGS.parent.mkdir(exist_ok=True)
    new = config.CREATOR_SETTINGS.with_suffix(".new")   # written beside it, then swapped in, so nobody reads half a file
    new.write_text(json.dumps(s, ensure_ascii=False, indent=2), encoding="utf-8"); os.replace(new, config.CREATOR_SETTINGS)


@one_at_a_time
def save(p):
    name = str(p.get("name") or "").strip()[:40]
    handle = re.sub(r"[^\w.\-\u0900-\u097F]", "", str(p.get("handle") or "").strip().split("/")[-1])[:30]
    if not name or not handle: raise UserError("Give the channel a name and its Instagram or YouTube ID.")
    if p.get("category") not in CATEGORIES or p.get("platform") not in PLATFORMS or p.get("lang") not in ("en", "hi"): raise UserError("Choose a platform, category and language.")
    s = config.creator_settings()
    c = {"id": p.get("id") if any(x["id"] == p.get("id") for x in s["channels"]) else secrets.token_hex(4), "name": name, "handle": handle,
         **{k: p[k] for k in ("platform", "category", "lang")}, **{k: str(p.get(k) or "").strip()[:n] for k, n in (("ending", 160), ("voice", 40), ("style", 30))}}
    s["channels"] = [x for x in s["channels"] if x["id"] != c["id"]] + [c]; _write(s); return c


@one_at_a_time
def remove(cid):
    s = config.creator_settings(); s["channels"] = [x for x in s["channels"] if x["id"] != cid]; _write(s)


@one_at_a_time
def set_cap(value):
    s = config.creator_settings(); s["monthly_cap_usd"] = min(500.0, max(0.0, float(value))); _write(s)


def look(c):
    """What the video page shows in place of a business: the channel's name and ID, and no logo."""
    return {"lang": "en", "colors": config.DEFAULTS["colors"],
            "brand": {"name": c["name"] if c else "", "site": "@" + c["handle"] if c else "", "logo": "", "backdrop": ""}}


def closing(c, lang):
    """The last scene: follow or subscribe, by name."""
    youtube = c["platform"] == "youtube"
    spoken = re.sub(r"[_.\-]+", " ", c["handle"]).strip()   # a voice can't read underscores
    _, _, en, hi, _ = CATEGORIES[c["category"]]
    if lang == "hi":
        say = f"{hi} {'सब्सक्राइब' if youtube else 'फ़ॉलो'} करें, {spoken}।"
        title, big = "अच्छा लगा?", "सब्सक्राइब करें" if youtube else "फ़ॉलो करें"
    else:
        say = f"{en}, {'subscribe to' if youtube else 'follow'} {spoken}."
        title, big = "Enjoyed this?", "Subscribe" if youtube else "Follow"
    if c.get("ending") and c["lang"] == lang: say = c["ending"]
    return {"type": "cta", "title": title, "say": say, "icon": "heart", "big": big, "items": [], "tap": 0, "photo": 0, "picture": "",
            "focus_x": 0, "focus_y": 0, "focus_w": 0, "focus_h": 0, "shapes": [], "art": {"piece": "none", "labels": [], "cue": "", "stamp": ""}, "stage": None}


def listing():
    return [{**c, "look": look(c), "closing": {lang: closing(c, lang) for lang in ("en", "hi")}} for c in channels()]
