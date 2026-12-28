# Reel Maker

Turns a web page or pasted text into a vertical video (1080×1920) with voiceover, captions and music, in English or Hindi. Claude writes the script, you edit and approve it, and Gemini records the voice.

## Set up

**Windows** (not yet tested on a real Windows PC)

```bash
winget install Python.Python.3.13
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Close and reopen any terminal, then double-click `start.bat`. Edge, which comes with Windows, or Chrome draws the video.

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
3. Edit the script, tick that you have checked the facts, and click **Make video**.

To use your own pictures or AI-drawn characters, see [docs/characters-guide.md](docs/characters-guide.md).

## Good to know

- Only the computer running it can open the tool. It has no logins yet, so don't expose it to a network.
- The spending limit covers estimated Claude and voice costs made by this tool. Also set a limit in the Claude Console.
- Page text is sent to Anthropic, and voiceover text to Google. On Gemini's free tier, Google may use that text to improve its products.
- Use only pages and pictures you have the rights to.
- Videos and scripts are kept in `data/`, which is not committed.
