---
name: socrates-documentary
description: >-
  Create or revise faceless illustrated history documentaries in the Socrates V12 style
  (formerly History in Layers, also Socraties documnetry). Use for Bengali or multilingual
  voiceover-led edits with painted locations, expressive character gestures, varied framing,
  continuous 2.5D camera moves, evidence reveals and contrasting sound environments.
---

# Socrates Documentary

Use **V12** as the creative reference. The local master is `/data/YouTube/Bongodesh/সক্রেটিস/Socrates-Documentary-v12.mp4`. V12 builds on V10. V11’s rewritten narration and recut timeline are excluded. Respect the user’s chosen base, preserve earlier exports and use a new version path. Keep the presenter off screen.

Read [V12 direction](references/v12-direction.md) and inspect the [V12 study sheet](references/v12-study.jpg) first. Apply this direction over older examples wherever they differ. For new topics transfer the techniques, replacing the original people, script, images and audio with topic-specific material.

## Five decisions for every sequence

1. Stage a motivated action with a readable reaction. Check joint pivots, contact, release, occlusion and eyelines. Keep subtle breathing secondary.
2. Vary shot sizes. Start around 25% wide, 30% medium, 20% facial close-up, 15% extreme object detail and 10% evidence or graphics. Adjust for the story.
3. Direct attention through point of view, shoulders, foreground masks, matched landmarks, changes of light and causal diagrams. Use graphic effects selectively.
4. Give each location a sound identity. Thin the mix at emotional peaks and bring music back deliberately. Preserve narration unless the user requests a rewrite.
5. Plant clues, delay the reveal until the spoken cue, show its consequence and leave room for doubt when the historical record is uncertain.

## Visual foundation

1. **Oil-painted environments.** Inspect all source corners, including transparent props. Repair confirmed generator marks on working layers before animation. Apply the David-inspired oil treatment to scenery once before camera projection. Keep faces, evidence and typography clear. Ground objects physically and reserve bright paper for documents.
2. **Stable head motion.** Move the whole face, jaw and beard together. Blend below the collar. Use a restrained 1.25°–2.05° turn, hold and settle on one continuous scene clock. Protect the head from arm gestures. Check the last and first frames of adjacent cues even if they land in different render chunks. Follow the [V10 implementation](references/implementation.md).

3. **Real Character Walking, Marching, Pacing & Living Objects:** Any figure in a striding/walking/marching pose MUST move across the scene with a synchronized 4-layer gait (`walk_kinematics()` + `puppet_head_bend(..., walk_phase=...)`): organic push-off translation, heel-strike vertical stride bounce, subtle opposing lower-leg/arm swing warp, vestibulo-ocular head stabilization, and grounded shadow tracking (plus decelerating fatigue pacing when narrated). Strip baked ground/snow patches beneath bare feet (`clean_ground_patch()`). Give standalone props subtle 2.5D life (`living_object_motion()`: rocking ships, swaying chains/plants, floating parallax).
4. **Multi-Directional, Multi-Beat Camera & Continuous Worlds (Zero Slideshow Cuts):**
   - **Continuous camera worlds:** Group consecutive phrases in the same setting into one extended panoramic world (`x = 350..3700`) over a shared environment and perspective ground plane, driven by one `PchipInterpolator` camera clock so the camera pans, zooms in, pulls back, and moves to the next actor without slideshow cuts.
   - **Varied multi-directional single-shot moves:** Never pan monotonously right-to-left. Choose by narrative intent from the 8 multi-waypoint trajectories (`single_shot_cam()`): L→R, R→L, top-down crane, bottom-up heroic tilt, diagonals, curved arcs, and **zoom-in → pull-back → re-zoom from an opposite direction inside one shot**. Enforce true 2.5D parallax (`BG 0.58×`, `MG 1.00×`, `FG 1.12×`), strict matte-edge clamping (`clamp_camera()`), and tall-character headroom protection.
5. **Strict Blocking, Eyelines & Return-Visit Continuity:** Audit every cutout's facing direction, gaze axis, and feet before rendering. Split inward-looking groups around a central seated figure; keep speakers facing their actual listener; keep characters on consistent screen sides across return visits; mirror figures only when text/insignia/handed props are unaffected.
6. **Optional dialogue callouts.** Place short spoken quotes beside the active speaker's head (`speech_callout()`) over a soft dark readability mist, linked by a quadratic-Bezier curved arrow dynamically tracking transformed screen-space head coordinates through camera pans and zooms. Always composite display typography and speech callouts in screen space AFTER camera projection.
7. **Tracked Warm Rim Glows & Subject Halos:** Highlight key emotional or conceptual reveals with optical-flow-tracked silhouette rim glow + gentle background dim, or a warm golden circular halo behind the subject with animated connecting pointer lines (`subject_halo()`), paired with a subtle `7%–10%` push-in.
8. **Opening and optional graphic treatments.** Use the following as a menu. Keep a strong existing opening intact.
   - **Flash montage option.** 20-image `10 photos/sec` halftone flash montage (`0–2s`) with locked place/date → shutter-flash freeze-frame with bold white contour outline and name slam (`2–4s`).
   - **Choose sparingly from these variations.** Freeze-frame intro, 6-piece torn-paper headline assembly/rip, searching spotlight with switch SFX, 14 px angled halftone print screen, two-line text depth focus rack, and 3D rotating word sphere.
   - **Exact source highlighting (`evidence()`):** Verify real source passages via OCR + visual inspection, search with a circular lens, widen into a reading loupe resampling original high-res scan pixels, and sweep yellow strictly across the exact spoken words.
