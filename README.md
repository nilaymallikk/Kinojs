<p align="center">
  <img src="assets/icons/kinojs.png" alt="Kinojs logo" width="112">
</p>

<h1 align="center">Kinojs</h1>

<p align="center">A native Linux video editor for documentaries, explainers and shorts.</p>

<p align="center">
  <a href="https://github.com/nilaymallikk/Kinojs/releases/latest/download/Kinojs-x86_64.AppImage"><strong>Download AppImage for Linux x86_64</strong></a> ·
  <a href="https://github.com/nilaymallikk/Kinojs/releases/latest/download/SHA256SUMS">SHA256SUMS</a> ·
  <a href="https://github.com/nilaymallikk/Kinojs/releases/latest">Release notes</a>
</p>

Start with a voiceover and a folder of images. AI Director can arrange a rough cut to match the narration. Review each shot, adjust framing and timing on the timeline, and export your edit. Local planning works without a model account.

![Kinojs on Fedora showing the Socrates documentary, media bin, layered timeline and transform inspector](docs/images/kinojs-socrates.png)

## Run on Linux

Kinojs targets Fedora on x86_64. Download the AppImage and checksum above, then run these commands in the download folder.

```bash
sha256sum -c SHA256SUMS &&
chmod +x Kinojs-x86_64.AppImage &&
./Kinojs-x86_64.AppImage
```

The AppImage runs directly. Install Python 3 to use AI Director and FFmpeg for the optional thumbnail preview. Back up projects before opening them in a different version.

## First edit

1. Create a project, set its aspect ratio and open **AI Director** in the title bar. Choose 16:9 for a documentary or 9:16 for a short.
2. Use **Folder** or the media bin to import a voice recording and visuals. Number images in the intended order. Name the narration file `voiceover.wav` or `narration.mp3`.
3. Choose **Local**, a style and **Review each**. Leave the prompt empty and press **Plan**. Local mode appends a rough cut in filename order, using the narration length when available. It may repeat visuals. It does not understand their content.
4. Apply or skip each shot, or switch to auto apply. Select a clip and try `zoom 8%` or `volume 60%`. Try `title: Athens` to place editable text at the playhead. Modify the result in the native inspector.
5. Pause or stop further edits as needed. Undo step and Undo run use native history and stop at intervening manual edits. Locked lanes can block placement. Stop discards pending edits but cannot guarantee cancellation of an external provider request.

## Models and templates

Use the installed, signed-in Codex, Pi, Claude Code or Antigravity CLI, local Ollama, or an OpenAI-compatible endpoint configured with `KINO_API_URL` and `KINO_API_KEY`. Use Refresh for reported models. Claude Code takes its default or a typed model ID. Model lists do not guarantee access. Connected planners receive project metadata including file paths, script text, instructions and template guidance. Charges depend on the provider.

The inherited [MCP interface](docs/MCP.md) supports clients such as T3 Code and Orca on separate projects. Use Director inside Kinojs for changes to the visible timeline. The planner returns a list, then the editor applies its commands individually.

Seven built-in style presets control shot length, pan, zoom and guidance. To customize an existing preset, place `SKILL.md` under `~/.config/kinojs/templates/<slug>/` (for example `vox-explainer`). The planner reads the first 3,000 characters. Optional `settings.json` fields are `shot_seconds`, `zoom` and `pan`. These presets do not automatically rig characters or generate historical maps.

## Writing and publishing

- **Script** saves Markdown to `kinojs-director/script.md`. Local mode uses an outline. Select a connected model for original writing.
- **Voice** uses ElevenLabs credits when `ELEVENLABS_API_KEY` is configured. Optional settings are `ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID`. A nonempty prompt takes precedence over the script, so clear the prompt to use the script.
- **YouTube Ready** writes draft titles, chapters, descriptions, tags and thumbnail concepts under `kinojs-youtube/`. The optional preview crops the first available still to 1280×720. Verify rights, facts and chapter times. Nothing is uploaded.

## Build the AppImage from source

The editor uses Rust, Slint, wgpu and FFmpeg. From the repository root on Linux x86_64, run

```bash
scripts/kinojs-appimage.sh
```

The build creates `dist/Kinojs-x86_64.AppImage` and `dist/SHA256SUMS`.

On an active Linux desktop, run `scripts/verify-kinojs.sh` with FFmpeg, ffprobe and Python 3 installed. It checks the packaged checksum, opens the editor in a temporary profile, exercises Director review and undo, exports a short fixture and decodes both tracks. Pass the AppImage path as the first argument to check another build alongside its SHA256SUMS.

## Licensing & Attribution

This branch preserves the upstream engine, project format, and edit history while giving Kinojs its own application identity, preferences, model storage, automation endpoint, and release feed.

Kinojs is based on [Concat](https://github.com/jub0t/Concat/tree/08b59d72020972f5a4b31b2aa9c2ca268c5fdb25). The [upstream fork](https://github.com/nilaymallikk/Concat) tracks the original project separately. This is an independent modified version. Concat and its marks belong to their respective owners. Original notices, [AGPL license](LICENSE), [third-party credits](THIRD_PARTY_NOTICES.md), and [upstream documentation](UPSTREAM.md) are preserved.
