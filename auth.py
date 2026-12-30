"""The login wall. It is on when APP_TOKEN is set in .env, and only then can other devices reach the tool."""
import hashlib, hmac, secrets, socket, threading, time
from config import key

DAYS = 30                  # how long a sign-in lasts
TRIES, WINDOW = 10, 600    # wrong tokens allowed per device in ten minutes
SHORTEST = 6
TOKEN = (key("APP_TOKEN") or "").strip()      # read once: restart the app after changing it
# The second PIN opens the creator panel. It is read each time, so adding it needs no restart.
def creator_token():
    t = (key("CREATOR_TOKEN") or "").strip()
    return t if TOKEN and len(t) >= SHORTEST and t != TOKEN else ""


def tokens(): return {"brand": TOKEN, **({"creator": creator_token()} if creator_token() else {})}


INTERNAL = secrets.token_hex(24)              # lets our own video renderer read pictures
_failed, _lock = {}, threading.Lock()


def address():
    """Where to listen: this computer only, unless a token protects the tool."""
    return "0.0.0.0" if TOKEN and key("APP_HOST") != "127.0.0.1" else "127.0.0.1"


def network_ip():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try: s.connect(("10.255.255.255", 1)); return s.getsockname()[0]    # picks the network card; nothing is sent
        except OSError: return None


def _sign(panel, expiry): return hmac.new(tokens()[panel].encode(), f"reel-maker:{panel}:{expiry}".encode(), hashlib.sha256).hexdigest()


def session(panel, secure):
    """The Set-Cookie value for someone who gave the right token. Changing the token signs everyone out."""
    expiry = int(time.time()) + DAYS * 86400
    return f"reel_session={expiry}.{panel}.{_sign(panel, expiry)}; Path=/; HttpOnly; SameSite=Lax; Max-Age={DAYS * 86400}" + ("; Secure" if secure else "")


def signed_out(): return "reel_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"


def _valid(value):
    """The panel a cookie opens, or None."""
    expiry, _, rest = value.partition(".")
    panel, _, mark = rest.partition(".")
    if not (expiry.isdigit() and int(expiry) > time.time() and panel in tokens()): return None
    return panel if hmac.compare_digest(mark.encode(), _sign(panel, int(expiry)).encode()) else None


def signed_in(header):
    # read by hand: other apps on the same address share its cookies, and one odd cookie makes Python's parser drop them all
    pairs = (part.strip().partition("=") for part in (header or "").split(";"))
    return next((p for p in (_valid(value) for name, _, value in pairs if name == "reel_session") if p), None)


def attempt(who, given):
    """The panel the token opens ("brand" or "creator"), "wrong" or "wait"."""
    now = time.time()
    with _lock:
        for k in [k for k, v in _failed.items() if now - v[-1] > WINDOW]: del _failed[k]
        recent = [t for t in _failed.get(who, []) if now - t < WINDOW]
        if len(recent) >= TRIES: return "wait"
        for panel, token in tokens().items():
            if hmac.compare_digest(given.strip().encode(), token.encode()): _failed.pop(who, None); return panel
        _failed[who] = recent + [now]
    time.sleep(.5)
    return "wrong"
