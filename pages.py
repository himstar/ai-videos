"""Read the main text and lead photo of a public web page."""
import ipaddress, json, re, socket, urllib.error, urllib.parse, urllib.request
from html import unescape
from html.parser import HTMLParser
from config import UserError

LIMIT = 24_000  # characters sent to Claude
SKIP = {"script", "style", "nav", "footer", "aside", "form", "noscript", "svg", "template", "button", "select", "iframe"}
BLOCK = {"p", "li", "h1", "h2", "h3", "h4", "blockquote", "td", "th", "dd", "dt", "figcaption", "div", "br", "section", "article", "tr"}


def check(url):
    """Allow only public http(s) addresses, so the tool can't be pointed at your private network."""
    u = urllib.parse.urlsplit(url)
    if u.scheme not in ("http", "https") or not u.hostname: raise UserError("Please paste a full web link starting with https://")
    try: ips = {x[4][0] for x in socket.getaddrinfo(u.hostname, u.port or 443, type=socket.SOCK_STREAM)}
    except (OSError, ValueError): raise UserError("That website address could not be found. Check the link.")
    if any(not ipaddress.ip_address(i.split("%")[0]).is_global for i in ips): raise UserError("That link points to a private address, which this tool can't open.")


class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check(newurl); return super().redirect_request(req, fp, code, msg, headers, newurl)


def get(url, limit, referer=None):
    check(url)
    headers = {"User-Agent": "Mozilla/5.0 (compatible; ReelMaker/1.0)", "Accept-Language": "en,hi;q=0.8"}
    if referer: headers["Referer"] = referer   # many sites only hand out a picture to someone viewing its page
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.build_opener(Redirect).open(req, timeout=20) as r:
            data = r.read(limit + 1)
            if len(data) > limit: raise UserError("That page or image is too large to read.")
            return data, r.headers, r.url
    except urllib.error.HTTPError as e: raise UserError(f"The website refused to open that page (error {e.code}). Paste the text instead.")
    except (urllib.error.URLError, TimeoutError, OSError): raise UserError("The website didn't respond. Try again, or paste the text instead.")


def picture_src(a):
    """The real address of a picture. Many pages load them late, so "src" is often only a placeholder."""
    sets = a.get("data-srcset") or a.get("data-lazy-srcset") or a.get("srcset") or ""
    width = lambda p: float(p[1][:-1]) if len(p) > 1 and re.fullmatch(r"\d+(\.\d+)?[wx]", p[1]) else 0
    widest = max((p.split() for p in re.split(r",\s+|,(?=https?:|/)", sets) if p.strip()), key=width, default=[""])[0]
    for s in (a.get("data-src"), a.get("data-lazy-src"), a.get("data-original"), a.get("data-lazy"), widest, a.get("src")):
        if s and not s.startswith("data:"): return s
    return ""


