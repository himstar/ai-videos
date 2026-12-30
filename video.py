"""Script -> Gemini voiceover -> timed captions + original music -> MP4."""
import array, base64, hashlib, json, math, os, re, shutil, subprocess, time, urllib.error, urllib.request, wave
import auth, config
from config import ROOT, UserError, VOICE_USD_PER_TOKEN, check_cap, chirp_used, key, spend

SR = 44100
VOICE_MODELS = ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts")  # the second is the stand-in
SPENT = {}  # model: until when its free allowance for the day is used up, so we don't keep knocking
VOICES = {  # id: (language, label). Chirp comes first, so it is the default once connected
    "en-IN-Chirp3-HD-Charon": ("en", "Chirp 3 HD · Male"),
    "en-IN-Chirp3-HD-Aoede": ("en", "Chirp 3 HD · Female"),
    "hi-IN-Chirp3-HD-Kore": ("hi", "Chirp 3 HD · Female, confident"),
    "hi-IN-Chirp3-HD-Sulafat": ("hi", "Chirp 3 HD · Female, warm"),
    "hi-IN-Chirp3-HD-Charon": ("hi", "Chirp 3 HD · Male"),
    "en-in-commercial-7": ("en", "Gemini · Male, direct"),
    "en-in-commercial-10": ("en", "Gemini · Female, friendly"),
    "Kore": ("hi", "Gemini · Female, confident"),
    "Sulafat": ("hi", "Gemini · Female, warm"),
    "Charon": ("hi", "Gemini · Male"),
}
STAND_IN = {  # who reads once Chirp's free characters run out
    "en-IN-Chirp3-HD-Charon": "en-in-commercial-7", "en-IN-Chirp3-HD-Aoede": "en-in-commercial-10",
    "hi-IN-Chirp3-HD-Kore": "Kore", "hi-IN-Chirp3-HD-Sulafat": "Sulafat", "hi-IN-Chirp3-HD-Charon": "Charon",
}
CHIRP_KEY = "GOOGLE_TTS_API_KEY"                 # Cloud Text-to-Speech does not accept Gemini's own kind of key
CHIRP_FREE, CHIRP_USD = 1_000_000, 30 / 1_000_000   # characters free each month, then dollars per character
CHIRP_STOP = 950_000                              # stop short of it: Google may count a little differently


def chirp(voice): return "-Chirp3-HD-" in voice


def voices(): return {k: v for k, v in VOICES.items() if not chirp(k) or key(CHIRP_KEY)}
STYLE = {"reel": "confident, urgent but friendly, like a social media creator", "tutorial": "clear, friendly, helpful",
         "ad": "warm, inviting, like a TV commercial", "story": "unhurried and expressive, like a storyteller"}
