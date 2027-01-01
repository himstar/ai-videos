# Reel Maker

Turns a web page or pasted text into a vertical reel (1080×1920) or a widescreen YouTube video (1920×1080) with voiceover, captions and music, in English or Hindi. Claude writes the script, you edit and approve it, and Gemini records the voice. [HyperFrames](https://github.com/heygen-com/hyperframes) draws the video on your own computer.

## Set up

**Windows** (not yet tested on a real Windows PC)

```bash
winget install Python.Python.3.13
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Node.js must be 22.19 or newer. Close and reopen any terminal, then double-click `start.bat`. The first start downloads the video renderer (about 130 MB). Edge, which comes with Windows, or Chrome draws the video.

**macOS**

```bash
brew install python node ffmpeg
```

Google Chrome is also needed. Double-click `start.command`.

**Keys.** The first start creates `.env`. Add your Claude key (https://platform.claude.com/settings/keys) and Gemini key (https://aistudio.google.com/apikey), save, and reload the page. Never commit or share `.env`.

The app opens at http://127.0.0.1:8765.

## Use

1. Set your name, logo, colours and monthly spending limit in **Brand & limits**.
2. Paste a page link or text, pick Reel, Tutorial or Ad, the language and the length.
A layout that is missing its text lines fills them from that scene's voiceover, or changes to the Icon layout. **Find a free picture** searches Wikimedia Commons for public domain and CC0 images; logos remain trademarks. When Claude writes a script, it also asks for pictures that match the scenes, whatever the subject, and up to three are added. Automatic picks are limited to logos and simple drawings, never photos. For a page link, the article's own pictures are used (up to 20, also when you paste the text or add your own): Claude sees the first 20 pictures of a video, puts each screenshot on its step and frames the option to choose. Pictures you upload are sent to Claude too, so leave out anything private. Use only pages and pictures you have the rights to.
3. Edit the script, pick the format, the logo style and a background (Blueprint and Paper are still; also your brand colours, Cyberin Navy, Light or Sky, or your own photo added in Settings), an animation style and scene transition, tick that you have checked the facts, and click **Make video**.

YouTube videos can be up to 3 minutes. Screenshots appear in a browser window, and a JPEG photo with no zoom spot fills the screen.

### Pictures

- **Gallery:** every picture that is uploaded, picked or taken from a link is kept, and can be used again in any video. There is no limit on how many you add (15 MB each; JPG, PNG, WebP or GIF).
- **Each scene:** **Add picture** or **Change picture** opens the gallery. Every layout can show one and keep its text. To zoom in on part of a picture, use the **Screenshot or photo** layout.
- **Highlight:** drag on a screenshot to draw a box round the option. Choose a rectangle or oval, make the box bigger or smaller, and set the zoom.
- **See-through PNGs** are shown as they are, with nothing behind them. Tick **White card behind it** if a dark one is hard to see.

## Screenshots and topics

- Upload all your screenshots together. Claude puts the useful ones in step order, leaves out duplicates and unrelated pictures, and lists the steps that have no screenshot.
- You can type just a topic. Claude then adds details from its own knowledge, so check every figure before publishing. 45 or 60 seconds works best.

## Voice

Two Google services can speak. **Gemini** voices use `GEMINI_API_KEY`. **Chirp 3 HD** voices appear in the Voice list once `GOOGLE_TTS_API_KEY` is set. To get that key, in [Google Cloud](https://console.cloud.google.com/) pick a project with billing, turn on **Cloud Text-to-Speech API**, then under **APIs & Services → Credentials** create an API key, leaving the service account option off, and restrict it to Cloud Text-to-Speech. Google charges by the character: the first 1 million a month are free, then $30 per million. Once connected, Chirp is the default. Reel Maker counts its own characters only, shows the count at the top, and hands over to the matching Gemini voice at 950,000 so the month stays free of Chirp charges.

Calm is the default animation style: the background stays still and only the content moves.

A video's voiceover is normally recorded in one request, and recordings are reused while the words, voice and video type stay the same, so changing only the look costs no request. A free Gemini key has a small daily allowance (10 requests a day for the main voice model when last checked). Turn on billing for the key if your team makes more videos than that.

## Video type

Both panels ask for a **Video type** first, then show only the styles that belong to it:

- **Sketch:** Calm, Smooth, Energetic and the ten drawn styles.
- **Animation:** the cartoon, paper and puppet styles, and in the creator panel the 3D story.
- **Images:** pictures fill the screen. The creator panel finds photos on Pexels or Pixabay; the business panel shows your own screenshots and photos, uploaded, chosen from the gallery or taken from the page link. A screenshot is shown whole over a soft copy of itself, and highlights still zoom in.

The choice is remembered on each browser; in the creator panel the channel's usual style is picked. You can change the type in the editor too, except to or from a 3D story, which has its own kind of script.

## Drawn styles

With **Video type → Sketch**, the **Drawn styles** (Blueprint, Sketchnote, Tablet sketch, Stick figures, Halftone dossier, Line-art cutaway, Screencast with mascot, Hologram HUD, Firefly dots and Isometric scene) make a video on one drawn sheet: the camera moves from drawing to drawing, words are lettered as they are spoken, and the whole sheet shows at the end. Blueprint also has a **Drawing effect** (lamp light, drafting tools, unrolling sheet, paper wear or none). For opening and icon scenes, Claude chooses a picture (website window, padlock, steps, big numbers and so on); change it or its words under the scene. A scene with a picture attached shows the picture instead, so remove it to get the drawing back. The drawing engine is `hf/drawn.js` and each look is described in `hf/looks.js`; the handwriting is Kalam (SIL Open Font License, in `hf/fonts/`). The style names follow the [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) gallery, but the drawing code here is Reel Maker's own. A drawn style chooses its own background, so the background and transition choices don't apply.

**Video type → Animation** has two groups: **Cartoon** (Flat vector, 80s cartoon sunset, Stick figure under a lamp) and **Paper and puppets** (Cut-out collage, Red papercut, Pop-up book, Shadow puppets). They use the same drawings in filled shapes and coloured paper, on a fixed backdrop that changes scene by scene; in two of them a jointed figure walks in and points at the drawing. They are in `hf/toon.js`. The looks are based on Deenu Khan's [animation-styles](https://github.com/deenukhan/animation-styles) (MIT, licence in `hf/LICENSE-animation-styles.txt`). That project runs on Remotion, which needs a paid licence for larger companies, so Reel Maker draws the looks with its own code and does not use Remotion.

Drawn, cartoon and paper videos are photographed frame by frame by `hf/paper.mjs` on the graphics chip (page: `hf/drawn.html`); the other styles use HyperFrames.

## Drawings

- Claude can give an opening or icon scene a drawing, such as a floor plan or how things connect, which sketches itself as the voice speaks. Edit its words under the scene, or remove it.

## Update
Close every Reel Maker window, run `git pull`, then double-click `start.bat` (Mac: `start.command`) again. The running program does not change until it is restarted.

## Share with your staff

Set a team token in `.env`, then restart Reel Maker. Everyone signs in with it, and a sign-in lasts 30 days. Changing the token signs everyone out. It needs at least 6 characters; use random ones rather than a word or number someone could guess. To make one:

```bash
python -c "import secrets; print(secrets.token_urlsafe(6)[:6])"
```

```
APP_TOKEN=paste-your-token-here
```

**Office network.** The window shows the address, such as `http://192.168.1.20:8765`. Windows may ask to let Python through the firewall: allow it for private networks only. This connection is not encrypted, so use it only on a network you trust.

**Cloudflare tunnel.** Add `APP_HOST=127.0.0.1` to `.env` if the tunnel should be the only way in from other devices. Install and try it:

```bash
winget install Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:8765
```

That prints a temporary `trycloudflare.com` address, meant for testing. For everyday use, create a named tunnel on your own domain in the Cloudflare dashboard and point it at `http://localhost:8765`. Cloudflare Access can add a second check in front of it.

Everyone who has the token can use your API keys' credit and change the settings, including the spending limit. Also set a limit in the Claude Console.

## Video style

Text uses Parkinsans, the font of cyberin.in (free under the SIL Open Font License, kept in `hf/fonts/`). It has no Devanagari letters, so Hindi uses the computer's Hindi font.

The layouts and motion are in `hf/template.html` (reels) and `hf/wide.js` (YouTube), used by both the editor preview and the finished video. HyperFrames is licensed under Apache 2.0. The animation library, GSAP, is free for commercial use under its [standard licence](https://gsap.com/standard-license), which is not an open-source licence.

## Good to know

- Without `APP_TOKEN`, only the computer running it can open the tool.
- The spending limit covers estimated Claude and voice costs made by this tool. Also set a limit in the Claude Console.
- Page text is sent to Anthropic, and voiceover text to Google. On Gemini's free tier, Google may use that text to improve its products.
- Use only pages and pictures you have the rights to.
- Videos and scripts are kept in `data/`, which is not committed.

## Two panels

One sign-in page, two PINs:

| PIN in `.env` | Opens | Videos carry |
|---|---|---|
| `APP_TOKEN` | the business panel | your logo, name and website |
| `CREATOR_TOKEN` | the creator panel, for story and information videos | a channel's name and ID, ending "follow" or "subscribe" |

`CREATOR_TOKEN` needs at least 6 characters, must differ from `APP_TOKEN`, and only works when `APP_TOKEN` is set.
Saving it needs no restart. Use **Sign out** to switch panels.

The creator panel keeps its own videos, gallery and spending limit in `data/creator/`. Add a channel first, then
press **Get ideas** or type your own topic. Science, tech, health, religion, history and money ideas are looked up
on the web (in testing, one round cost about $0.27); stories and motivation are not. **Your view** is required,
so every video has something of your own in it. Check the sources and facts before publishing.

Instagram asks for its AI label on reels with a realistic AI voice.

## 3D stories (creator panel)

Choose **Video type → Animation**, then **3D story**, and Claude writes the narration and sets a small stage for every scene: a place, the time of day, the weather, and people, animals and objects. Each video is drawn in 3D on this computer, so there is no extra charge beyond the script and voice.

In the editor every scene has its own **Place**, **Time of day**, **Weather**, **Building in the distance**, **View**, **Camera** (slow dolly in, slow dolly out, slow pan or still), **Background focus** (soft or everything sharp), up to three people or animals (who, doing, clothes, holding) and up to three objects. The preview shows each change at once. The camera moves slowly in by default, holding the character sharp against a soft background, and people shift their weight and swing their arms as they walk. In the close-up view, a headline is written on a book, letter, sign, phone, computer or paper boat.

Only the ready-made pieces can appear: 11 places, 12 people, 24 animals and 40 objects. They are built in `hf/paper/`: `places.js` (land, sky, water, buildings), `models.js` (houses, trees and modelled objects), `cast.js` (animals), `people.js` (people, and how they walk, gesture, talk and look), `motion.js` (springs, footsteps, blinking and speech timing), `pen.js` (shared drawing helpers), `props.js` (objects), `relief.js` (sculpts a drawing into a rounded model) and `mats.js` (the surfaces: colour, bumps, roughness and metal for wood, clay, cloth, stone and so on, made by code when the page opens, so no texture files are downloaded), and `stories.py` lists their names and tells Claude how to use them. The engine is [three.js](https://threejs.org) (MIT, kept in `hf/paper/three/`). `lib.js`, `sheet.js`, `post.js` and `stage.js` are adapted from the MIT-licensed demo code of [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar); its licence is beside them. A computer with a graphics chip makes these videos much faster.

## Picture stories (creator panel)

Choose **Video type → Images** to fill each scene with a photo that slowly moves. This needs a free key from
[Pexels](https://www.pexels.com/api/) (or [Pixabay](https://pixabay.com/api/docs/)) in `.env`:
`PEXELS_API_KEY=` or `PIXABAY_API_KEY=`. Neither licence requires a credit; the photographers are thanked
in the caption anyway, and that line can be deleted. Don't use a photo of a recognisable person in a way that
could embarrass them or suggests they endorse you.

**Get ideas** remembers what it has offered for each category, so it doesn't offer it again. Use **Focus on**
to steer it, such as space or village life.

## Publishing

After a video is made, **Thumbnail, captions and publish** draws a YouTube thumbnail (1280x720) and a reel cover
(1080x1920), writes the title, description, tags and social caption from the script, and can upload to YouTube.
Instagram and Facebook are posted by hand: download the video and copy the caption.

To connect YouTube (once), in [Google Cloud](https://console.cloud.google.com/):

1. Turn on **YouTube Data API v3**.
2. Under **Google Auth Platform**, set up the consent screen as *External* and publish it (*In production*);
   in *Testing* the sign-in stops working after 7 days. Google shows an "unverified app" warning, which is
   expected for your own app.
3. Create a client of type **Desktop app** and put its ID and secret in `.env`.
4. On the computer running Reel Maker, open **Settings > Connect YouTube** and choose your channel.

Reel Maker asks only for permission to upload. The sign-in is kept in `data/youtube.json`; keep that private.
Uploads start as **private** unless you choose otherwise. Custom thumbnails need a phone-verified channel.

