# Kinojs 0.1.0 for Linux x86_64

Kinojs is a local desktop editor for documentary rough cuts, explainers and shorts. This is a development release. It includes a personal demonstration based on the owner's Socrates artwork, Bengali narration and ambience, plus a copy of the Socrates skill. Keep the packages private until you have cleared the sample media, skill and dependency rights for redistribution.

## Start on Fedora

Run the executable AppImage in release, or launch release/linux-unpacked/kinojs. The RPM is unsigned and declares a system FFmpeg dependency. Both packages use ffmpeg and ffprobe from PATH and need an FFmpeg build with libx264 or libopenh264. Local transcription also needs uv and a network connection for initial dependencies and model weights. Key storage requires a working desktop keyring.

For source development, use Node 24, npm ci and npm start. Run npm test for automated tests and npm run package for both builds. The Vite-only server provides a UI preview. Native file dialogs, connections, project persistence for imported files and exports need Electron.

## First edit

1. Click the project name for New project, Open project, Save as, Load example or New from folder. The current timeline autosaves locally, replacing the last session. Save a separate .kino.json before changing projects. Keep linked media in place.
2. Choose a folder containing images, footage, audio and a .txt, .md or .srt file. Only one script is loaded, with preference given to filenames containing “script”. Keep it clean of unrelated downloads. Name the main voice file voiceover.wav or narration.mp3 for reliable detection.
3. Select a locked template and choose Assemble locally or connect a model to plan the cut. The offline assembler appends to the timeline, uses filename order, repeats short visual sets, uses narration length, puts a second audio file under the narration and estimates caption timing. Empty visual tracks produce a dark background. Check the script, credits, framing and sound before publishing.
4. Click a clip to open Inspector. Drag its center to move or either edge to trim. Use S to split, Delete to remove, Space to play, arrows to step a frame, Ctrl+Z to undo and Ctrl+Shift+Z to redo. Drag media into the timeline or click it to add at the playhead. Overlapping pictures stack in insertion order. Lock a track or clip before an agent run to preserve it.
5. Switch between 16:9 and 9:16 from Preview. Adjust X, Y and scale manually to reframe. Export H.264 MP4 at 720p, 1080p, 1440p or 2160p with 30 fps timing. Re-exporting reuses completed 30-second picture segments retained in the local cache for up to seven days of inactivity. The final audio mix and join run again. OpenTimelineIO export carries timing and external links. Kinojs effects and titles are custom metadata there.
6. YouTube Ready takes a frame from the visual track. Choose a timestamp, edit the headline, title, description and tags, then save PNG and TXT separately. Nothing is uploaded. The local draft uses timeline text and script. AI generation sends project text, not the rendered pixels or audio.

## Editing with AI

- Settings or the connection picker opens model selection. Local tools are deterministic. Try “Build rough cut”, “Title: The beginning”, or use Fix with AI on a selected clip with “zoom 12%”, “duration 4”, “center”, or “volume 30%”.
- Sign in separately using the installed Codex, Claude Code, Antigravity or Pi CLI. Kinojs launches the existing binary. Codex uses app-server discovery with a cache fallback. Pi and Antigravity report their model lists. Claude Code uses its default or a manual model ID. Availability and charges depend on the account. Ollama uses localhost port 11434. API expects an OpenAI-compatible base URL including /v1. Discovery lists whatever that endpoint reports, including potentially incompatible models.
- The API and Ollama can stream individual edit commands. CLI plans arrive as a batch and are applied one command at a time. The activity view supports pause, stop, approval, skip, undo step and undo run. Stopping application does not refund inference. Later manual changes are preserved on run rollback. Chapter progress is estimated from Markdown headings.
- T3 Code and Orca can use the local MCP configuration shown in Settings while the app is running. The propose_edit tool requests a title or a change to a selected clip. Each proposal requires approval. The app does not install or modify another application's settings.
- Connected writing, planning, skill adaptation and publishing requests may send project text, asset names, captions, template guidance and prompts to a provider. Only use trusted project inputs and providers. Verify facts, licenses, costs and terms before proceeding. Never include credentials in project text.
- ElevenLabs uses a separately supplied API key and voice ID. Generate voiceover requires confirmation. The audio and alignment JSON are saved under Music/Kinojs. Check language support before purchasing speech. For timed captions use an SRT or run local Whisper from Captions.
- Templates → Adapt skill reads up to 20,000 characters of Markdown. A connected model can draft settings. Local mode suggests editable defaults. Confirm a new version and use Check timeline for aspect, title length and shot length. Skill code is never run. Template guidance cannot guarantee a specific directing style.

## Implementation limits

React, TypeScript, Tailwind, Zustand, Zod, SQLite, HyperFrames' GSAP frame adapter and FFmpeg are integrated. The compositor uses Canvas and Chromium media decoding. The Python Whisper sidecar communicates over standard I/O. There is no Pixi/WebCodecs proxy pipeline, FastAPI service, full ACP support, automatic research or fact-checking, object tracking, advanced rigging, automated template repair or generated footage. Wikimedia image search depends on service availability and results need individual review. Long renders, uncommon codecs, large numbers of simultaneous audio inputs and hardware-specific Linux configurations need broader testing.
