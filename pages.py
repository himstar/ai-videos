"""Read the main text and lead photo of a public web page."""
import ipaddress, re, socket, urllib.error, urllib.parse, urllib.request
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


def get(url, limit):
    check(url)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; ReelMaker/1.0)", "Accept-Language": "en,hi;q=0.8"})
    try:
        with urllib.request.build_opener(Redirect).open(req, timeout=20) as r:
            data = r.read(limit + 1)
            if len(data) > limit: raise UserError("That page or image is too large to read.")
            return data, r.headers, r.url
    except urllib.error.HTTPError as e: raise UserError(f"The website refused to open that page (error {e.code}). Paste the text instead.")
    except (urllib.error.URLError, TimeoutError, OSError): raise UserError("The website didn't respond. Try again, or paste the text instead.")


class Reader(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = []; self.main = 0; self.all = []; self.body = []; self.title = ""; self.meta = {}; self.in_title = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta": self.meta[(a.get("property") or a.get("name") or "").lower()] = a.get("content") or ""
        elif tag == "title": self.in_title = True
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


def read(url):
    raw, headers, final = get(url, 4_000_000)
    if "html" not in headers.get("Content-Type", "html"): raise UserError("That link isn't a web page. Paste the text instead.")
    charset = headers.get_content_charset() or (re.search(rb'charset=["\']?([\w-]+)', raw[:3000]) or [0, b"utf-8"])[1].decode()
    try: html = raw.decode(charset, "replace")
    except LookupError: html = raw.decode("utf-8", "replace")
    r = Reader(); r.feed(html)
    main, everything = tidy(r.body), tidy(r.all)
    text = main if len(main) > 400 else everything
    if len(text) < 150: raise UserError("Very little text could be read from that page (it may load its content with scripts). Paste the text instead.")
    image = r.meta.get("og:image") or r.meta.get("twitter:image") or ""
    return {"title": (r.meta.get("og:title") or r.title).strip(), "text": text[:LIMIT], "cut": len(text) > LIMIT,
            "image": urllib.parse.urljoin(final, image) if image else ""}


def image_kind(b):
    if b[:3] == b"\xff\xd8\xff": return "jpg"
    if b[:8] == b"\x89PNG\r\n\x1a\n": return "png"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP": return "webp"
    return None
