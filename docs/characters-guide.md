# Make your brand characters on the Windows desktop

For: Windows 10 or later, RTX 5060 8 GB, 32 GB RAM. Free to run. Steps checked against the official pages on 28 December 2026. They have not been tested on this hardware yet.

## 1. Install (once)

1. Update the graphics driver using the NVIDIA app.
2. Go to https://www.comfy.org/download and click **Download Desktop**.
3. Run the installer, open **Comfy Desktop**, read the terms it shows, and click **Install** if you accept them. No account is needed.

Disk space: about 5 GB for the app and 13 GB for the models (17 GB if a template also asks for the "base" model).

## 2. Get the models (once)

**First, download this one file by hand:**

| File | Size | Get it from | Put it in |
|---|---|---|---|
| `flux2-vae.safetensors` | 0.34 GB | https://huggingface.co/Comfy-Org/flux2-klein-4B/tree/main/split_files/vae | `ComfyUI/models/vae` |

Why by hand: the official tutorial links a copy of this file in a different repository, which is labelled **non-commercial**. The repository above is labelled Apache 2.0, which allows business use.

**Then** open ComfyUI, click **Templates** in the sidebar and open **FLUX.2 [Klein] 4B Distilled: Image Edit**. It lists any missing files and can download them:

| File | Size | Folder |
|---|---|---|
| `flux-2-klein-4b-fp8.safetensors` | 4.07 GB | `diffusion_models` |
| `qwen_3_4b.safetensors` | 8.04 GB | `text_encoders` |

Also open **FLUX.2 [Klein] 4B: Text to Image** and download anything else it lists.

The model folder is usually under `%LOCALAPPDATA%\Comfy-Desktop\ComfyUI-Shared` (paste that into File Explorer's address bar).

**If you get an "out of memory" error:** close games, browsers and other heavy apps, then try again. If it still fails, note the full message.

## 3. Make the three characters

Open the **Text to Image** template. Set the size to **768 wide × 1344 high**. Paste one prompt, run it several times, and keep the face you like best.

Change the wording of the style or clothes as you like. Keep the last two sentences, because they leave room for the headline and captions.

**Presenter**

```text
Modern semi-realistic 3D illustration for a technology company advertisement. An Indian woman in her late twenties, shoulder-length black hair, warm confident smile, smart blue blazer in colour #00ABFF over a white top. Natural adult proportions, soft studio lighting, clean and professional. Waist-up, facing the camera, standing in the middle of the frame. Plain very light blue background, empty space above the head and at the bottom. No text, no logos.
```

**Support agent**

```text
Modern semi-realistic 3D illustration for a technology company advertisement. An Indian man in his early thirties, short black hair, neat trimmed beard, friendly expression, blue polo shirt in colour #00ABFF, wearing a headset with a microphone. Natural adult proportions, soft studio lighting, clean and professional. Waist-up, facing the camera, standing in the middle of the frame. Plain very light blue background, empty space above the head and at the bottom. No text, no logos.
```

**Technical expert**

```text
Modern semi-realistic 3D illustration for a technology company advertisement. An Indian man in his forties, short dark brown hair, thin rectangular glasses, calm knowledgeable expression, dark charcoal sweater with a blue #00ABFF collar. Natural adult proportions, soft studio lighting, clean and professional. Waist-up, facing the camera, standing in the middle of the frame. Plain very light blue background, empty space above the head and at the bottom. No text, no logos.
```

## 4. Make the poses

Open the **Image Edit** template. Load the character picture you chose as the reference. Use this, swapping in one pose from the list:

```text
The same person as in the reference picture, with the same face, hair, clothes, art style, lighting and background. Change only the pose and expression: POSE. No text, no logos.
```

| # | POSE |
|---|---|
| 1 | smiling and waving hello |
| 2 | looking worried, hand on chin |
| 3 | pointing up and to the right with one finger |
| 4 | explaining with both hands open |
| 5 | working on a laptop, looking at the screen |
| 6 | showing a smartphone screen to the camera |
| 7 | surprised and delighted, both hands raised |
| 8 | giving a thumbs up |
| 9 | arms crossed, confident smile |
| 10 | inviting the viewer with an open hand towards the camera |

Always load the **original** picture as the reference, not the previous pose. That limits how far the face drifts.

Before keeping a picture, check the hands, the eyes, and that it still looks like the same person. Don't keep one that resembles a real, recognisable person.

Name the files so they sort well, for example `presenter-01-wave.png`.

## 5. Use them in Reel Maker

1. Copy the chosen pictures to the computer that runs Reel Maker.
2. In Reel Maker, add up to 10 under **Your photos** before clicking **Write script**.
3. In the editor, set a scene's layout to **Photo** and choose the picture. Claude cannot see the pictures, so check that each one matches its line.