MOOD = {"reel": "tense", "tutorial": "calm", "ad": "warm", "story": "warm"}
CHORDS = {"tense": ([[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], 112), "calm": ([[3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], 92),
          "warm": ([[-4, 0, 3], [3, 7, 10], [-2, 2, 5], [3, 7, 10]], 88)}
END = re.compile(r"[.।,?!;:…]+[\"'”’)]*$")


def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True)


def speak_chirp(text, voice, path):
    k = key(CHIRP_KEY)
    if not k: raise UserError("Chirp voices aren't connected. Add GOOGLE_TTS_API_KEY to the .env file, or pick a Gemini voice.")
    body = {"input": {"text": text}, "voice": {"languageCode": voice[:5], "name": voice}, "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 24000}}
    req = urllib.request.Request("https://texttospeech.googleapis.com/v1/text:synthesize", json.dumps(body).encode(), {"x-goog-api-key": k, "Content-Type": "application/json"})
    for attempt in range(3):
        try:
            path.write_bytes(base64.b64decode(json.load(urllib.request.urlopen(req, timeout=120))["audioContent"]))
            before = chirp_used(); after = before + len(text)   # this app's characters only
            spend(chirp_chars=len(text), voice_usd=(max(0, after - CHIRP_FREE) - max(0, before - CHIRP_FREE)) * CHIRP_USD)
            return
        except urllib.error.HTTPError as e:
            why = e.read().decode("utf-8", "replace")
            if "SERVICE_DISABLED" in why: raise UserError("Turn on the Cloud Text-to-Speech API in your Google Cloud project, wait a few minutes, then try again.")
            if "BILLING_DISABLED" in why: raise UserError("The Google Cloud project for this key has no billing account. Link one, then try again.")
            if "API keys are not supported" in why: raise UserError("That is a Gemini key. Chirp needs a standard Google Cloud API key, without a service account.")
            if e.code in (401, 403): raise UserError("Google rejected the Chirp key. Check GOOGLE_TTS_API_KEY and that it is allowed to use Cloud Text-to-Speech.")
            if e.code == 400: raise UserError("Google couldn't read this voiceover text. Shorten long sentences or remove unusual symbols.")
            time.sleep(20 if e.code == 429 else 4 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError, OSError): time.sleep(4)
    raise UserError("Google's voice service is busy. Try again in a few minutes.")


def speak(text, voice, style, path):
    if chirp(voice): return speak_chirp(text, voice, path)
    k = key("GEMINI_API_KEY")
    if not k: raise UserError("The voice service isn't connected. Add your Gemini API key.")
    body = {"input": [{"type": "user_input", "content": [{"type": "text", "text": text, "annotations": [{"type": "speech_metadata", "style": style}]}]}],
            "response_format": {"type": "audio"}, "generation_config": {"speech_config": [{"voice": voice}]}}
    code = 0
    for model in [m for m in VOICE_MODELS if SPENT.get(m, 0) < time.time()] or VOICE_MODELS[-1:]:
        for attempt in range(3):
            req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/interactions", json.dumps({**body, "model": model}).encode(),
                                         {"x-goog-api-key": k, "Content-Type": "application/json"})
            try:
                r = json.load(urllib.request.urlopen(req, timeout=180))
                audio = [c["data"] for s in r["steps"] if s["type"] == "model_output" for c in s["content"] if c["type"] == "audio"]
                if not audio: continue
                path.write_bytes(base64.b64decode(audio[-1]))
                spend(voice_usd=r.get("usage", {}).get("total_output_tokens", 0) * VOICE_USD_PER_TOKEN)
                return
            except urllib.error.HTTPError as e:
                code = e.code
                if code in (401, 403): raise UserError("Google rejected the voice key. Check the Gemini API key.")
                if code == 400: raise UserError("Google couldn't read this voiceover text. Remove unusual symbols and try again.")
                if code == 429 and b"per day" in e.read():
                    print(f"Today's free allowance for {model} is used up", flush=True)
                    SPENT[model] = time.time() + 3600; break
                time.sleep(20 if code == 429 else 4 * (attempt + 1))   # busy, or too many requests in one minute
            except (urllib.error.URLError, TimeoutError, OSError): time.sleep(4)
    raise UserError("Today's free voice allowance is used up. Try tomorrow, or turn on billing for the Gemini key." if code == 429 else "Google's voice service is busy. Try again in a few minutes.")


def kept_as(text, voice, style): return config.DATA / "voice" / (hashlib.sha256(f"{voice}|{style}|{text}".encode()).hexdigest()[:24] + ".wav")


def record(text, voice, style, path):
    """A recording, reused when the same words are asked for again, such as after changing only the background."""
    kept = kept_as(text, voice, style); store = kept.parent; store.mkdir(exist_ok=True)
    if kept.exists(): shutil.copyfile(kept, path); kept.touch(); return
    speak(text, voice, style, path); shutil.copyfile(path, kept)
    for old in sorted(store.glob("*.wav"), key=lambda f: -f.stat().st_mtime)[40:]: old.unlink()


def read(path):
    with wave.open(str(path)) as w: return array.array("h", w.readframes(w.getnframes())), w.getframerate()


def pauses(a, sr, least=.1):
    h = sr // 100; lv = [max(map(abs, a[i:i + h])) for i in range(0, len(a) - h, h)]
    quiet = max(lv) * .02; out = []; b = None
    for i, x in enumerate(lv + [1 << 16]):
        if x < quiet: b = i if b is None else b
        elif b is not None:
            if (i - b) / 100 >= least and b > 0 and i < len(lv): out.append((b / 100, i / 100))
            b = None
    return out


def split(texts, gaps, dur):
    """One pause between each pair of texts: near the expected spot, preferring longer pauses."""
    if len(texts) < 2: return []
    size = [len(x) + 4 for x in texts]; want = [sum(size[:i + 1]) / sum(size) * dur for i in range(len(texts) - 1)]
    best = {-1: (0, [])}
    for w in want:
        new = {}
        for j, (b, e) in enumerate(gaps):
            c = [(v[0] + abs((b + e) / 2 - w) - 3 * (e - b), v[1] + [j]) for k, v in best.items() if k < j]
            if c: new[j] = min(c)
        best = new
        if not best: return None
    return [gaps[j] for j in min(best.values())[1]]


def phrases(text):
    out = [[]]
    for w in text.split():
        out[-1].append(w)
        if END.search(w): out.append([])
    return [p for p in out if p]


def time_words(text, wav):
    """Anchor each phrase to a real pause; spread words evenly inside it."""
    a, sr = read(wav); dur = len(a) / sr; ph = phrases(text)
    marks = split([" ".join(p) for p in ph], pauses(a, sr), dur) or []
    if len(marks) != len(ph) - 1: ph, marks = [text.split()], []
    ed = [0] + [x for g in marks for x in g] + [dur]; out = []; line = 0
    for j, p in enumerate(ph):
        t, span = ed[2 * j], ed[2 * j + 1] - ed[2 * j]; weight = [len(w) + 1.5 for w in p]; size = math.ceil(len(p) / math.ceil(len(p) / 5))
        for i, w in enumerate(p):
            if i and i % size == 0: line += 1
            out.append({"w": w, "t": round(t + .15, 3), "g": line}); t += weight[i] / sum(weight) * span
        line += 1
    return out


def chunks(scenes, limit=1600):
    """Neighbouring scenes that are recorded together, so a long video doesn't become one huge request."""
    out, size = [[]], 0
    for i, s in enumerate(scenes):
        if out[-1] and size + len(s["say"]) > limit: out.append([]); size = 0
        out[-1].append(i); size += len(s["say"])
    return out


def voiceover(project, work, progress):
    """The whole run of scenes is recorded in one go and never cut up to the ear: we only work out where each
    scene's words begin, and the pieces are laid back end to end. That keeps the voice smooth, takes one request
    and stays within a free key's small daily allowance."""
    style = STYLE[project["kind"]]; voice = project["voice"]
    if chirp(voice):   # only words not already recorded are charged for
        new = sum(len(s["say"]) for s in project["scenes"] if not kept_as(s["say"], voice, style).exists())
        if new and chirp_used() + new > CHIRP_STOP:
            voice = STAND_IN[voice]
            progress("Chirp's free characters are used up this month, so a Gemini voice is reading", 5)
    if chirp(voice):   # Chirp is charged by the character, not by the request, so each scene is recorded alone
        for i, s in enumerate(project["scenes"]):
            progress(f"Recording the voiceover, scene {i + 1} of {len(project['scenes'])}", 5 + 20 * i // len(project["scenes"]))
            one = work / f"one-{i}.wav"; record(s["say"], voice, style, one); s["joined"] = False
            ff("-i", one, "-af", "afade=t=in:d=0.02", "-ar", SR, "-ac", 1, work / f"voice-{i}.wav")
        return
    for n, group in enumerate(chunks(project["scenes"])):
        scenes = [project["scenes"][i] for i in group]; full = work / f"take-{n}.wav"
        record(" <long pause> ".join(s["say"] for s in scenes), voice, style, full)
        raw, sr = read(full); dur = len(raw) / sr; cut = split([s["say"] for s in scenes], pauses(raw, sr), dur)
        spans = []
        if cut is not None:
            ed = [0] + [(b + e) / 2 for b, e in cut] + [dur]; spans = list(zip(ed, ed[1:]))
            rate = sum(len(s["say"]) for s in scenes) / dur
            if any(not .45 < (e - b) / (len(s["say"]) / rate + .3) < 1.9 for s, (b, e) in zip(scenes, spans)): spans = []
        for j, (i, s) in enumerate(zip(group, scenes)):
            wav = work / f"voice-{i}.wav"
            s["joined"] = bool(spans) and j < len(group) - 1   # the next scene carries straight on from this one
            if spans:
                b, e = spans[j]; ff("-ss", b, "-t", e - b, "-i", full, *([] if j else ["-af", "afade=t=in:d=0.02"]), "-ar", SR, "-ac", 1, wav)
            else:   # the take didn't divide sensibly: record this scene on its own
                progress(f"Recording the voiceover, scene {i + 1} of {len(project['scenes'])}", 5 + 20 * i // len(project["scenes"]))
                one = work / f"one-{i}.wav"; record(s["say"], voice, style, one); ff("-i", one, "-af", "afade=t=in:d=0.02", "-ar", SR, "-ac", 1, wav)


def music(kind, dur, path):
    chords, bpm = CHORDS[kind]; n = int(dur * SR); buf = array.array("f", bytes(4 * n)); step = 30 / bpm; made = {}
    def note(t, f, length, amp, decay):
        key_ = (f, length, amp)
        if key_ not in made:
            m = int(length * SR); w = 2 * math.pi * f / SR
            made[key_] = [amp * min(1, i / 400) * math.exp(-decay * i / SR) * min(1, (m - i) / 800) * (math.sin(w * i) + .25 * math.sin(2 * w * i)) for i in range(m)]
        a = int(t * SR)
        for i, x in enumerate(made[key_][:max(0, n - a)]): buf[a + i] += x
    k = 0
    while k * step < dur:
        ch = chords[(k // 8) % 4]
        note(k * step, 220 * 2 ** ((ch[[0, 1, 2, 1][k % 4]] + 12) / 12), .5, .13, 6)
        if k % 4 == 0: note(k * step, 110 * 2 ** (ch[0] / 12), step * 4, .2, 1.6)
        k += 1
    pcm = array.array("h", (int(max(-1, min(1, x * min(1, (n - i) / (SR * .8)))) * 32000) for i, x in enumerate(buf)))
    with wave.open(str(path), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


def make(project, work, out, base_url, progress):
    check_cap()
    progress("Recording the voiceover", 5); voiceover(project, work, progress)
    progress("Timing the captions and music", 25)
    t = 0; scenes = project["scenes"]; starts = []
    for i, s in enumerate(scenes):
        wav = work / f"voice-{i}.wav"
        with wave.open(str(wav)) as w: v = w.getnframes() / SR
        s.update(start=round(t, 3), voice=round(v, 3), words=time_words(s["say"], wav)); starts.append(t + .15)
        t += v + ((1.6 if project.get("style") in ("calm", "smooth", "energetic", "pictures", None) else 3.0) if i == len(scenes) - 1 else 0 if s.get("joined") else .45)
    project["duration"] = round(t, 3); n = len(scenes)
    music(MOOD[project["kind"]], t, work / "bed.wav")
    f = "".join(f"[{i}]adelay={int(o * 1000)}[a{i}];" for i, o in enumerate(starts)) + "".join(f"[a{i}]" for i in range(n))
    f += f"amix={n}:normalize=0,apad=whole_dur={t},asplit[v][k];[{n}]volume=0.5[m];[m][k]sidechaincompress=threshold=0.03:ratio=5:release=350[d];[v][d]amix=2:normalize=0,loudnorm=I=-16:TP=-1.5,aresample={SR}[o]"
    ff(*sum((["-i", work / f"voice-{i}.wav"] for i in range(n)), []), "-i", work / "bed.wav", "-filter_complex", f, "-map", "[o]", "-t", t, work / "mix.wav")
    data = work / "timeline.json"; data.write_text(json.dumps(project, ensure_ascii=False), encoding="utf-8")
    p = subprocess.Popen(["node", ROOT / "hf" / "render.mjs", base_url, data, work / "mix.wav", out], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
                         env={**os.environ, "REEL_KEY": auth.INTERNAL})
    for line in p.stdout:
        if line.strip().isdigit(): progress("Drawing the video", 30 + int(int(line) * .69))
    if p.wait(): raise RuntimeError("Rendering failed: " + p.stderr.read()[-600:])
    spend(videos=1)
