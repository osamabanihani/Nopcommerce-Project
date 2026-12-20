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
 # 48 photographs added 20 December 2026 (one photograph per product)
 "n21":  {"box": [[370,335,528,420]], "strokes": 8, "exclude": [[(476,505),(425,200),7]]},
 "n24":  {"box": [[368,450,438,560]], "strokes": 16, "exclude": [[(493,500),(445,405),6],[(493,500),(530,470),5]]},
 "n41":  {"box": [[600,395,715,545]], "strokes": 10},
 "n107": {"box": [[500,365,570,425]], "strokes": 16, "exclude": [[(493,486),(614,400),5],[(493,486),(443,357),5]]},
 "n124": {"box": [[390,490,555,600]], "strokes": 14, "exclude": [[(540,611),(600,529),4]]},
 "n151": {"box": [[475,325,610,445]], "strokes": 10, "exclude": [[(500,500),(455,280),3],[(500,500),(629,357),3]]},
 "n152": {"box": [[330,300,565,410]], "strokes": 14, "exclude": [[(500,464),(590,345),12]]},
 "n161": {"box": [[365,420,440,590]], "strokes": 16},
 "n186": {"box": [[380,405,485,535]], "strokes": 6, "exclude": [[(500,500),(330,548),4]]},
 "n206": {"box": [[335,465,400,590]], "strokes": 12, "exclude": [[(443,586),(329,414),6]]},
 "n181": {},
 "n189": {"box": [[220,440,350,480]], "strokes": 12},
 "n2":   {"box": [[240,405,355,535],[515,540,545,600]], "strokes": 14},
 "n94":  {"box": [[338,425,382,522]], "strokes": 8, "exclude": [[(336,571),(300,420),6]]},
 "n102": {},
 "n112": {"box": [[415,250,570,320]], "strokes": 14},
 "n65":  {"box": [[395,355,555,460],[405,525,455,575]], "strokes": 14, "exclude": [[(440,493),(364,379),9],[(440,493),(657,414),5]]},
 "n113": {"box": [[405,355,580,440]], "strokes": 14, "exclude": [[(450,471),(395,380),6]]},
 "n172": {"poly": [[(435,300),(705,375),(700,425),(430,350)]], "strokes": 16, "exclude": [[(493,429),(343,243),9],[(493,429),(671,429),7],[(493,429),(614,229),3]]},
 "n171": {"box": [[435,398,620,468],[430,495,485,550]], "strokes": 10, "exclude": [[(507,493),(507,375),8],[(507,493),(200,500),6]]},
 "n177": {"box": [[430,392,550,435],[445,575,540,610]], "strokes": 8, "exclude": [[(493,500),(443,379),2]]},
 "n162": {"box": [[400,220,495,285]], "strokes": 14},
 "n9":   {"box": [[508,515,612,552]], "strokes": 16, "exclude": [[(471,536),(590,610),6]]},
 "n23":  {"box": [[395,462,425,568]], "exclude": [[(493,507),(350,485),6]]},
 "n46":  {"box": [[355,385,400,485]]},
 "n57":  {"box": [[450,655,500,770]], "strokes": 14},
 "n61":  {"box": [[428,398,485,438],[485,485,545,545]], "strokes": 6, "exclude": [[(488,460),(556,465),4],[(488,460),(545,395),4],[(488,460),(400,505),3]]},
 "n50":  {"box": [[330,600,400,712]], "strokes": 10},
 "n109": {"box": [[400,328,578,372]], "strokes": 6},
 "n123": {"box": [[535,205,665,280]], "poly": [[(388,268),(412,255),(540,318),(530,352),(388,292)]], "strokes": 8, "exclude": [[(529,264),(580,365),9],[(529,264),(436,214),6]]},
 "n147": {"box": [[612,462,642,498]], "strokes": 5, "exclude": [[(586,496),(680,500),4],[(586,496),(625,430),3]]},
 "n164": {"box": [[178,515,230,620]], "strokes": 14, "exclude": [[(293,550),(180,560),4]]},
 "n174": {"box": [[385,200,570,240]], "strokes": 6, "exclude": [[(497,430),(503,180),4]]},
 "n179": {"box": [[485,460,530,645],[560,460,605,580],[621,450,671,493]], "strokes": 14, "exclude": [[(557,493),(557,600),5]]},
 "n210": {},
 "111":  {"box": [[525,400,580,432],[585,388,615,412]], "strokes": 10, "exclude": [[(582,440),(566,377),6],[(582,440),(595,385),5]]},
 "n8":   {"box": [[460,360,560,410]], "strokes": 8, "exclude": [[(504,446),(447,332),8],[(504,446),(545,390),8]]},
 "n16":  {"box": [[462,378,542,414]], "strokes": 10, "exclude": [[(499,487),(441,370),8]]},
 "n18":  {"box": [[255,520,355,635]], "strokes": 14, "exclude": [[(371,543),(371,657),5]]},
 "n28":  {"box": [[700,495,790,650]], "strokes": 8, "exclude": [[(811,551),(762,653),9],[(811,551),(775,500),7]]},
 "n42":  {"box": [[460,495,510,585]], "strokes": 8, "exclude": [[(420,497),(555,553),4],[(555,553),(500,480),7]]},
 "n63":  {"box": [[565,560,705,610]], "strokes": 18, "exclude": [[(579,564),(630,700),6],[(579,564),(450,450),5]]},
 "n74":  {"box": [[430,475,505,595],[835,480,930,620],[90,460,165,580]], "strokes": 8, "exclude": [[(509,500),(488,572),8]]},
 "n89":  {"box": [[650,435,700,570]], "strokes": 16, "exclude": [[(564,507),(714,614),6]]},
 "n149": {"box": [[525,395,598,472]], "strokes": 10, "exclude": [[(507,493),(495,400),7]]},
 "n160": {"box": [[522,495,575,612],[415,505,445,560]], "strokes": 8, "exclude": [[(483,557),(620,593),5],[(483,557),(420,630),8]]},
 "n183": {"box": [[380,400,505,495]], "strokes": 20, "exclude": [[(493,500),(290,480),12],[(493,500),(555,395),9]]},
 "n118": {"box": [[520,468,640,522],[560,522,605,550]], "strokes": 8, "exclude": [[(470,567),(627,533),4],[(493,529),(571,421),8]]},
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
    if not SPEC[key]:
        square(key).save(f"clean/{key}.jpg", quality=93)  # nothing to remove
        return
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
        for key in sys.argv[sys.argv.index("--refill") + 1].split(","):
            refill(key)
    only = sys.argv[sys.argv.index("--only") + 1].split(",") if "--only" in sys.argv else list(SPEC)
    for key in only:
        if SPEC[key] and not os.path.exists(f"clean-1000/{key}.jpg"):
            refill(key)
        composite(key)
    print("done", len(SPEC), "photos at", SIZE, "px")


if __name__ == "__main__":
    main()
