"""Remove the makers' names and logos from the dials of the Unsplash photographs.

Two stages:
1. At 1000 px (store-data/photos-src/sq/<id>.png, the square cut from the 1800 px download) the logo areas
   are filled from the surrounding dial; results are in clean-1000/<id>.jpg and were checked by eye.
   `python retouch.py --refill 37` redoes one of them.
2. The final 2000 px square (clean/<id>.jpg) is the square cut from the high-resolution download
   (hi/u<id>.jpg) with only the masked logo areas taken from clean-1000, enlarged, and a soft edge.
   Everything outside those areas keeps the full detail of the photograph.

Each photo lists regions (boxes or polygons, on the 1000 px square) and exclusions (hands, as thick lines)
that are never touched. In 'strokes' photos only the pixels that stand out from a local median (thin
printed text) are masked, so the dial texture around them is kept.
"""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

os.chdir(Path(__file__).resolve().parents[2] / "store-data" / "photos-src")

SPEC = {
 "10":  {"box": [[398,432,472,502]], "exclude": [[(488,473),(452,535),4], [(488,473),(466,535),4], [(482,472),(494,472),9]]},
 "16":  {"box": [[494,386,528,416]], "poly": [[(484,535),(512,505),(590,580),(565,612)]], "strokes": 9,
         "exclude": [[(604,524),(524,640),5]]},
 "17":  {},
 "21":  {"box": [[504,446,538,524],[287,466,301,511]], "poly": [[(294,533),(302,531),(316,566),(308,570)]], "strokes": 14,
         "exclude": [[(447,495),(540,424),2]]},
 "30":  {"box": [[372,484,480,512],[562,486,607,518]]},
 "31":  {"box": [[508,484,560,530]], "exclude": [[(553,521),(585,547),6]]},
 "37":  {"box": [[503,413,592,482],[484,530,532,560]],
         "exclude": [[(472,434),(526,490),7], [(518,488),(530,488),12], [(524,488),(548,470),3], [(524,488),(452,544),3], [(524,486),(622,482),5]]},
 "38":  {"box": [[466,453,547,484],[482,525,532,545]], "strokes": 16,
         "exclude": [[(474,473),(508,503),3], [(500,502),(512,502),7], [(506,502),(470,574),2], [(506,502),(492,566),1], [(506,502),(516,486),2]]},
 "39":  {"box": [[440,370,516,399],[485,437,521,466]], "exclude": [[(493,413),(536,484),4]]},
 "40":  {"box": [[470,396,554,452]], "exclude": [[(452,427),(506,480),3]]},
 "102": {"poly": [[(512,302),(530,298),(578,402),(560,414)], [(596,278),(622,278),(622,316),(596,316)]],
         "exclude": [[(505,375),(590,373),7]], "strokes": 10},
 "110": {"poly": [[(420,356),(440,350),(472,412),(452,420)], [(462,408),(500,404),(500,450),(462,450)], [(444,386),(470,386),(470,412),(444,412)]],
         "exclude": [[(415,433),(493,402),5]], "strokes": 14},
}
SIZE = 2000
K = 1  # fills run on the 1000 px square
CROPS = json.load(open("crops.json"))
rng = np.random.default_rng(1)


def square(key):
    im = Image.open(f"hi/u{key}.jpg").convert("RGB")
    w, h = im.size
    cx, cy, s = CROPS[key]
    side = s * min(w, h)
    x0 = min(max(cx * w - side / 2, 0), w - side)
    y0 = min(max(cy * h - side / 2, 0), h - side)
    return im.crop((round(x0), round(y0), round(x0 + side), round(y0 + side))).resize((SIZE, SIZE), Image.LANCZOS)


def blur(a, radius):
    """Approximate Gaussian blur of a float array: three box blurs along each axis."""
    r = max(1, int(radius))
    out = a.astype(np.float64)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis)
            hi = np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis)
            lo = np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)
            out = (hi - lo) / (2 * r + 1)
    return out


