"""Upload a finished video to the business's own YouTube channel, after someone presses the button."""
import base64, hashlib, json, os, secrets, time, urllib.error, urllib.parse, urllib.request
from config import DATA, UserError, key

AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
THUMB = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId="
SCOPE = "https://www.googleapis.com/auth/youtube.upload"   # upload only: it can't read or delete anything
SAVED = DATA / "youtube.json"
PRIVACY = ("private", "unlisted", "public")
_pending = {}


def ready(): return bool(key("YOUTUBE_CLIENT_ID") and key("YOUTUBE_CLIENT_SECRET"))
def _saved(): return json.loads(SAVED.read_text(encoding="utf-8")) if SAVED.exists() else {}
def connected(): return ready() and bool(_saved().get("refresh_token"))
def disconnect(): SAVED.unlink(missing_ok=True)


def start(redirect):
    """The Google page where the channel owner gives permission."""
    if not ready(): raise UserError("Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET to the .env file first.")
    state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(64)
    for s in [s for s, v in _pending.items() if v[2] < time.time()]: _pending.pop(s)
    _pending[state] = (verifier, redirect, time.time() + 600)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return AUTH + "?" + urllib.parse.urlencode({"client_id": key("YOUTUBE_CLIENT_ID"), "redirect_uri": redirect, "response_type": "code", "scope": SCOPE,
                                                "access_type": "offline", "prompt": "consent", "state": state, "code_challenge": challenge, "code_challenge_method": "S256"})


def _open(req, timeout=60):
    try: return urllib.request.urlopen(req, timeout=timeout)
    except urllib.error.HTTPError as e:
        try: body = json.load(e)
        except ValueError: body = {}
        err = body.get("error")
        if err == "invalid_grant": disconnect(); raise UserError("YouTube sign-in has expired. Connect the channel again in Settings.")
        said = (err.get("message") if isinstance(err, dict) else body.get("error_description") or err) or f"error {e.code}"
        raise UserError(f"YouTube said: {str(said)[:300]}")
    except (urllib.error.URLError, TimeoutError, OSError): raise UserError("Couldn't reach YouTube. Check the internet connection and try again.")


def _token(**fields):
    data = urllib.parse.urlencode({"client_id": key("YOUTUBE_CLIENT_ID"), "client_secret": key("YOUTUBE_CLIENT_SECRET"), **fields}).encode()
    with _open(urllib.request.Request(TOKEN, data=data)) as r: return json.load(r)


def finish(state, code):
    verifier, redirect, until = _pending.pop(str(state), (None, None, 0))
    if not verifier or until < time.time() or not code: raise UserError("That sign-in link has expired. Press Connect YouTube again.")
    got = _token(code=code, code_verifier=verifier, redirect_uri=redirect, grant_type="authorization_code")
    if not got.get("refresh_token"): raise UserError("Google didn't give a lasting sign-in. Press Connect YouTube again.")
    with open(os.open(SAVED, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump({"refresh_token": got["refresh_token"]}, f)


def upload(video, title, description, tags, privacy="private", kids=False, thumbnail=None, progress=lambda step: None):
    """(video id, note about the thumbnail or "")."""
    if not connected(): raise UserError("Connect the YouTube channel in Settings first.")
    title = " ".join(str(title).replace("<", "").replace(">", "").split())[:100]
    if not title: raise UserError("Give the video a title.")
    access = _token(refresh_token=_saved()["refresh_token"], grant_type="refresh_token")["access_token"]
    kept, length = [], 0
    for t in tags:   # YouTube allows 500 characters of tags in all
        t = " ".join(str(t).replace("<", "").replace(">", "").replace(",", " ").split())[:60]
        if t and length + len(t) + 3 <= 450: kept.append(t); length += len(t) + 3
    meta = {"snippet": {"title": title, "description": str(description).replace("<", "").replace(">", "")[:4900], "tags": kept, "categoryId": "28"},
            "status": {"privacyStatus": privacy if privacy in PRIVACY else "private", "selfDeclaredMadeForKids": bool(kids)}}
    data = video.read_bytes(); auth = {"Authorization": f"Bearer {access}"}
    progress("Sending the video to YouTube")
    with _open(urllib.request.Request(UPLOAD, data=json.dumps(meta).encode(), headers={**auth, "Content-Type": "application/json; charset=UTF-8",
                                                                                       "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(len(data))})) as r:
        where = r.headers["Location"]
    if not where or not where.startswith("https://www.googleapis.com/"): raise UserError("YouTube didn't accept the upload. Try again.")
    with _open(urllib.request.Request(where, data=data, headers={**auth, "Content-Type": "video/mp4"}, method="PUT"), timeout=900) as r: vid = json.load(r)["id"]
    note = ""
    if thumbnail and thumbnail.exists():
        progress("Adding the thumbnail")
        try: _open(urllib.request.Request(THUMB + urllib.parse.quote(vid), data=thumbnail.read_bytes(), headers={**auth, "Content-Type": "image/jpeg"})).close()
        except UserError as e: note = f"The video is up, but the thumbnail wasn't set. {e} Custom thumbnails need a phone-verified channel; you can add it in YouTube Studio."
    return vid, note
