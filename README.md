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
3. Edit the script, pick the format, the logo style and a background (your brand colours, Cyberin Navy, Light or Sky, or your own photo added in Settings), an animation style and scene transition, tick that you have checked the facts, and click **Make video**.

YouTube videos can be up to 3 minutes. Screenshots appear in a browser window, and a JPEG photo with no zoom spot fills the screen.

### Pictures

- **Gallery:** every picture that is uploaded, picked or taken from a link is kept, and can be used again in any video. There is no limit on how many you add (15 MB each; JPG, PNG, WebP or GIF).
- **Each scene:** **Add picture** or **Change picture** opens the gallery. Every layout can show one and keep its text. To zoom in on part of a picture, use the **Screenshot or photo** layout.
- **Highlight:** drag on a screenshot to draw a box round the option. Choose a rectangle or oval, make the box bigger or smaller, and set the zoom.
- **See-through PNGs** are shown as they are, with nothing behind them. Tick **White card behind it** if a dark one is hard to see.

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
