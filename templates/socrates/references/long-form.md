# V10 visual techniques retained in V12

Follow [V12 direction](v12-direction.md) for performance, shot selection, effects, sound and delivery. The treatments below are optional examples.

Use the V10 frames below for facial motion, artwork cleanup and lighting. Older strips illustrate blocking, gait, camera paths and graphic effects. Keep the reference film, script and audio out of new productions.

![V10 jaw continuity, corner repairs and painted locations](v10-study.jpg)

- Top row, 162.3–164.43 seconds. Follow the eye, mouth, chin and beard as a group through the change of question. The last pair straddles the cue boundary. Keep the speaker’s pose running when the text changes.
- Middle row, 18.4, 34, 609.6 and 611.8 seconds. Inspect the lower right of the cup and title shots and follow the bed leg as the camera moves. Inspect each source with transparency over both light and dark backgrounds. Recheck repeated, mirrored, blurred and zoomed instances.
- Bottom row, 73, 145.8, 168.1 and 466.3 seconds. Compare museum evidence, temple, courtyard and crowd. Borrow the broad light, deep umber recesses, subdued ochre and selective detail of Jacques-Louis David’s *The Death of Socrates*. Adapt the architecture, palette and light direction to the new era. Preserve cooler outdoor light where appropriate. Keep the narrative subject brighter and sharper than the surrounding walls. Avoid a uniform brown tint.

---

## 1. Rich Environments & Grounded Staging (Zero Pale Backdrops)

![Head Bend, curved speech arrows, and rich environments](v9-headbend-dialogue.jpg)

1. **No flat white/parchment walls:** Stage every scene inside a real historical environment (`ENV-*`) graded with warm chiaroscuro vignette and subtle depth blur (`GaussianBlur` σ ≈ 1.9–2.4) so foreground characters pop cleanly. Reserve bright paper exclusively for framed archival documents (`DOC-*`) floating over the story environment.
2. **Ground every actor and prop:** Establish a perspective floor or tiled masonry terrace (`terrace` / `ground`) whenever a wide skyline or low horizon would leave feet floating over rooftops. Anchor contact shadows directly under soles, benches, or prop bases in world coordinates—never trust an image's transparent bounding box as a ground line. Mount held/table props (coins, latches, cups, scrolls) onto real stone ledges, tables, or wooden doors.
3. **Preserve strict conversational eyelines:** Before rendering, catalog every cutout's facing direction, gaze target, feet, head pivot, and hand pivot. Put a left-facing questioner on the right and the responding speaker on the left; split inward-looking student groups around a central seated teacher; keep characters on consistent screen sides on return visits. Only mirror figures whose text, insignia, and asymmetric props remain valid.
4. **In-scene dialogue callouts (`speech_callout()`):** When characters speak short memorable lines or questions, place shaped screen-space type beside the speaker's head over a soft dark readability mist (`mist`), connected by a curved quadratic-Bezier pointer arrow (`#e3f4ff` stroke with dark outline). Track the speaker's transformed head coordinate `(X_head, Y_head)` every frame so the arrow follows smoothly during camera pans and zooms without crossing faces.

---

## 2. Stable facial animation

1. Inspect each pose on a neck-pivot sheet. Locate the real joint and mark the lowest beard or chin pixel in unpadded coordinates. Split overlapping raised hands, staffs, hats held aloft and other props into their own layers. For an inseparable silhouette use a restrained whole-body lean.
2. Apply one rigid transform over the full head. Start the smooth falloff below the beard, finishing over the upper torso. Keep spine rotation and breathing uniform across the face. Avoid horizontal cuts, separate jaw motion and periodic nodding. Protect facial pixels when rotating a foreground arm.
3. Ease into a 1.25°–2.05° tilt with PCHIP, hold through the key word and let the listener respond before settling. Use one fixed pivot, facing, keyframe variant and onset per actor per continuous scene. Reuse those values across cue and chunk boundaries. Check the largest close-up and every direction reversal at playback speed and frame by frame.
4. **Crowds, reclining figures & painted plates:**
   - Give crowd cutouts (`G*`) staggered, ground-anchored breathing `≤ 2.2 px` (`crowd_breathe()`)—never distort faces with wide sine waves.
   - Keep reclining/swaddled/seated-base figures calm (`≤ 0.65%` vertical breath).
   - Animate flattened painted scenes (`S*`) with monotonic quintic/half-sine control-point drift (`acting_plate_smooth()`)—never multi-cycle back-and-forth oscillation.
   - Add localized elbow-pivoted forearm turns (`gesture()`) for pointing, pleading, or artisan tool taps (e.g., stonecutter mallet).

---

## 3. Character Walking, Marching, Pacing & Living Objects

