"""Cut the watch out of each Madar photograph and place it on a transparent 627x900 packshot canvas.

Uses the U^2-Net salient-object model (u2net.onnx, Apache-2.0, https://github.com/xuebinqin/U-2-Net, file as published
by the rembg project) with onnxruntime. The model file is not stored in the repository.

    python tools/studio/cutout_packshots.py --model <path to u2net.onnx> [--only 37,40]

Reads store-data/photos-src/full/<photo>.jpg (the retouched originals, makers' names already removed) and writes
Themes/Madar/Content/lineup/<photo>.webp (627 px) and <photo>@528.webp / @208.webp, plus a mask preview
in store-data/cutouts/ for checking (that folder is not shipped).
"""
import argparse
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PHOTOS = ROOT / "store-data/photos-src/full"   # originals with the logo-free retouched square pasted back
OUT = ROOT / "src/Presentation/Nop.Web/Themes/Madar/Content/lineup"
CHECK = ROOT / "store-data/cutouts"
W, H = 627, 900          # same canvas as the reference packshots
FILL_H, FILL_W = 0.86, 0.98   # the watch takes up to 86% of the canvas height and 98% of its width


def mask(session, im):
    x = im.convert("RGB").resize((320, 320), Image.LANCZOS)
    a = np.asarray(x, dtype=np.float32) / 255.0
    a = (a - (0.485, 0.456, 0.406)) / (0.229, 0.224, 0.225)
    a = a.transpose(2, 0, 1)[None].astype(np.float32)
    out = session.run(None, {session.get_inputs()[0].name: a})[0][0, 0]
    out = (out - out.min()) / (out.max() - out.min() + 1e-8)
    m = Image.fromarray((out * 255).astype(np.uint8)).resize(im.size, Image.LANCZOS)
    # firm up the edge: soft values are kept only in a thin band
    arr = np.asarray(m, dtype=np.float32) / 255.0
    arr = np.clip((arr - 0.35) / 0.3, 0, 1)
    return Image.fromarray((arr * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))


# The seven watches shown in the Madar collection grid, with the clean-up each mask needs:
#   largest   keep only the largest connected shape (drops a stray patch of the backdrop)
#   clear     list of (x, y) on the first packshot: clear everything right of x and below y (a backdrop streak beside the stand)
#   cut       fraction of the first packshot's height: fade the strap out there, above the cloth it lies on
#   turn      degrees counter-clockwise, to stand a diagonal watch upright like the reference packshots
CHOSEN = {"102": {"clear": [(510, 340), (450, 478)]}, "110": {}, "40": {}, "37": {"cut": 0.6}, "31": {"turn": 35}, "21": {}, "10": {}}




def packshot(im, m):
    rgba = im.convert("RGBA")
    rgba.putalpha(m)
    return fit(rgba)


def fit(rgba):
    box = rgba.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    cut = rgba.crop(box)
    scale = min(W * FILL_W / cut.width, H * FILL_H / cut.height)
    cut = cut.resize((round(cut.width * scale), round(cut.height * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(cut, ((W - cut.width) // 2, (H - cut.height) // 2), cut)
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True, type=Path)
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    only = {s for s in args.only.split(",") if s}
    session = ort.InferenceSession(str(args.model), providers=["CPUExecutionProvider"])
    OUT.mkdir(parents=True, exist_ok=True)
    CHECK.mkdir(parents=True, exist_ok=True)
    for photo in sorted(PHOTOS.glob("*.jpg")):
        key = photo.stem
        if only and key not in only:
            continue
        if key not in CHOSEN:
            continue
        im = Image.open(photo)
        im = im.resize((1800, round(im.height * 1800 / im.width)), Image.LANCZOS)
        m = mask(session, im)
        shot = packshot(im, m)
        fix = CHOSEN[key]
        if fix:
            a = np.asarray(shot.getchannel("A"), dtype=np.float32)
            if "clear" in fix:
                for x, y in fix["clear"]:
                    a[y:, x:] = 0
            if "cut" in fix:
                y = int(H * fix["cut"])
                ramp = np.clip((y - np.arange(H)) / 14.0, 0, 1)[:, None]
                a = a * ramp
            shot.putalpha(Image.fromarray(a.astype(np.uint8)))
            if "turn" in fix:
                shot = shot.rotate(fix["turn"], resample=Image.BICUBIC, expand=True)
            shot = fit(shot)
        shot.save(OUT / f"{key}.webp", quality=90, method=6)
        for w in (528, 208):
            shot.resize((w, round(H * w / W)), Image.LANCZOS).save(OUT / f"{key}@{w}.webp", quality=90, method=6)
        m.convert("L").resize((400, 400)).save(CHECK / f"{key}-mask.png")
        print(key, im.size, "->", shot.getbbox())


if __name__ == "__main__":
    main()