9. **Sound and delivery.** Use the V12 sound guide. Master new mixes at 48 kHz stereo AAC, −14 LUFS and ≤ −1 dBTP. Copy audio unchanged for picture-only edits.

## End-to-End Production Workflow

Copy this checklist when producing a new documentary or revising an existing one:

```text
Socrates Documentary V12
- [ ] Step 1: Audit voiceover, script, artwork cutouts, environments, and primary-source scans
- [ ] Step 2: Inspect and repair source marks, cache painted plates, run neck-pivot auto-detection & inspect contact sheet (fix arms/staffs/masks; clean foot patches)
- [ ] Step 3: Map cue sheet — clue, action, release, shot size, camera, reveal word, sound transition and exit pose
- [ ] Step 4: Inspect OCR-verified bounding boxes on every primary-source screenshot
- [ ] Step 5: Build layered SFX + music mix (or lock existing approved audio) -> verify -14 LUFS / <= -1.0 dBTP
- [ ] Step 6: Render 20–30s representative V12 proof reel + diagnostic frame strips -> visually inspect & fix before full render
- [ ] Step 7: Render all chunks in parallel (3–4 workers), join with +faststart & chapters, check PTS, chapter markers and narration sync. Hash copied audio only
- [ ] Step 8: Visually inspect 36-frame contact sheet & key decoded frames -> save a new version. Lock only on request.
```

## Reusable Python modules inherited from V10

Add `scripts/` to `sys.path` and reuse these project-independent modules (dependencies: `numpy`, `opencv-python`, `scipy`, `Pillow` with RAQM, `ffmpeg`/`ffprobe`):

- [scripts/painting.py](scripts/painting.py) prepares source layers with `repair_mark` and `oil`.
- **[scripts/socrates_motion.py](scripts/socrates_motion.py)** — V10 motion helpers: `auto_detect_neck_pivot`, `build_pivot_contact_sheet`, `puppet_head_bend`, `crowd_breathe`, `clean_ground_patch`, `walk_kinematics`, `living_object_motion`, `clamp_camera`, `pchip_camera`, `single_shot_cam`, `speech_callout`, `subject_halo`, `acting_plate_smooth`.
- **[scripts/documentary.py](scripts/documentary.py)** — Long-form compositing & graphic treatments: `camera` (PCHIP), `project`, `grounded`, `gesture`, `halftone`, `globe`, `evidence`.
- **[scripts/layers.py](scripts/layers.py)** — Core premultiplied BGRA primitives: `cue`, `premul`, `art`, `ink` (RAQM/HarfBuzz Bengali shaping), `stamp`, `light_pass`.

## Mandatory Visual & Technical QA Gate

Check the applicable items below. Decode the complete export and review the changed sequences. Verify contact frames, sound contrast, and reveal timing. Report any unverified items.
- **Visual strips BEFORE full render:** Inspect (1) neck-pivot contact sheet, (2) jaw, beard and collar close-ups across cue boundaries (zero collar seam, zero shaking, held props steady), (3) 4-frame walking/marching strips (feet grounded, zero baked snow/ground patch, full headroom), (4) dialogue arrows tracking moving speakers, (5) OCR highlight landing on exact source words, (6) Bengali conjuncts (`যুক্তাক্ষর`) and vowel marks legible with zero tofu boxes.
- **Technical checks AFTER final join:** Verify `1920×1080`, `30/1 fps`, exact frame count, `max_pts_error < 0.0001 s`, zero unintended black frames (`< 25` luma outside planned spotlight switch cues), chapter count, encoded loudness (`≈ −14 LUFS`, `≤ −1.0 dBTP`) or bit-for-bit audio SHA-256 match on picture revisions, and deliver the master MP4 + highlights reel covering the changed scenes + 36-frame contact sheet + `qa.json`.

## Detailed References (Read Before Authoring Scenes)

- **[references/long-form.md](references/long-form.md)** — Supporting V10 techniques for blocking, Head Bend, walking, multi-directional camera, highlights, sound, and visual study strips (`v9-headbend-dialogue.jpg`, `v9-walking-action.jpg`, `v9-highlights-camera.jpg`, `v5-blocking.jpg`, `v5-treatments.jpg`, `v5-evidence.jpg`).
- **[references/implementation.md](references/implementation.md)** — Code patterns, performance tips, parallel worker rendering, and RAQM Bengali typography setup.
- **[references/derinkuyu.md](references/derinkuyu.md)** & **[references/motion.md](references/motion.md)** — Secondary motion craft and vertical 9:16 short-form reference study.