![Barefoot snow walk, grounded march, alley walk, and decelerating hemlock pacing](v9-walking-action.jpg)

1. **Never freeze a striding pose:** Whenever a character or group cutout is in a walking, marching, stepping, or pacing pose—or narration describes movement—animate full traveling locomotion (`walk_kinematics()` + `puppet_head_bend(..., walk_phase=...)`):
   - **Organic forward translation:** Slightly pulsed on push-off (`u + 0.012 * sin(phase)`) along the scene path, with perspective scale progression (`sc0 → sc1`) when walking away or toward camera.
   - **Heel-strike vertical stride bounce:** Smooth double-frequency rise (`-bob * (0.5 - 0.5 * cos(phase))`, `7–12 px` for full-height figures).
   - **Articulated lower-leg & arm stride swing:** Subtle opposing left/right leg shear below the hip + counter-swinging arm/spear/cloak motion inside `puppet_head_bend()`.
   - **Vestibulo-ocular head stabilization:** Counter-bend the head by `-0.55 × gait_pitch` so the eyes stay steadily fixed forward while the torso sways naturally.
   - **Grounded moving shadow:** Keep the elliptical ground shadow sliding directly under the ground contact line (independent of vertical bounce so the feet lift cleanly off the shadow on each step).
   - **Decelerating fatigue mode (`decel=True`):** Use decaying stride frequency and amplitude when a character slows down, halts at a doorway, or walks with heavy legs.
2. **Clean baked ground/snow patches beneath feet:** Inspect every walking cutout at 100% zoom. If AI artwork baked a white snow patch or stone tile under bare feet, strip it cleanly with `clean_ground_patch()` (preserving warm skin tones connected to the ankles) so real toes step directly onto the painted terrain.
3. **Bring static objects to life (`living_object_motion()`):** Ships glide and pitch on waves (`ship`), hanging chains/shackles swing gently (`pendulum`), plants/foliage sway in breeze (`sway`), animals give subtle smooth tilts (`tilt`), and standalone archival props drift gently in 2.5D parallax (`float`).

---

## 4. Multi-Directional Camera & Continuous Worlds

![Tracked rim glow, boy halo, subject halo with pointers, and continuous 2nd-vote world camera](v9-highlights-camera.jpg)

![Continuous camera staging across group, debate, family, and trial](v5-blocking.jpg)

1. **Eliminate slideshow cuts inside one location (Continuous Camera Worlds):**
   - Place 2–5 consecutive actors and props across a wide shared world (`x = 350..3700`) over one panoramic blurred backdrop (`pan = (cx - mid) * 0.34`) and tiled ground terrace (`floor()`).
   - Drive ONE continuous `PchipInterpolator` camera clock across all narration beats in that location: start close on a prop or speaker (`1.6–2.1×`), pull wide (`1.03–1.10×`) to establish spatial relationships, glide to the next actor or crowd, and even **boomerang back** to a previous figure so the viewer always knows where everyone stands.
2. **Never pan monotonously right-to-left (Multi-Directional Single-Shot Rig):**
   - For standalone shots, drive a 3–4 keyframe `PchipInterpolator` camera (`single_shot_cam()`) cycling across **8 distinct directions & compound patterns** so no consecutive shots repeat:
     1. Left zoom → pull back wide → push into Right (`L→Out→R`)
     2. Right high → sweep diagonally down-left (`R→DL`)
     3. Top-down crane tilt → pull back → focal push-in
     4. Bottom-up heroic reveal → settle wide → push to face
     5. Diagonal Bottom-Left → center breathe → zoom Top-Right
     6. Diagonal Top-Left → pull back → push Bottom-Right
     7. **Single-shot In-Out-In shift:** zoom in on subject A → pull back wide → change direction and zoom into subject B/detail within ONE shot
     8. Curved reverse arc (Right → high center → Left push-in)
   - Apply **true 2.5D depth parallax** across planes (`BG` moves at `0.58×` pan & `0.78×` zoom; `MG` characters at `1.00×`; `FG` props at `1.12×`).
   - **Hard framing guardrails:** Always clamp `(cx, cy)` via `clamp_camera()` so zero matte edge is ever exposed; cap zoom (`≤ 1.24×`) and keep `cy` in `[430, 560]` whenever a tall standing figure (`h > 65%`) is present so heads never clip the top frame edge; keep document magnifier shots gentle (`1.01–1.04×`); render all screen-space titles and speech bubbles AFTER camera projection.

---

## 5. Tracked Warm Rim Glows & Subject Halos (V8/V9 Emphasis)

Reserve high-impact warm light emphasis for 3–5 pivotal narrative moments per documentary (do not overuse on every shot):

