"""Script -> Gemini voiceover -> timed captions + original music -> MP4."""
import array, base64, json, math, os, re, subprocess, time, urllib.error, urllib.request, wave
import auth
from config import ROOT, UserError, VOICE_USD_PER_TOKEN, check_cap, key, spend

SR = 44100
VOICES = {  # id: (language, label)
    "en-in-commercial-7": ("en", "Male, direct"),
    "en-in-commercial-10": ("en", "Female, friendly"),
    "Kore": ("hi", "Female, confident"),
    "Sulafat": ("hi", "Female, warm"),
}
STYLE = {"reel": "confident, urgent but friendly, like a social media creator", "tutorial": "clear, friendly, helpful",
         "ad": "warm, inviting, like a TV commercial"}
MOOD = {"reel": "tense", "tutorial": "calm", "ad": "warm"}
CHORDS = {"tense": ([[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], 112), "calm": ([[3, 7, 10], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], 92),
          "warm": ([[-4, 0, 3], [3, 7, 10], [-2, 2, 5], [3, 7, 10]], 88)}
END = re.compile(r"[.।,?!;:…]+[\"'”’)]*$")


def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], check=True)


def speak(text, voice, style, path):
    k = key("GEMINI_API_KEY")
    if not k: raise UserError("The voice service isn't connected. Add your Gemini API key.")
    body = {"input": [{"type": "user_input", "content": [{"type": "text", "text": text, "annotations": [{"type": "speech_metadata", "style": style}]}]}],
            "response_format": {"type": "audio"}, "generation_config": {"speech_config": [{"voice": voice}]}}
    code = 0
    for attempt, model in enumerate(("gemini-3.8-flash-tts", "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts")):
        if attempt: time.sleep(4 * attempt)
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/interactions", json.dumps({**body, "model": model}).encode(),
                                     {"x-goog-api-key": k, "Content-Type": "application/json"})
        try:
            r = json.load(urllib.request.urlopen(req, timeout=120))
            audio = [c["data"] for s in r["steps"] if s["type"] == "model_output" for c in s["content"] if c["type"] == "audio"]
            if not audio: continue
            path.write_bytes(base64.b64decode(audio[-1]))
            spend(voice_usd=r.get("usage", {}).get("total_output_tokens", 0) * VOICE_USD_PER_TOKEN)
            return
        except urllib.error.HTTPError as e:
            code = e.code
            if code in (401, 403): raise UserError("Google rejected the voice key. Check the Gemini API key.")
            if code == 400: raise UserError("Google couldn't read this voiceover text. Remove unusual symbols and try again.")
        except (urllib.error.URLError, TimeoutError, OSError): pass
    raise UserError("The free voice limit has been reached for now. Try again later today or tomorrow." if code == 429 else "Google's voice service is busy. Try again in a few minutes.")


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


def voiceover(project, work):
    """One request for a run of scenes gives the most natural flow; fall back to one per scene if the cuts look wrong."""
    style = STYLE[project["kind"]]
    for n, group in enumerate(chunks(project["scenes"])):
        scenes = [project["scenes"][i] for i in group]; full = work / f"take-{n}.wav"
        speak(" <long pause> ".join(s["say"] for s in scenes), project["voice"], style, full)
        raw, sr = read(full); dur = len(raw) / sr; cut = split([s["say"] for s in scenes], pauses(raw, sr), dur)
        spans = []
        if cut is not None:
            ed = [0] + [x for g in cut for x in g] + [dur]; spans = [(max(0, ed[2 * i] - .04), min(dur, ed[2 * i + 1] + .12)) for i in range(len(scenes))]
            rate = sum(len(s["say"]) for s in scenes) / sum(e - b for b, e in spans)
            if any(not .45 < (e - b) / (len(s["say"]) / rate + .3) < 1.9 for s, (b, e) in zip(scenes, spans)): spans = []
        for j, (i, s) in enumerate(zip(group, scenes)):
            wav = work / f"voice-{i}.wav"
            if spans:
                b, e = spans[j]; ff("-ss", b, "-t", e - b, "-i", full, "-af", f"afade=t=out:st={max(0, e - b - .05)}:d=0.05", "-ar", SR, "-ac", 1, wav)
            else:
                one = work / f"one-{i}.wav"; speak(s["say"], project["voice"], style, one); ff("-i", one, "-ar", SR, "-ac", 1, wav)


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
    progress("Recording the voiceover", 5); voiceover(project, work)
    progress("Timing the captions and music", 25)
    t = 0; scenes = project["scenes"]; starts = []
    for i, s in enumerate(scenes):
        wav = work / f"voice-{i}.wav"
        with wave.open(str(wav)) as w: v = w.getnframes() / SR
        s.update(start=round(t, 3), voice=round(v, 3), words=time_words(s["say"], wav)); starts.append(t + .15)
        t += v + (1.6 if i == len(scenes) - 1 else .45)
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
