# Kinojs

Kinojs is a Rust-first documentary and explainer video editor maintained by [Nilay Mallik](https://github.com/nilaymallikk).

The native desktop editor uses Rust, Slint, wgpu and FFmpeg. Python 3 runs the optional AI Director planner. Kinojs targets Fedora first and ships as an **x86_64 AppImage**.

![Kinojs on Fedora showing the Socrates documentary, media bin, layered timeline and transform inspector](docs/images/kinojs-socrates.png)

*Editing a 48-second sequence from the Socrates documentary on Fedora. Eight video clips, four image overlays and a separate audio track are editable on the timeline.*

## Try the native editor

Download the [x86_64 AppImage](https://github.com/nilaymallikk/Kinojs/raw/refs/heads/main/release/Kinojs-x86_64.AppImage) and [checksum](release/SHA256SUMS) built from [this source snapshot](https://github.com/nilaymallikk/Kinojs/tree/c9603ab2cd01e4ff26a2c42b6526141614bfd4fb). The [previous Electron editor](https://github.com/nilaymallikk/Kinojs/tree/43c573557d7dc19e4663188401e7b13d7271a657) is archived under `v0.1.0`. If downloaded through Git LFS, run `git lfs pull` first. Make the AppImage executable and launch it from your file manager. Python 3 is required for Director. A system FFmpeg executable is required for the optional thumbnail preview.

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

## Build AppImage (Linux x86_64)

```bash
scripts/kinojs-appimage.sh
```

Output: `dist/Kinojs-x86_64.AppImage` and `dist/SHA256SUMS`.

On an active Linux desktop, run `scripts/verify-kinojs.sh` with FFmpeg, ffprobe and Python 3 installed. It checks the packaged checksum, opens the editor in a temporary profile, exercises Director review and undo, exports a short fixture and decodes both tracks. Pass the AppImage path as the first argument to check another build alongside its SHA256SUMS.

## Licensing & Attribution

This branch preserves the upstream engine, project format, and edit history while giving Kinojs its own application identity, preferences, model storage, automation endpoint, and release feed. Keep a backup when opening projects from another version.

Kinojs is based on [Concat](https://github.com/jub0t/Concat/tree/08b59d72020972f5a4b31b2aa9c2ca268c5fdb25). The [upstream fork](https://github.com/nilaymallikk/Concat) tracks the original project separately. This is an independent modified version. Concat and its marks belong to their respective owners. Original notices, [AGPL license](LICENSE), [third-party credits](THIRD_PARTY_NOTICES.md), and [upstream documentation](UPSTREAM.md) are preserved.
