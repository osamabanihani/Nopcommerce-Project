"""Build every storefront image from the licensed Unsplash photographs in store-data/photos-src.

Inputs (store-data/photos-src):
  hi/u<id>.jpg   high-resolution downloads (Unsplash licence, "image" link in store-data/photos.json with
                 ?w=3600&q=90&fm=jpg&fit=max). They are not shipped because they show the makers' logos:
                 download them again to rerun this script or tools/studio/retouch.py
  crops.json     square crop per photo: centre x, centre y (fractions) and side (fraction of the short edge)
  clean/<id>.jpg 2000 px squares with the makers' names removed (tools/studio/retouch.py)

Outputs:
  store-data/photos-src/full/<id>.jpg           originals with the retouched square pasted back
  Themes/Madar/Content/photos/<id>.webp         1800 px square used by the 3D stage
  Themes/Madar/Content/photos/<id>-depth.png    512 px depth map (white = near) for the 3D stage
  Themes/Madar/Content/media/...                hero, gallery, collection tiles, design details and scroll sequences
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "store-data" / "photos-src"
THEME = ROOT / "src/Presentation/Nop.Web/Themes/Madar/Content"
PHOTOS = json.loads((ROOT / "store-data" / "photos.json").read_text(encoding="utf-8"))["photos"]
CROPS = json.loads((SRC / "crops.json").read_text(encoding="utf-8"))
BY_ID = {p["id"]: p for p in PHOTOS}


def crop_box(key, size):
    w, h = size
    cx, cy, s = CROPS[key]
    side = s * min(w, h)
    x0 = min(max(cx * w - side / 2, 0), w - side)
    y0 = min(max(cy * h - side / 2, 0), h - side)
    return x0, y0, side


def full_photo(key):
    """The original photograph with the retouched square pasted back at full resolution."""
    original = Image.open(SRC / "hi" / f"u{key}.jpg").convert("RGB")
    x0, y0, side = crop_box(key, original.size)
    square = Image.open(SRC / "clean" / f"{key}.jpg").convert("RGB")
    check = np.asarray(original.crop((round(x0), round(y0), round(x0 + side), round(y0 + side))).resize((100, 100))).astype(float)
    assert ((check - np.asarray(square.resize((100, 100))).astype(float)) ** 2).mean() < 400, key
    pasted = original.copy()
    pasted.paste(square.resize((round(side), round(side)), Image.LANCZOS), (round(x0), round(y0)))
    return pasted


def to_full(key, size, x, y):
    x0, y0, side = crop_box(key, size)
    return x0 + x * side / 1000, y0 + y * side / 1000


def cover(image, centre, ratio, scale=1.0):
    """The largest box of the given width/height ratio around centre (shrunk by 1/scale), kept inside the image."""
    w, h = image.size
    bw = min(w, h * ratio) / scale
    bh = bw / ratio
    x = min(max(centre[0] - bw / 2, 0), w - bw)
    y = min(max(centre[1] - bh / 2, 0), h - bh)
    return image.crop((round(x), round(y), round(x + bw), round(y + bh)))


def depth_map(photo, size=512):
    """Near = white. A domed dial, a raised case ring and a soft fall-off towards the strap and the table."""
    cx, cy, rx, ry = (v * size / 1000 for v in photo["dial"])
    yy, xx = np.mgrid[0:size, 0:size].astype(float)
    r = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    depth = np.where(r <= 1, 0.78 + 0.22 * np.sqrt(np.clip(1 - r ** 2, 0, 1)), 0)
    depth = np.where((r > 1) & (r <= 1.16), 0.84, depth)
    halo = 0.84 * np.exp(-((r - 1.16).clip(0) ** 2) / 0.9)
    depth = np.where(r > 1.16, halo, depth)
    img = Image.fromarray((depth * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(size / 160))
    return img


def save_webp(image, path, size=None, quality=82):
    if size:
        image = image.resize(size, Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "WEBP", quality=quality, method=6)


def main():
    full = {}
    (SRC / "full").mkdir(exist_ok=True)
    for photo in [p for p in PHOTOS if "dial" in p]:  # catalogue-only photographs have no dial box
        key = photo["id"]
        full[key] = full_photo(key)
        full[key].save(SRC / "full" / f"{key}.jpg", quality=92)
        square = Image.open(SRC / "clean" / f"{key}.jpg").convert("RGB")
        save_webp(square, THEME / "photos" / f"{key}.webp", (1800, 1800), quality=84)
        side = crop_box(key, full[key].size)[2]
        print(f"{key}: square cut from {round(side)} px of the original" + ("" if side >= 2000 else " (enlarged to 2000)"))
        depth_map(photo).save(THEME / "photos" / f"{key}-depth.png", optimize=True)

    def centre(key):
        cx, cy = BY_ID[key]["dial"][:2]
        return to_full(key, full[key].size, cx, cy)

    media = THEME / "media"
    for name, key, scale in (("hero-1", "37", 1.0), ("hero-2", "38", 1.15), ("hero-3", "31", 1.0)):
        save_webp(cover(full[key], centre(key), 16 / 9, scale), media / f"{name}.webp", (2400, 1350))
    for name, key in (("gallery-1", "102"), ("gallery-2", "110"), ("gallery-3", "39"), ("gallery-4", "21")):
        save_webp(cover(full[key], centre(key), 1.6), media / f"{name}.webp", (2000, 1250))
    for style, key in (("classic", "37"), ("automatic", "39"), ("dress", "110"), ("sport", "21")):
        save_webp(cover(full[key], centre(key), 0.8, 1.15), media / f"tile-{style}.webp", (960, 1200))

    # Design chapters: a slow 40-frame push from the whole watch to one detail, scrubbed by scroll.
    details = {"dial": ("110", (500, 418), 3.2), "case": ("31", (640, 470), 3.0), "bracelet": ("16", (260, 820), 2.6)}
    for chapter, (key, point, zoom) in details.items():
        image = full[key]
        start = centre(key)
        end = to_full(key, image.size, *point)
        for i in range(40):
            t = i / 39
            ease = t * t * (3 - 2 * t)
            c = (start[0] + (end[0] - start[0]) * ease, start[1] + (end[1] - start[1]) * ease)
            frame = cover(image, c, 900 / 960, 1 + (zoom - 1) * ease)
            save_webp(frame, media / f"chapter-{chapter}-{i:02d}.webp", (900, 960), quality=78)
        save_webp(cover(image, end, 1, zoom * 1.2), media / f"detail-{chapter}.webp", (900, 900))
    print("photos:", len(PHOTOS), "media written to", media)


if __name__ == "__main__":
    main()
