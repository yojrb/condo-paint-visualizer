"""
Development-only mask refinement for the Condo Paint Visualizer.

Reads the supplied preliminary masks from source-assets/original/ and writes the
refined production masks to public/assets/. The source photograph is never
modified.

Run:  python3 tools/refine_masks.py          (needs numpy, pillow, scipy)

Pipeline
  1. Convert both soft masks into one hard label map (0 = protected,
     1 = wall, 2 = siding); where both masks claim a pixel the stronger wins.
  2. Global clean-up rules based on pixel colour:
       - beige building-number bands, foliage and very dark pixels
         (screens, windows, shadows under eaves) are protected;
       - bright neutral pixels inside the siding mask (white roof coping,
         trim, downspouts) are protected, except in zones where the siding
         itself is sun-bleached.
  3. Region corrections found by visual inspection (coordinates are
     1280x960 collage pixels, see README "Mask corrections").
  4. Small speckle removal / hole filling per label.
  5. Edge-aware antialiasing: each hard label is smoothed with a guided
     filter that uses the photo as guide, so soft edges follow real edges.
     Walls + siding never exceed 100% coverage on any pixel.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
PHOTO = ROOT / "public/assets/mockup-template.png"
SRC_W = ROOT / "source-assets/original/walls-mask.png"
SRC_S = ROOT / "source-assets/original/siding-mask.png"
OUT_W = ROOT / "public/assets/walls-mask.png"
OUT_S = ROOT / "public/assets/siding-mask.png"
OUT_PREVIEW = ROOT / "source-assets/refined-mask-preview.png"
OUT_REPORT = ROOT / "source-assets/mask-refinement-report.json"

NONE, WALL, SIDING = 0, 1, 2

img = np.asarray(Image.open(PHOTO).convert("RGB")).astype(np.float64)
H, Wd, _ = img.shape
r, g, b = img[..., 0], img[..., 1], img[..., 2]
L = 0.2126 * r + 0.7152 * g + 0.0722 * b
blueness = (b - r) / np.maximum(L, 1)  # walls ~0.04, siding ~0.25
mx = img.max(-1)
mn = img.min(-1)
sat = (mx - mn) / np.maximum(mx, 1)

w0 = np.asarray(Image.open(SRC_W).convert("L")).astype(np.float64) / 255
s0 = np.asarray(Image.open(SRC_S).convert("L")).astype(np.float64) / 255
assert w0.shape == (H, Wd) and s0.shape == (H, Wd), "mask size mismatch"

lab = np.zeros((H, Wd), np.uint8)
lab[(w0 >= 0.5) & (w0 >= s0)] = WALL
lab[(s0 >= 0.5) & (s0 > w0)] = SIDING
start = lab.copy()

# ---------------------------------------------------------------- predicates
beige = (r - b > 16) & (L > 120)
foliage = (g > r + 6) & (g > b + 6)
very_dark = L < 62
wall_like = (L > 120) & (np.abs(blueness) < 0.12) & (sat < 0.16) & ~foliage
siding_like = (L > 85) & (L < 235) & (blueness > -0.02) & (blueness < 0.42) & (sat < 0.32) & ~foliage & ~beige
bright_neutral = (L > 188) & (blueness < 0.085)


def box(x0, y0, x1, y1):
    m = np.zeros((H, Wd), bool)
    m[y0:y1, x0:x1] = True
    return m


# Zones where the siding is sun-bleached and must not be stripped as "trim".
SUNLIT_SIDING = [
    box(645, 95, 682, 280),    # P2 left building end wall
    box(724, 596, 750, 716),   # P3 vertical siding beside porch
    box(138, 622, 160, 700),   # P3 left vertical siding column (added below)
    box(236, 628, 266, 704),   # P3 vertical siding column (added below)
    box(912, 160, 929, 290),   # P2 vertical siding beside porch (added below)
    box(505, 648, 532, 716),   # P3 middle building siding beside door
    box(196, 119, 290, 170),   # P1 tower siding box (sun glare on side face)
    box(135, 622, 159, 645),   # P3 left siding box
]
sunlit = np.zeros((H, Wd), bool)
for z in SUNLIT_SIDING:
    sunlit |= z

# ---------------------------------------------------------- global clean-up
lab[(lab != NONE) & (beige | foliage | very_dark)] = NONE
lab[(lab == SIDING) & bright_neutral & ~sunlit] = NONE

# ------------------------------------------------------ region corrections
corrections: list[dict] = []


def relabel(name, region, frm, to, pred=None):
    sel = region & (lab == frm)
    if pred is not None:
        sel &= pred
    lab[sel] = to
    corrections.append({"name": name, "op": "relabel", "pixels": int(sel.sum())})


def add(name, region, label, pred):
    sel = region & pred & (lab != label)
    lab[sel] = label
    corrections.append({"name": name, "op": "add", "pixels": int(sel.sum())})


def protect(name, region, pred=None):
    sel = region & (lab != NONE)
    if pred is not None:
        sel &= pred
    lab[sel] = NONE
    corrections.append({"name": name, "op": "protect", "pixels": int(sel.sum())})


# Panorama, middle building: white stucco wrongly labelled siding.
relabel("P3 middle stucco labelled siding (A)", box(428, 596, 481, 716), SIDING, WALL)
relabel("P3 middle stucco labelled siding (B)", box(398, 626, 428, 716), SIDING, WALL)
add("P3 middle stucco missed", box(400, 598, 481, 716), WALL, wall_like)
# Panorama, middle building: vertical siding beside the door labelled wall.
relabel("P3 middle siding labelled wall", box(507, 648, 532, 716), WALL, SIDING)
add("P3 middle siding missed", box(507, 648, 532, 716), SIDING, siding_like)

# Panorama, left buildings.
add("P3 far-left siding box", box(108, 630, 122, 647), SIDING, siding_like)
relabel("P3 far-left siding box labelled wall", box(108, 630, 122, 647), WALL, SIDING)
add("P3 far-left stucco", box(119, 624, 136, 700), WALL, wall_like)
add("P3 far-left stucco lower", box(119, 646, 141, 700), WALL, wall_like)
relabel("P3 left siding box labelled wall", box(135, 622, 159, 645), WALL, SIDING)
add("P3 left siding box", box(135, 622, 159, 645), SIDING, siding_like)
relabel("P3 left siding column labelled wall", box(140, 645, 159, 700), WALL, SIDING)
add("P3 left siding column", box(140, 645, 159, 700), SIDING, siding_like)
add("P3 left stucco", box(159, 626, 186, 700), WALL, wall_like)
add("P3 siding column w/ fixture", box(237, 628, 266, 702), SIDING, siding_like)
relabel("P3 siding column labelled wall", box(237, 628, 266, 702), WALL, SIDING)

# Panorama, white wall right of porch siding (x 752-778).
add("P3 wall right of porch", box(752, 596, 779, 714), WALL, wall_like)
protect("P3 shaded end of siding box", box(748, 594, 762, 612), lab == WALL)

# Top-right photo: vertical siding beside porch, walls behind palms, pilaster.
add("P2 vertical siding beside porch", box(914, 172, 928, 288), SIDING, siding_like)
add("P2 walls behind palms", box(929, 178, 1000, 292), WALL, wall_like)
add("P2 white pilaster of right building", box(1103, 84, 1118, 292), WALL, wall_like)

# Trim boards painted with the siding (bottom edge of the siding bands,
# corner boards, door casings); left unpainted they read as stray blue lines.
add("P3 right: board under upper siding band", box(1004, 553, 1192, 578), SIDING, siding_like)
add("P3 right: board under middle siding band", box(906, 571, 1004, 585), SIDING, siding_like)
add("P3 right: corner board by downspout", box(1006, 582, 1014, 722), SIDING, siding_like)
add("P3 right: door casing", box(913, 680, 926, 750), SIDING, siding_like)
add("P1 tower: left corner board", box(201, 182, 210, 300), SIDING, siding_like)
add("P1 balcony box: side face", box(570, 92, 590, 118), SIDING, siding_like & (L < 185))
protect("P1 sky/clouds above balcony box", box(540, 30, 640, 96), (lab == SIDING) & ((blueness > 0.42) | (L > 185)))

# Beige porch floor bands between the upper and lower porches are painted
# with the wall colour (owner decision 2026-12-06). Only the beige paint is
# included: the white building-number sign plates and their lettering stay.
PORCH_BANDS = [
    box(455, 224, 560, 242),    # P1
    box(805, 215, 912, 240),    # P2 left building
    box(1160, 205, 1280, 222),  # P2 right building
    box(180, 666, 300, 678),    # P3 left buildings
    box(640, 662, 728, 680),    # P3 middle building
    box(776, 656, 892, 674),    # P3 right building, left porch
    box(1008, 655, 1210, 676),  # P3 right building, right porch (incl. corner return)
]
for i, zone in enumerate(PORCH_BANDS):
    add(f"porch band {i}", zone, WALL, beige & ~foliage)

# Doors, light fixtures and the electrical box stay original.
DOORS = [
    box(141, 678, 151, 699),   # P3 left door
    box(241, 677, 252, 700),   # P3 door
    box(243, 635, 251, 645),   # P3 light fixture
    box(494, 660, 508, 716),   # P3 middle door
    box(222, 255, 249, 327),   # P1 door
    box(232, 175, 243, 185),   # P1 light fixture
    box(925, 680, 966, 750),   # P3 right door
    box(938, 590, 952, 606),   # P3 right light fixture
]
for i, d in enumerate(DOORS):
    protect(f"door/fixture {i}", d)

# Porch screens / railings occasionally picked up by the siding mask.
protect("P3 porch screen spill", box(686, 636, 723, 716), (lab == SIDING) & (L < 120))

# ------------------------------------------------------------ tidy labels
for lv in (WALL, SIDING):
    m = lab == lv
    # drop specks
    cc, n = ndi.label(m)
    sizes = ndi.sum(m, cc, range(1, n + 1))
    for i, sz in enumerate(sizes, 1):
        if sz < 12:
            lab[cc == i] = NONE
    # fill pinholes (≤ 6 px) completely surrounded by this label
    m = lab == lv
    holes = ndi.binary_fill_holes(m) & ~m
    hc, hn = ndi.label(holes)
    hs = ndi.sum(holes, hc, range(1, hn + 1))
    for i, sz in enumerate(hs, 1):
        if sz <= 6:
            sel = hc == i
            if not (very_dark[sel].any() or foliage[sel].any() or beige[sel].any()):
                lab[sel] = lv


# ------------------------------------------------------ edge-aware softening
def box_mean(x, rad):
    return ndi.uniform_filter(x, size=2 * rad + 1, mode="reflect")


def guided(guide, src, rad=2, eps=1e-3):
    mI, mp = box_mean(guide, rad), box_mean(src, rad)
    cov = box_mean(guide * src, rad) - mI * mp
    var = box_mean(guide * guide, rad) - mI * mI
    a = cov / (var + eps)
    bb = mp - a * mI
    return box_mean(a, rad) * guide + box_mean(bb, rad)


band_zone = np.zeros((H, Wd), bool)
for z in PORCH_BANDS:
    band_zone |= z
guide = L / 255.0
soft = {}
for lv in (WALL, SIDING):
    hard = (lab == lv).astype(np.float64)
    q = np.clip(guided(guide, hard), 0, 1)
    near = ndi.binary_dilation(hard > 0, iterations=1)
    core = ndi.binary_erosion(hard > 0, iterations=1)
    q[~near] = 0
    q[core] = 1
    # never let soft edges creep onto hard-protected content
    keep_out = very_dark | foliage | (beige & ~band_zone)
    q[keep_out] = np.minimum(q[keep_out], hard[keep_out])
    q[q < 0.03] = 0
    soft[lv] = q

wq, sq = soft[WALL], soft[SIDING]
tot = wq + sq
over = tot > 1
wq[over] /= tot[over]
sq[over] /= tot[over]

w8 = np.round(wq * 255).astype(np.uint8)
s8 = np.round(sq * 255).astype(np.uint8)
Image.fromarray(w8, "L").save(OUT_W, optimize=True)
Image.fromarray(s8, "L").save(OUT_S, optimize=True)

# Preview for inspection (orange walls, blue siding)
ov = img.copy()
for m, c in ((wq, (255, 120, 0)), (sq, (0, 120, 255))):
    a = (m * 0.6)[..., None]
    ov = ov * (1 - a) + np.array(c) * a
Image.fromarray(ov.clip(0, 255).astype(np.uint8)).save(OUT_PREVIEW)

report = {
    "size": [Wd, H],
    "original": {"wall_px": int((start == WALL).sum()), "siding_px": int((start == SIDING).sum())},
    "refined": {
        "wall_px_hard": int((lab == WALL).sum()),
        "siding_px_hard": int((lab == SIDING).sum()),
        "wall_coverage": float(wq.sum()),
        "siding_coverage": float(sq.sum()),
        "overlap_px": int(((w8 > 0) & (s8 > 0)).sum()),
        "max_sum": int((w8.astype(int) + s8.astype(int)).max()),
    },
    "corrections": corrections,
}
OUT_REPORT.write_text(json.dumps(report, indent=2))
print(json.dumps(report["original"]), json.dumps(report["refined"]))