1. **Optical-flow tracked rim glow or head halo on moving/painted shots:** Trace a tight polygon around the figure's head/torso on a reference frame, build a feathered gradient rim + gentle surround dim (`18%–31%`), and track forward/backward using `cv2.goodFeaturesToTrack` + `cv2.calcOpticalFlowPyrLK` + `cv2.estimateAffinePartial2D` anchored inside the upper face/head region so zero drift occurs during a subtle `7%–10%` push-in.
2. **In-scene subject halo + connecting pointer lines (`subject_halo()`):** Behind a central figure in a multi-person confrontation, fade in a soft golden circular halo (`radius ≈ 125 px × z`) while animating crisp thin golden lines extending cleanly toward linked figures on left and right.

---

## 6. Killer 0–4s Hook, 6 Graphic Variations & OCR Evidence

![Opening montage, freeze, torn headline, searchlight, print screen, focus, and word globe](v5-treatments.jpg)

1. **0–4s Opening:** `0–2s`: 20-image halftone flash montage (`3 frames/image`, `10 photos/sec`) matching average luminance with place/date locked cleanly in screen space. `2–4s`: shutter-flash freeze-frame popping the hero forward with a crisp `24 px` white contour outline over a contrasting circle and angled halftone backdrop while the main title slams in with brief overshoot and settles.
2. **6 Graphic Variations across the documentary:**
   - **Freeze-frame intro:** Motion → shutter flash → white-outlined cutout over halftone + name slam (reserve for a major introduction).
   - **Torn-paper headline:** Shape full headline on textured paper, split along shared procedural jagged seams into ~6 scraps, fly together from opposite edges in `< 0.7s`, hold, then rip apart (keep Bengali vowel marks perfectly registered across seams).
   - **Searching spotlight:** Start in darkness with continuous audio, trigger a heavy switch SFX, sweep a feathered spotlight cone across the setting, reverse once to lock on the title, then widen for a readable hold.
   - **Halftone print screen:** `halftone(photo, paper, pitch=14)` angled dot screen matching luminance on frozen/flash plates.
   - **Text depth focus:** Trade Gaussian blur, scale, and contrast between two shaped lines on the verbal pivot (`0.54s` rack), then resolve both cleanly.
   - **3D Word Sphere (`globe()`):** Project short thematic terms across latitudes of a tilted rotating sphere, depth-sorted back-to-front with dimmed/softened rear labels floating between two opposing speakers.

![Source search, lens lock, and exact line highlighted](v5-evidence.jpg)

3. **OCR-Verified Magnifying-Glass Evidence (`evidence()`):** Always use authentic primary-source screenshots (`1440×900` light-mode PNGs). Locate target lines via OCR and visually inspect exact pixels/punctuation before rendering. Pan the target line beneath a searching circular lens, widen into an oval reading loupe resampling **original full-resolution source pixels** via the inverse transform, and sweep translucent yellow strictly over the spoken words. Keep the panel framed over the story environment and protect surrounding text from lens/handle collisions.

---

## 7. Typography, Sound contrast & Locked Delivery QA

1. **Bengali & Multilingual Typography:** Shape every word through Pillow **RAQM / HarfBuzz** (or Chromium) using `Noto Serif Bengali` (or matching variable serif). Reveal whole words—never split conjuncts (`যুক্তাক্ষর`) or vowel marks (`কার`). Verify zero missing glyphs or tofu boxes (`▯`) at 1080p.
2. **Scene-specific sound design:** For a new mix, pull authentic foley, shutters, paper rips, switches, stone/crowd/room beds, impacts, and musical swells from `/data/YouTube/Documentary SFX` when available according to the action and dramatic space, duck music under speech, and run two-pass FFmpeg `loudnorm` to **`−14.0 LUFS`**, **`TP ≤ −1.0 dBTP`**, 48 kHz stereo AAC. For picture-only revisions, **copy the approved audio bit-for-bit (`-c:a copy`)** and assert identical SHA-256 hashes.
3. **Mandatory Two-Stage Visual & Technical QA:**
   - **Before full render:** Render a `20–30s` representative proof reel + 4-frame diagnostic strips of Head Bend close-ups, walking/marching shots, headroom, dialogue arrows, highlights, and document magnifiers. Inspect every strip visually and fix defects first.
   - **Full render & lock:** Render chunks in parallel (3–4 workers, `crf 16`, `-g 90`), join via concat demuxer with `-movflags +faststart` and chapter metadata from real narration timestamps, verify exact frame count and `max_pts_err < 0.0001 s`, inspect a 36-frame contact sheet (`Socrates-v9-contact.jpg` style), and write a checksum lock manifest only when the user requests a lock.