class Reader(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = []; self.main = 0; self.all = []; self.body = []; self.title = ""; self.meta = {}; self.in_title = False
        self.pics = []; self.base = ""
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta": self.meta[(a.get("property") or a.get("name") or "").lower()] = a.get("content") or ""
        elif tag == "title": self.in_title = True
        elif tag == "base": self.base = self.base or a.get("href") or ""
        elif tag == "img" and not [t for t in self.skip if t not in ("button", "form", "noscript")]:   # these often wrap article pictures
            src = picture_src(a)
            if src:
                before = " ".join("".join(self.all[-12:]).split())[-160:]   # the words just above it say what it shows
                self.pics.append({"src": src, "near": " | ".join(x for x in ((a.get("alt") or "").strip()[:80], before) if x), "main": bool(self.main)})
        elif tag in SKIP: self.skip.append(tag)
        elif tag in ("main", "article"): self.main += 1
        if tag in BLOCK: self.add("\n" + ("## " if tag in ("h1", "h2", "h3") else ""))
    def handle_endtag(self, tag):
        if tag == "title": self.in_title = False
        elif tag in self.skip:
            while self.skip.pop() != tag: pass
        elif tag in ("main", "article"): self.main = max(0, self.main - 1)
        if tag in BLOCK: self.add("\n")
    def handle_data(self, d):
        if self.in_title: self.title += d
        else: self.add(d)
    def add(self, d):
        if self.skip: return
        self.all.append(d)
        if self.main: self.body.append(d)


def tidy(parts):
    out = []
    for line in "".join(parts).split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if line and line != "##" and line not in out[-3:]: out.append(line)
    return "\n".join(out)


def embedded(html, page_title):
    """Some sites (help centres, many modern web apps) send the article as data inside a script and draw it
    in the browser. Return the HTML of the article whose title matches the page's, or ""."""
    stack = []
    for s in re.findall(r"<script\b[^>]*>(.*?)</script>", html, re.S | re.I):
        s = s.strip()
        m = re.match(r"(?:window\.|var |let |const )[\w.$]+\s*=\s*", s)
        if m: s = s[m.end():]
        if s[:1] in ("{", "["):
            try: stack.append(json.JSONDecoder().raw_decode(s)[0])
            except (ValueError, RecursionError): pass
    for m in re.findall(r'\sdata-page="([^"]*)"', html):
        try: stack.append(json.loads(unescape(m)))
        except (ValueError, RecursionError): pass
    best, title = "", " ".join(page_title.split()).lower()
    while stack:
        o = stack.pop()
        if isinstance(o, list): stack.extend(o)
        if not isinstance(o, dict): continue
        stack.extend(o.values())
        name = o.get("title") or o.get("headline")
        same = isinstance(name, str) and len(name.strip()) > 5 and " ".join(name.split()).lower() in title
        for k in ("articleBody", "body", "content"):
            v = o.get(k)
            if isinstance(v, str) and len(v) > len(best) and (same or k == "articleBody"): best = v
    return best


def read(url):
    raw, headers, final = get(url, 4_000_000)
    if "html" not in headers.get("Content-Type", "html"): raise UserError("That link isn't a web page. Paste the text instead.")
    charset = headers.get_content_charset() or (re.search(rb'charset=["\']?([\w-]+)', raw[:3000]) or [0, b"utf-8"])[1].decode()
    try: html = raw.decode(charset, "replace")
    except LookupError: html = raw.decode("utf-8", "replace")
    r = Reader(); r.feed(html); r.close()
    pics = [p for p in r.pics if p["main"]] or r.pics
    main, everything = tidy(r.body), tidy(r.all)
    text = main if len(main) > 400 else everything
    if len(text) < 400 or not pics:
        inner = Reader(); inner.feed(embedded(html, (r.meta.get("og:title") or r.title).strip())); inner.close()
        if len(text) < 400 and len(tidy(inner.all)) > len(text): text, pics = tidy(inner.all), inner.pics
        elif not pics: pics = inner.pics
    if len(text) < 150: raise UserError("Very little text could be read from that page (it may load its content with scripts). Paste the text instead.")
    image = r.meta.get("og:image") or r.meta.get("twitter:image") or ""
    return {"title": (r.meta.get("og:title") or r.title).strip(), "text": text[:LIMIT], "cut": len(text) > LIMIT,
            "image": urllib.parse.urljoin(final, image) if image else "", "pictures": pictures_on(pics, urllib.parse.urljoin(final, r.base))}


def pictures_on(pics, base):
    """Full addresses of the article's own pictures, in reading order, without repeats."""
    out = {}
    for p in pics: out.setdefault(urllib.parse.urljoin(base, p["src"]), p["near"])
    return [{"url": u, "near": near} for u, near in out.items() if u.startswith(("https://", "http://"))][:40]


def image_kind(b):
    if b[:3] == b"\xff\xd8\xff": return "jpg"
    if b[:8] == b"\x89PNG\r\n\x1a\n": return "png"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP": return "webp"
    return None
