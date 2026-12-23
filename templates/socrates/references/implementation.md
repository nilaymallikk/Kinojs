# Implementation & Parallel Rendering Notes (Socrates V10)

## Dependencies
- Python 3.10+, `numpy`, `opencv-python` (`cv2`), `scipy` (`PchipInterpolator`), `Pillow` built with `raqm` (`features.check('raqm') == True`), `ffmpeg` and `ffprobe`.
- Bengali shaping font: `/usr/share/fonts/google-noto-vf/NotoSerifBengali[wght].ttf` (variable weight 500–850) + fallback serif for Greek/Latin symbols (`DejaVuSerif.ttf`).

## Recommended Module Import Pattern

```python
import sys, cv2, numpy as np
from pathlib import Path
sys.path.insert(0, "/home/nilaymallik/.codex/skills/socrates-documentary/scripts")

from painting import repair_mark, oil
from layers import cue, premul, art, ink, stamp, light_pass
from documentary import camera, project, grounded, gesture, halftone, globe, evidence
from socrates_motion import (
    auto_detect_neck_pivot, build_pivot_contact_sheet,
    puppet_head_bend, crowd_breathe, clean_ground_patch,
    walk_kinematics, living_object_motion,
    clamp_camera, pchip_camera, single_shot_cam,
    speech_callout, subject_halo, acting_plate_smooth,
)
```

## Prepare assets once

Work in source coordinates on copies. Inspect corner crops for generator marks, including the alpha channel. Use a mask drawn for the specific asset. Preserve inscriptions, source credits and archival evidence. If the mark crosses a silhouette or text, use a clean alternate source or reconstruct the layer and verify its alpha. Avoid fixed screen overlays.

```python
# uint8 BGR or straight BGRA, single-channel mask, 255 inside
clean = repair_mark(src, mask)  # small marks in irregular stone or sky
# For wood use repair_mark(src, mask, offset=(dx, dy)) with a reviewed
# same-grain donor and feathered mask. Keep the offset inside the source.
plate = oil(clean, env=True)  # opaque BGR scenery only
```

Use env=False for detailed illustrated scenes. Keep transparent cutouts separate and premultiply them only after repair. Cache each prepared background before pan, parallax and depth blur. The V10 filter blends 74% tangent-smoothed paint for environments or 43% for detailed scenes with the original. Fixed canvas grain prevents flicker. Compare the darkest and brightest frames at full size. Recompose clean text, evidence and dialogue after the camera move.

## Keep motion continuous

Compute t = (absolute_frame - scene_start_frame) / fps and d from the entire shared scene. Cue-local clocks control only the new reveal. Feed the same scene parameters to every worker. With puppet_head_bend set rigid_until to the bottom of the beard plus a small margin as a fraction of unpadded height. Defaults use at least .264 for standing, use .35 for seated figures when appropriate and bust=True for .81. The mask tapers over .115 of body height. The legacy peak_deg input is scaled by .55 then limited to 1.25–2.05 degrees. Pass a full-size face mask as protect to gesture. For reclining figures keep the face still with a soft breath. Check motion at the entry, peak, settle and adjacent frames either side of each cue. Compare the distance between eye, lip and beard after accounting for camera scale.

## Minimal V10 Walking + Multi-Directional Camera Example

```python
def render_walking_scene(bg_1920, walker_bgra, pivot, t, d, shot_id=31):
    # 1. Clean any baked ground/snow patch once at asset load time:
    # walker_bgra = clean_ground_patch(walker_bgra, bottom_frac=0.19)

    # 2. Multi-directional single-shot camera (starts left -> pulls wide -> tracks right)
    z, cx, cy = single_shot_cam(shot_id, t, d, focus=(1080, 500), has_tall_char=True)

    # 3. Background moves at 0.58x camera pan & 0.78x zoom for real 2.5D parallax
    bh, bw = bg_1920.shape[:2]
    bg_z = max(1.08 + 0.78 * (z - 1), 1.01 + max(abs((960 - cx) * z * 0.58) / 960, abs((540 - cy) * z * 0.58) / 540))
    frame = cv2.warpAffine(
        bg_1920,
        np.float32([[bg_z, 0, 960 - bw * bg_z / 2 + (960 - cx) * z * 0.58],
                    [0, bg_z, 540 - bh * bg_z / 2 + (540 - cy) * z * 0.58]]),
        (1920, 1080), borderMode=cv2.BORDER_REPLICATE,
    )

    # 4. Walk cycle + smooth stabilized Head Bend
    dx, dy, wsc, phase, amp = walk_kinematics(t, d, dx=-420, dy=12, sc0=0.95, sc1=1.04, freq=1.35, bob=11.0)
    pose = puppet_head_bend(walker_bgra, pivot, t, d, walk_phase=phase, walk_amp=amp)

    # 5. Project into camera space + grounded contact shadow beneath feet
    sx = 960 + (1420 + dx - cx) * z
    sy = 540 + (1010 + dy - cy) * z
    stamp(frame, pose, sx, sy - (pose.shape[0] / 2 - 34) * z * wsc, scale=z * wsc)
    return frame
```

## Parallel Chunk Rendering Guidelines
- Split long timelines into `10`-shot chunks (`000.mp4`, `010.mp4`, ...) and render across **3–4 worker processes** (`ProcessPoolExecutor(max_workers=4)`), setting `cv2.setNumThreads(2)` and FFmpeg `-threads 3 -crf 16 -preset veryfast -g 90 -pix_fmt yuv420p` inside each worker to avoid RAM spikes while achieving `~50–60` aggregate fps (`12.5` min film in `~6–7` min).
- Join all chunks via FFmpeg concat demuxer (`-f concat -safe 0 -c copy -movflags +faststart`) with chapter metadata and exact audio stream copy, then assert `len(pts) == expected_frames` and `max(abs(i/30 - pts[i])) < 0.0001`.
- Never use `layers.nod()` for character head motion in new documentaries—it is retained only for backwards compatibility with legacy short-form scripts. Always use `socrates_motion.puppet_head_bend()`.