def dilate(m, steps=1):
    for _ in range(steps):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def relax(img, mask, sources):
    """Harmonic fill of `mask` from the `sources` pixels around it (hands are left out of the sources)."""
    ys, xs = np.where(mask)
    pad = 14
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, img.shape[0])
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, img.shape[1])
    sub, m, known = img[y0:y1, x0:x1], mask[y0:y1, x0:x1], sources[y0:y1, x0:x1].astype(float)
    radius = max(ys.max() - ys.min(), xs.max() - xs.min()) / 2 + 4
    weight = blur(known, radius)
    for c in range(3):
        channel = sub[..., c]
        channel[m] = (blur(channel * known, radius) / np.maximum(weight, 1e-6))[m]
    fixed = known > 0
    free = ~fixed
    for _ in range(3000):
        avg = (np.roll(sub, 1, 0) + np.roll(sub, -1, 0) + np.roll(sub, 1, 1) + np.roll(sub, -1, 1)) / 4
        sub[free] = avg[free]


def masks(key):
    """(logo mask, hand mask) on the 1000 px square."""
    spec = SPEC[key]
    src = Image.open(f"sq/{key}.png").convert("RGB")
    region = Image.new("L", src.size, 0)
    draw = ImageDraw.Draw(region)
    for b in spec.get("box", []):
        draw.rectangle(b, fill=255)
    for p in spec.get("poly", []):
        draw.polygon(p, fill=255)
    mask = np.asarray(region) > 0
    if "strokes" in spec:
        lum = np.asarray(src.convert("L")).astype(float)
        med = np.asarray(src.convert("L").filter(ImageFilter.MedianFilter(15))).astype(float)
        text = (np.abs(lum - med) > spec["strokes"]) & mask
        grown = Image.fromarray((text * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
        mask = (np.asarray(grown) > 0) & mask
    keep = Image.new("L", src.size, 0)
    for a, b, w in spec.get("exclude", []):
        ImageDraw.Draw(keep).line([a, b], fill=255, width=2 * w)
    return mask, np.asarray(keep) > 0


def refill(key):
    """Redo the 1000 px fill of one photo: fill the logo area as if the hands were not there, then put the hands back."""
    src = np.asarray(Image.open(f"sq/{key}.png").convert("RGB")).astype(np.float64)
    mask, hands = masks(key)
    near = dilate(mask, 24)
    region = mask | (hands & near)
    img = src.copy()
    relax(img, region, ~region & ~(hands & near))
    img[hands] = src[hands]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f"clean-1000/{key}.jpg", quality=95)


def composite(key):
    """The 2000 px square: high-resolution photograph, with the masked logo areas taken from clean-1000."""
    hi = np.asarray(square(key)).astype(np.float64)
    mask, hands = masks(key)
    mask = dilate(mask, 1) & ~hands
    alpha = Image.fromarray((mask * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.NEAREST)
    alpha = np.asarray(alpha.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float64)[..., None] / 255
    patch = np.asarray(Image.open(f"clean-1000/{key}.jpg").convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)).astype(np.float64)
    # the enlarged patch is smoother than the photograph around it: add grain measured in a ring around the area
    lum = hi @ np.array([0.299, 0.587, 0.114])
    local = (sum(np.roll(np.roll(lum, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))) / 9
    big = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.NEAREST)) > 0
    ring = dilate(big, 24) & ~dilate(big, 4)
    detail = lum - local
    sigma = 1.4826 * np.median(np.abs(detail[ring])) if ring.any() else 0  # robust: markers and edges in the ring don't count
    grain = rng.normal(0, sigma, lum.shape)[..., None]
    out = hi * (1 - alpha) + (patch + grain) * alpha
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f"clean/{key}.jpg", quality=93)


def main():
    import sys
    if "--refill" in sys.argv:
        for key in sys.argv[sys.argv.index("--refill") + 1:]:
            refill(key)
    for key in SPEC:
        composite(key)
    print("done", len(SPEC), "photos at", SIZE, "px")


if __name__ == "__main__":
    main()
