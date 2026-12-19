"""Remove dial logos. Each photo has regions (boxes or polygons) and optional exclusions (hands).
'strokes' photos: only pixels that stand out from a 15px median are filled (thin printed text), so the
dial texture around them is kept. Filling is a Laplace (smooth) interpolation from the surrounding pixels."""
import os, json, numpy as np
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[2] / "store-data" / "photos-src")  # works on sq/<id>.png, writes clean/<id>.jpg
from PIL import Image, ImageDraw, ImageFilter

SPEC = {
 "10":  {"box": [[398,432,472,502]]},
 "16":  {"box": [[486,628,590,690],[490,382,530,422],[476,483,567,578]]},
 "17":  {},
 "21":  {"box": [[504,446,538,524],[268,384,312,532],[300,526,338,604]]},
 "30":  {"box": [[372,484,480,512],[562,486,607,518]]},
 "31":  {"box": [[508,484,560,530]]},
 "37":  {"box": [[503,413,592,482],[484,530,532,560]]},
 "38":  {"box": [[466,453,547,484],[482,525,532,545]]},
 "39":  {"box": [[440,370,516,399],[485,437,521,466]], "exclude": [[(493,413),(536,484),4]]},
 "40":  {"box": [[470,396,554,452]]},
 "102": {"poly": [[(512,302),(530,298),(578,402),(560,414)], [(596,278),(622,278),(622,316),(596,316)]],
         "exclude": [[(505,375),(590,373),7]], "strokes": 10},
 "110": {"poly": [[(420,356),(440,350),(472,412),(452,420)], [(462,408),(500,404),(500,450),(462,450)], [(444,386),(470,386),(470,412),(444,412)]],
         "exclude": [[(415,433),(493,402),5]], "strokes": 14},
}
rng = np.random.default_rng(1)

def laplace(img, mask):
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3
    sub, m = img[y0:y1, x0:x1], mask[y0:y1, x0:x1]
    sub[m] = sub[~m].mean(axis=0)
    for _ in range(2500):
        avg = (np.roll(sub, 1, 0) + np.roll(sub, -1, 0) + np.roll(sub, 1, 1) + np.roll(sub, -1, 1)) / 4
        sub[m] = avg[m]
    grain = np.abs(np.diff(sub[~m].reshape(-1, 3), axis=0)).mean() * 0.35
    sub[m] += rng.normal(0, grain, sub.shape)[m]

for key, spec in SPEC.items():
    src = Image.open(f"sq/{key}.png").convert("RGB")
    img = np.asarray(src).astype(np.float64)
    region = Image.new("L", src.size, 0); d = ImageDraw.Draw(region)
    for b in spec.get("box", []): d.rectangle(b, fill=255)
    for p in spec.get("poly", []): d.polygon(p, fill=255)
    mask = np.asarray(region) > 0
    if "strokes" in spec:
        lum = np.asarray(src.convert("L")).astype(float)
        med = np.asarray(src.convert("L").filter(ImageFilter.MedianFilter(15))).astype(float)
        text = (np.abs(lum - med) > spec["strokes"]) & mask
        grown = Image.fromarray((text * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
        mask = (np.asarray(grown) > 0) & mask
    keep = Image.new("L", src.size, 0); k = ImageDraw.Draw(keep)
    for a, b, w in spec.get("exclude", []): k.line([tuple(a), tuple(b)], fill=255, width=2 * w)
    mask &= ~(np.asarray(keep) > 0)
    if mask.any(): laplace(img, mask)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f"clean/{key}.jpg", quality=92)
print("done")
