"""Socrates Documentary (V10) — Project-independent motion, camera,
walking, dialogue callout, and tracked highlight engine.

Dependencies: numpy, opencv-python (cv2), scipy (PchipInterpolator), Pillow (RAQM).
Canvas convention: uint8 BGRA or BGR; character/prop sprites are premultiplied BGRA
with optional transparent border padding (default pad=34 px).
"""
import functools
import math
from pathlib import Path
import cv2 as c
import numpy as np
from scipy.interpolate import PchipInterpolator
from layers import cue, ink, stamp

W, H = 1920, 1080
MW, MH = 48, 64


def smoothstep(edge0, edge1, x):
    u = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def quintic(u):
    u = min(1.0, max(0.0, float(u)))
    return u * u * u * (10.0 + u * (-15.0 + 6.0 * u))


# ---------------------------------------------------------------------------
# 1. Anatomical Neck Pivot Detection & Visual QA Contact Sheet
# ---------------------------------------------------------------------------
def auto_detect_neck_pivot(rgba, body_type="standing"):
    """Estimate (px_frac, py_frac, head_rx_frac, band_frac) in unpadded sprite coords.
    Always inspect with build_pivot_contact_sheet() before full render and override any
    character holding a raised mask, spear, or arm near head height.
    """
    h, w = rgba.shape[:2]
    alpha = (rgba[:, :, 3] > 30).astype(np.uint8)
    py_map = {"bust": 0.68, "seated": 0.255, "kneeling": 0.30, "standing": 0.20}
    py_f = py_map.get(body_type, 0.20)
    band_f = 0.085 if body_type == "bust" else 0.055

    y0 = int(h * 0.03)
    y1 = max(y0 + 10, int(h * py_f))
    band = alpha[y0:y1, :]
    num, _, stats, cent = c.connectedComponentsWithStats(band)
    if num > 1:
        best = 1 + int(np.argmax(stats[1:, c.CC_STAT_AREA]))
        px_f = float(cent[best][0]) / w
        rx_f = max(0.14, min(0.42, float(stats[best, c.CC_STAT_WIDTH]) / (2.0 * w) * 1.15))
    else:
        px_f, rx_f = 0.50, 0.20
    return (round(px_f, 3), round(py_f, 3), round(rx_f, 3), band_f)


