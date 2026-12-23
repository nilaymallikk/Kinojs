# Kinojs

A Fedora-first native AI documentary and explainer video editor built on [Concat](https://github.com/jub0t/Concat) (`08b59d72`). The desktop application uses Rust, Slint, wgpu, and FFmpeg. The Kinojs Linux distribution target is **x86_64 AppImage only**.

## Key Features

- **Full Manual + AI Editing**: Every clip, keyframe, camera move, title, caption, mask, and audio track placed by AI uses Concat's native command engine and undo history, so anything can be adjusted manually or revised by AI.
- **Watch AI Edit Live**: Toggle **AI Director** from the title bar to watch edits land on the timeline step by step with playhead tracking, **Review each** / **Auto apply**, **Apply**, **Skip**, **Pause/Resume**, **Stop**, **Undo step**, **Undo run**, and lane/clip lock protection.
- **Bring Your Own AI Subscriptions & Models**: Connects to **Codex**, **Claude Code**, **Pi**, **Antigravity**, **Ollama**, **OpenAI-compatible APIs** (`KINO_API_URL`, `KINO_API_KEY`), plus **T3 Code / Orca** via the built-in MCP server (`Kinojs-x86_64.AppImage --mcp`), with live model discovery.
- **Locked Documentary Templates**: Ships with **Socrates**, **Dostoevsky**, **Vox Explainer**, **Archive**, **Historical Maps**, **Cinematic Biography**, and **Short (9:16)** templates, and loads custom locked skill templates from `~/.config/kinojs/templates/<slug>/SKILL.md` (and optional `settings.json`).
- **Production Folder, Script & ElevenLabs Voiceover**: Import an entire documentary folder (stills, footage, audio, and script) in one click, generate documentary scripts, and synthesize narration via ElevenLabs (`ELEVENLABS_API_KEY`, optional `ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID`).
- **YouTube Ready**: Analyzes the edited timeline, titles, media, and script to generate A/B/C titles, SEO descriptions, exact timeline chapter timestamps, tags, thumbnail concepts, and a 1280×720 thumbnail preview in `<project>/kinojs-youtube/`.
- **16:9 & 9:16 Multi-Quality Export**: Native hardware-accelerated compositing and 720p–4K export.

## Build AppImage (Linux x86_64)

```bash
scripts/kinojs-appimage.sh
```

Output: `dist/Kinojs-x86_64.AppImage` and `dist/SHA256SUMS`.

## Licensing & Attribution

This branch preserves the upstream engine, project format, and edit history while giving Kinojs its own application identity, preferences, model storage, automation endpoint, and release feed. Keep a backup when opening projects from another version.

This is an independent modified version. Concat and its marks belong to their respective owners. Original notices, [AGPL license](LICENSE), [third-party credits](THIRD_PARTY_NOTICES.md), and [upstream documentation](UPSTREAM.md) are preserved.