def build_pivot_contact_sheet(image_paths, out_jpg, pivots=None, cols=8):
    """Render a labeled contact sheet showing every character's neck pivot (red dot)
    and collar line so pivots can be visually audited in one pass.
    """
    paths = [Path(p) for p in image_paths]
    rows = max(1, (len(paths) + cols - 1) // cols)
    cw, ch = 220, 260
    sheet = np.full((rows * ch, cols * cw, 3), 240, np.uint8)
    detected = {}
    for idx, p in enumerate(paths):
        im = c.imread(str(p), c.IMREAD_UNCHANGED)
        if im is None or im.ndim != 3 or im.shape[2] != 4:
            continue
        k = p.stem
        piv = (pivots or {}).get(k) or auto_detect_neck_pivot(im)
        detected[k] = piv
        h, w = im.shape[:2]
        r_i, c_i = divmod(idx, cols)
        sc = min((cw - 16) / w, (ch - 32) / h)
        nw, nh = max(1, int(w * sc)), max(1, int(h * sc))
        alp = im[:, :, 3:4] / 255.0
        comp = (im[:, :, :3] * alp + 235 * (1 - alp)).astype(np.uint8)
        comp = c.resize(comp, (nw, nh), interpolation=c.INTER_AREA)
        ox = c_i * cw + (cw - nw) // 2
        oy = r_i * ch + 24 + (ch - 32 - nh) // 2
        sheet[oy:oy + nh, ox:ox + nw] = comp
        px_d = ox + int(piv[0] * nw)
        py_d = oy + int(piv[1] * nh)
        c.circle(sheet, (px_d, py_d), 5, (0, 0, 255), -1)
        c.line(sheet, (ox, py_d), (ox + nw, py_d), (0, 180, 255), 1)
        c.putText(sheet, f"{k} ({piv[0]:.2f},{piv[1]:.2f})", (c_i * cw + 6, r_i * ch + 18),
                  c.FONT_HERSHEY_SIMPLEX, 0.43, (20, 20, 20), 1, c.LINE_AA)
    c.imwrite(str(out_jpg), sheet, [int(c.IMWRITE_JPEG_QUALITY), 92])
    return detected


# ---------------------------------------------------------------------------
# 2. Smooth C2 Puppet Head Bend + Spine Bend + Walk Stride Mesh Warp
# ---------------------------------------------------------------------------
@functools.lru_cache(48)
def _base_grid(ww, hh):
    y, x = np.mgrid[0:hh, 0:ww].astype(np.float32)
    return x, y


@functools.lru_cache(128)
def _puppet_masks(px_f, py_f, rx_f, band_f, ww, hh, pad, low, bust):
    bw = max(1.0, ww - 2.0 * pad)
    bh = max(1.0, hh - 2.0 * pad)
    px = pad + px_f * bw
    py = pad + py_f * bh
    rx = rx_f * bw
    band = band_f * bh
    foot_y = hh - pad

    gy, gx = np.mgrid[0:MH, 0:MW].astype(np.float32)
    gx = gx * (ww - 1) / (MW - 1)
    gy = gy * (hh - 1) / (MH - 1)

    # Keep all facial landmarks together through the beard, then flex the collar.
    w_head = smoothstep(pad+bh*(low+.115), pad+bh*low, gy)
    s_up = np.clip((foot_y-gy)/bh, 0., 1.)
    w_spine = smoothstep(.02, .16 if bust else .68, s_up)

    hip_y = pad + 0.54 * bh
    w_leg = (smoothstep(hip_y - 0.08 * bh, hip_y + 0.14 * bh, gy) *
             smoothstep(hh - pad * 0.2, foot_y - 0.04 * bh, gy)).astype(np.float32)
    leg_side = np.tanh((gx - px) / max(12.0, 0.14 * bw)).astype(np.float32)

    shoulder_y = pad + (low + .05) * bh
    w_arm = (smoothstep(shoulder_y - 0.05 * bh, shoulder_y + 0.14 * bh, gy) *
             smoothstep(hip_y + 0.18 * bh, hip_y - 0.06 * bh, gy) *
             smoothstep(rx * 0.55, rx * 1.45, np.abs(gx - px))).astype(np.float32)
    return gx, gy, px, py, foot_y, bh, bw, w_head, w_spine, w_leg, leg_side, w_arm


@functools.lru_cache(512)
def _head_keyframe_curve(duration_q, onset_q, peak_deg_q, direction, variant):
    d = max(0.6, duration_q / 100.0)
    peak = peak_deg_q / 10.0
    mag = min(2.05, max(1.25, abs(peak)*.55)) if peak else 0.
    sgn = 1.0 if peak > 0 else (-1.0 if peak < 0 else float(direction))

    t1 = min(d * 0.34, max(0.25, onset_q / 100.0))
    t2 = min(d * 0.58, t1 + min(1.35, d * 0.32))
    t3 = min(d * 0.78, t2 + min(0.85, d * 0.22))

    if variant == 0:
        ts = [0.0, t1 * 0.45, t2, t3, d]
        h_vals = [0.0, sgn * mag * 0.22, sgn * mag, sgn * mag * 0.88, sgn * mag * 0.25]
        s_vals = [0.0, sgn * 0.25, sgn * 0.85, sgn * 0.72, sgn * 0.20]
    elif variant == 1:
        ts = [0.0, d * 0.28, d * 0.48, d * 0.78, d]
        h_vals = [0.0, sgn * mag * 0.82, sgn * mag * 0.75, -sgn * mag * 0.45, -sgn * mag * 0.32]
        s_vals = [0.0, sgn * 0.65, sgn * 0.55, -sgn * 0.40, -sgn * 0.25]
    else:
        ts = [0.0, d * 0.22, d * 0.56, d * 0.82, d]
        h_vals = [-sgn * mag * 0.25, 0.0, sgn * mag * 0.90, sgn * mag * 0.78, sgn * mag * 0.40]
        s_vals = [-sgn * 0.20, 0.0, sgn * 0.75, sgn * 0.65, sgn * 0.35]

    ct, ch, cs = [ts[0]], [h_vals[0]], [s_vals[0]]
    for ti, hi, si in zip(ts[1:], h_vals[1:], s_vals[1:]):
        if ti > ct[-1] + 0.03:
            ct.append(ti); ch.append(hi); cs.append(si)
    if ct[-1] < d:
        ct.append(d); ch.append(h_vals[-1]); cs.append(s_vals[-1])
    if len(ct) < 2:
        return (lambda _t: 0.0), (lambda _t: 0.0)
    return PchipInterpolator(ct, ch), PchipInterpolator(ct, cs)


def puppet_head_bend(
    img, pivot_norm, t, d, onset=None, peak_deg=None, direction=1,
    variant=0, bust=False, walk_phase=None, walk_amp=1.0, pad=34.0, rigid_until=None,
):
    """Apply V10 Puppet Head Bend + calm Spine Bend + optional Walk Stride.
    Replaces sliced alpha-blended nod() and high-frequency sine shaking.
    """
    hh, ww = img.shape[:2]
    span = max(0.35, float(d))
    lt = max(0.0, min(span, float(t)))
    u = lt / span

    onset_rel = span * 0.18 if onset is None else max(0.10, min(span - 0.25, float(onset)))
    peak = direction * (2.4 if bust else 3.1) if peak_deg is None else float(peak_deg)
    h_curve, s_curve = _head_keyframe_curve(
        int(round(span * 100)), int(round(onset_rel * 100)), int(round(peak * 10)), direction, variant % 3
    )
    head_deg = float(h_curve(lt))
    spine_deg = float(s_curve(lt)) * (0.45 if bust else 1.0)

    px_f, py_f, rx_f, band_f = pivot_norm
    low = max(.81 if bust else .264, py_f+.069, rigid_until or 0.)
    if low > .885: raise ValueError("Insufficient collar space. Use a rigid portrait layer.")
    gx, gy, px, py, foot_y, bh, bw, w_head, w_spine, w_leg, leg_side, w_arm = _puppet_masks(
        round(px_f, 3), round(py_f, 3), round(rx_f, 3), round(band_f, 3), ww, hh, float(pad), low, bust
    )

    leg_dx = arm_dx = 0.0
    if walk_phase is not None:
        gait_pitch = .62 * math.sin(walk_phase * 0.5) * walk_amp
        spine_deg = spine_deg * 0.35 + gait_pitch
        head_deg = head_deg * 0.55 - gait_pitch * 0.55  # Vestibulo-ocular stabilization
        leg_dx = 0.015 * bw * math.sin(walk_phase * 0.5) * walk_amp
        arm_dx = -0.010 * bw * math.sin(walk_phase * 0.5) * walk_amp

    th_s = np.radians(spine_deg) * w_spine
    cs_s, sn_s = np.cos(th_s), np.sin(th_s)
    rx_s, ry_s = gx - px, gy - foot_y
    dx = rx_s * (cs_s - 1.0) + ry_s * sn_s
    dy = -rx_s * sn_s + ry_s * (cs_s - 1.0)
    dy -= 0.0021 * math.sin(math.pi * min(1.0, u * 1.15)) * bh * w_spine

    th_h = np.radians(head_deg) * w_head
    cs_h, sn_h = np.cos(th_h), np.sin(th_h)
    rx_h, ry_h = gx - px, gy - py
    dx += rx_h * (cs_h - 1.0) + ry_h * sn_h
    dy += -rx_h * sn_h + ry_h * (cs_h - 1.0)

    if walk_phase is not None:
        dx += leg_dx * w_leg * leg_side + arm_dx * w_arm
        dy -= abs(leg_dx) * 0.28 * w_leg * np.maximum(0.0, leg_side * math.copysign(1.0, math.sin(walk_phase * 0.5) + 1e-6))

    disp_x = c.resize(dx.astype(np.float32), (ww, hh), interpolation=c.INTER_CUBIC)
    disp_y = c.resize(dy.astype(np.float32), (ww, hh), interpolation=c.INTER_CUBIC)
    bx, by = _base_grid(ww, hh)
    return c.remap(img, bx + disp_x, by + disp_y, c.INTER_CUBIC, borderMode=c.BORDER_CONSTANT)


def crowd_breathe(img, t, d, seed=0, walk_phase=None, walk_amp=1.0, pad=34.0):
    """Gentle, non-distorting crowd breathing or synchronized march sway."""
    hh, ww = img.shape[:2]
    u = max(0.0, min(1.0, float(t) / max(0.35, float(d))))
    gx, gy = _base_grid(ww, hh)
    s_up = np.clip((hh - pad - gy) / max(1.0, hh - 2 * pad), 0.0, 1.0) ** 1.6
    if walk_phase is not None:
        sway = math.sin(walk_phase * 0.5) * 4.5 * walk_amp
        bob = (0.5 - 0.5 * math.cos(walk_phase)) * 6.5 * walk_amp
        return c.remap(img, gx - (sway * s_up).astype(np.float32), gy + (bob * s_up).astype(np.float32),
                       c.INTER_LINEAR, borderMode=c.BORDER_CONSTANT)
    breath = math.sin(math.pi * u) * 0.5 + 0.28 * math.sin(math.pi * 1.35 * u + seed * 1.1)
    wave = np.sin(gx * (math.tau / max(240.0, ww * 0.42)) + seed * 0.9 + u * 1.6)
    dy = (2.1 * breath * (0.65 + 0.35 * wave) * s_up).astype(np.float32)
    dx = (1.6 * math.sin(math.pi * u + seed) * s_up).astype(np.float32)
    return c.remap(img, gx - dx, gy + dy, c.INTER_LINEAR, borderMode=c.BORDER_CONSTANT)


# ---------------------------------------------------------------------------
# 3. Walk Cycle Kinematics, Foot Ground-Patch Cleaning & Living Objects
# ---------------------------------------------------------------------------
def clean_ground_patch(premul_bgra, bottom_frac=0.19, warm_skin_thresh=20.0):
    """Strip cool/pale baked snow or stone patches beneath bare feet while keeping warm skin toes intact."""
    im = premul_bgra.copy()
    hh = im.shape[0]
    y0 = int(hh * (1.0 - bottom_frac))
    sub = im[y0:]
    alp = sub[:, :, 3].astype(np.float32) / 255.0
    safe_a = np.maximum(alp, 0.05)
    b = sub[:, :, 0].astype(np.float32) / safe_a
    g = sub[:, :, 1].astype(np.float32) / safe_a
    r = sub[:, :, 2].astype(np.float32) / safe_a
    is_patch = (alp > 0.01) & ((r - b) < warm_skin_thresh) & (g > 110.0)
    keep = ((alp > 0.05) & (~is_patch)).astype(np.uint8) * 255
    num, labels = c.connectedComponents(keep)
    if num > 1:
        top_labels = set(np.unique(labels[0, :])) - {0}
        foot_mask = np.isin(labels, list(top_labels)).astype(np.uint8) * 255
        foot_mask = c.morphologyEx(foot_mask, c.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        feather = c.GaussianBlur(foot_mask, (3, 3), 0.7).astype(np.float32) / 255.0
        new_a = np.clip(alp * feather, 0.0, 1.0)
        ratio = np.where(alp > 1e-4, new_a / np.maximum(alp, 1e-4), 0.0)
        sub[:, :, :3] = np.clip(sub[:, :, :3].astype(np.float32) * ratio[:, :, None], 0, 255).astype(np.uint8)
        sub[:, :, 3] = np.clip(new_a * 255.0, 0, 255).astype(np.uint8)
        im[y0:] = sub
    return im


def walk_kinematics(t, d, dx, dy=0.0, sc0=1.0, sc1=1.0, freq=1.30, bob=10.0, amp=1.0, decel=False):
    """Return (offset_x, offset_y, scale_mul, gait_phase, gait_amp) for walking/marching/pacing."""
    span = max(0.3, float(d))
    lt = max(0.0, min(span, float(t)))
    u = lt / span
    if decel:
        prog = 1.0 - (1.0 - u) ** 2.1
        phase = math.tau * freq * span * (u - 0.36 * u * u)
        g_amp = amp * max(0.15, 1.0 - 0.80 * (u ** 1.4))
    else:
        phase = math.tau * freq * lt
        prog = u + 0.012 * math.sin(phase) * math.sin(math.pi * u)
        g_amp = amp * (0.85 + 0.15 * math.sin(math.pi * u))
    step_bob = -bob * (0.5 - 0.5 * math.cos(phase)) * g_amp
    return dx * (prog - 0.35), dy * prog + step_bob, sc0 + (sc1 - sc0) * prog, phase, g_amp


def living_object_motion(style, t, d, seed=0):
    """Organic non-shaking 2.5D motion for standalone props: (dx, dy, rot_deg, scale)."""
    u = max(0.0, min(1.0, float(t) / max(0.3, float(d))))
    q = quintic(u)
    if style == "sway":
        return 0.0, 4.0 * math.sin(math.pi * u), 2.1 * math.sin(math.pi * 1.2 * u), 1.0 + 0.018 * q
    if style == "ship":
        return 0.0, -9.0 * math.sin(math.tau * 0.75 * u), 2.2 * math.sin(math.tau * 0.65 * u), 1.0
    if style == "pendulum":
        return 7.0 * math.sin(math.pi * 1.1 * u), 0.0, 2.8 * math.sin(math.pi * 1.1 * u), 1.0
    if style == "tilt":
        return 0.0, -4.0 * math.sin(math.pi * u), 2.2 * math.sin(math.pi * u), 1.0 + 0.015 * q
    s = 1 if seed % 2 == 0 else -1
    return s * 10.0 * (q - 0.5), -8.0 * math.sin(math.pi * u), s * 1.4 * (q - 0.5), 1.0 + 0.022 * q


# ---------------------------------------------------------------------------
# 4. Multi-Directional PCHIP Camera Rig (Single-Shot & Continuous Worlds)
# ---------------------------------------------------------------------------
def clamp_camera(z, cx, cy, width=W, height=H):
    z = max(1.0, float(z))
    hw, hh = width / (2.0 * z), height / (2.0 * z)
    return z, max(hw, min(width - hw, float(cx))), max(hh, min(height - hh, float(cy)))


def pchip_camera(keys, t):
    """Silky C1 monotonic cubic spline over (time_sec, zoom, cx, cy) keyframes."""
    arr = np.array(keys, dtype=float)
    if len(arr) < 2:
        return tuple(arr[0, 1:])
    fn = PchipInterpolator(arr[:, 0], arr[:, 1:])
    return tuple(fn(max(arr[0, 0], min(arr[-1, 0], float(t)))))


def single_shot_cam(pattern_id, t, d, focus=(960.0, 480.0), amp=0.14, has_doc=False, has_tall_char=False):
    """8 varied multi-directional, multi-beat single-shot camera trajectories.
    Prevents monotonous right-to-left panning; includes zoom-in -> pull-back -> re-zoom from opposite direction.
    """
    d = max(0.5, float(d))
    if has_doc:
        z0, z1 = (1.01, 1.04) if pattern_id % 2 == 0 else (1.04, 1.01)
        return clamp_camera(z0 + (z1 - z0) * quintic(t / d), 960.0, 540.0)

    fx, fy = float(focus[0]), float(focus[1])
    if has_tall_char:
        amp = min(amp, 0.125)
        fy = min(535.0, max(455.0, fy))
    lx = max(720.0, min(900.0, fx - 120.0))
    rx = min(1200.0, max(1020.0, fx + 120.0))
    ty = max(430.0 if has_tall_char else 405.0, min(495.0, fy - 75.0))
    by = min(560.0 if has_tall_char else 665.0, max(525.0, fy + 75.0))
    pat = int(pattern_id) % 8

    if pat == 0:
        keys = [(0, 1 + amp * 1.15, lx, fy), (d * .45, 1 + amp * .25, 960, 540), (d, 1 + amp * 1.25, rx, ty)]
    elif pat == 1:
        keys = [(0, 1 + amp * 1.20, rx, ty), (d * .50, 1 + amp * .30, 960, 560), (d, 1 + amp * 1.15, lx, by)]
    elif pat == 2:
        keys = [(0, 1 + amp * 1.15, fx, ty), (d * .48, 1 + amp * .22, 960, 540), (d, 1 + amp * 1.22, fx, fy)]
    elif pat == 3:
        keys = [(0, 1 + amp * 1.22, fx, by), (d * .52, 1 + amp * .35, 960, 520), (d, 1 + amp * 1.18, fx, ty)]
    elif pat == 4:
        keys = [(0, 1 + amp * 1.15, lx, by), (d * .46, 1 + amp * .28, 960, 540), (d, 1 + amp * 1.25, rx, ty)]
    elif pat == 5:
        keys = [(0, 1 + amp * 1.18, lx, ty), (d * .48, 1 + amp * .25, 960, 540), (d, 1 + amp * 1.20, rx, by)]
    elif pat == 6:
        alt_x = rx if fx < 960 else lx
        keys = [(0, 1 + amp * .35, fx, fy), (d * .34, 1 + amp * 1.25, fx, ty), (d * .66, 1 + amp * .22, 960, 545), (d, 1 + amp * 1.18, alt_x, fy)]
    else:
        keys = [(0, 1 + amp * .95, rx, 555), (d * .45, 1 + amp * .25, 960, ty), (d, 1 + amp * 1.25, lx, 520)]

    clamped = [(k[0], *clamp_camera(k[1], k[2], k[3])) for k in keys]
    return clamp_camera(*pchip_camera(clamped, t))


# ---------------------------------------------------------------------------
# 5. In-Scene Curved-Arrow Dialogue Callout, Subject Halo & Tracked Rim Glow
# ---------------------------------------------------------------------------
def speech_callout(dst, lines, head_xy, side, t, onset, duration, font_path, color="#fff7e7"):
    """Draw staged screen-space dialogue beside a speaker's head with a soft readability mist
    and curved quadratic-Bezier pointer arrow locked to head_xy throughout camera moves.
    """
    v = cue(t, onset, onset + 0.25)
    if v <= 0:
        return dst
    x = float(head_xy[0]) + side * 140.0
    y = max(150.0, min(544.0, float(head_xy[1]) + 5.0))
    cx = float(np.clip(x + side * 370.0, 400.0, 1520.0))
    cy = max(120.0, min(295.0, y - 115.0))
    if len(lines) == 1:
        cy = max(100.0, cy - 22.0)
    width = max(360, min(660, int(2 * abs(cx - x) - 34)))

    # Soft dark readability backing mist
    mh, mw = 340, width + 240
    my, mx = np.mgrid[-1:1:mh * 1j, -1:1:mw * 1j].astype("f")
    mk = np.clip((1 - np.maximum(mx * mx, my * my)) * 1.32, 0, 1)
    mist_layer = np.uint8(mk[:, :, None] * np.array([10, 12, 16, 186]))
    stamp(dst, mist_layer, cx, cy, opacity=0.80 * v)

    for m, line in enumerate(lines):
        st = onset + m * min(0.55, max(0.15, (duration - onset) * 0.28))
        e = cue(t, st, st + 0.23)
        if e <= 0:
            continue
        sz = 74 if m == len(lines) - 1 else 58
        lbl = ink(line, font_path, sz, color, 680)
        if lbl.shape[1] > width:
            lbl = c.resize(lbl, (width, max(1, round(lbl.shape[0] * width / lbl.shape[1]))), interpolation=c.INTER_AREA)
        yy = cy + (m - (len(lines) - 1) / 2.0) * 82.0 + 9.0 * (1.0 - e)
        stamp(dst, lbl, cx, yy, opacity=e)

    end = np.array([x, y + 9.0])
    start = np.array([cx - side * width * 0.28, cy + len(lines) * 42.0 + 8.0])
    if (start[0] - end[0]) * side >= 55:
        ctrl = np.array([start[0] - side * 19.0, end[1] - 18.0])
        u = np.linspace(0, v, 30)[:, None]
        pts = (1 - u) ** 2 * start + 2 * u * (1 - u) * ctrl + u * u * end
        vec = pts[-1] - pts[-3]
        vec = vec / max(np.linalg.norm(vec), 0.01)
        norm = np.array([-vec[1], vec[0]])
        tip = pts[-1]
        arr = [np.int32(pts), np.int32([tip - vec * 20 + norm * 11, tip, tip - vec * 20 - norm * 11])]
        for sz, col in [(7, (28, 25, 22)), (4, (227, 244, 255))]:
            c.polylines(dst, arr, False, col, sz, c.LINE_AA)
    return dst


def subject_halo(dst, center_xy, zoom, t, onset, end, pointer_targets=(), radius_px=125.0):
    """Warm golden halo behind a key subject + optional animated connecting pointer lines (V8/V9)."""
    v = cue(t, onset, end)
    if v <= 0:
        return dst
    x, y = int(center_xy[0]), int(center_xy[1])
    if pointer_targets:
        b = dst.copy()
        for tx, ty in pointer_targets:
            c.line(b, (x, y + 90), (int(x + v * (tx - x)), int(y + 90 + v * (ty - (y + 90)))),
                   (112, 201, 252), 2, c.LINE_AA)
        dst[:] = c.addWeighted(dst, 1 - 0.83 * v, b, 0.83 * v, 0)
    pad = int(round(radius_px * zoom * 1.45))
    y0, y1 = max(0, y - pad), min(dst.shape[0], y + pad)
    x0, x1 = max(0, x - pad), min(dst.shape[1], x + pad)
    if y1 <= y0 or x1 <= x0:
        return dst
    region = dst[y0:y1, x0:x1, :3]
    Y, X = np.ogrid[y0 - y:y1 - y, x0 - x:x1 - x]
    r = np.hypot(Y, X) / max(1.0, radius_px * zoom)
    light = v * (0.29 * np.clip((1.02 - r) * 35, 0, 1) + 0.21 * np.exp(-r * r * 0.92))
    region[:] = np.clip(region * (1 - light[:, :, None]) + light[:, :, None] * [98, 186, 255], 0, 255)
    return dst


def acting_plate_smooth(src, control_points, t, d):
    """Smooth, non-shaking monotonic drift for flattened painted illustrations.
    control_points: list of (px_norm, py_norm, radius_norm, dx_px, dy_px).
    """
    h, w = src.shape[:2]
    y, x = np.mgrid[0:112, 0:200].astype(np.float32)
    xn, yn = x / 200.0, y / 112.0
    v1 = np.zeros((112, 200, 2), np.float32)
    v2 = np.zeros((112, 200, 2), np.float32)
    for j, (px, py, r, dx, dy) in enumerate(control_points):
        m = np.clip(1.0 - ((xn - px) ** 2 + (yn - py) ** 2) / max(1e-4, r * r), 0.0, 1.0)
        wgt = (m * m * (3.0 - 2.0 * m))[:, :, None]
        (v1 if j % 2 == 0 else v2)[:] += wgt * np.array([dx, dy], np.float32)
    u = max(0.0, min(1.0, float(t) / max(0.2, float(d))))
    disp = v1 * (0.72 * (quintic(u) - 0.35)) + v2 * (0.55 * math.sin(math.pi * u))
    bx, by = _base_grid(w, h)
    d_full = c.resize(disp, (w, h), interpolation=c.INTER_CUBIC)
    return c.remap(src, bx - d_full[:, :, 0], by - d_full[:, :, 1], c.INTER_CUBIC, borderMode=c.BORDER_REFLECT)
