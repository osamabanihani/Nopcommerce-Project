"""Build the LOCAL-ONLY reference media profile for the Madar homepage.

Reads the reference download (default: Desktop/NopCommerce Project/Reference-Media/Cartier-Roadster-Assets),
copies the files the page uses into Themes/Madar/Content/reference-local/, and writes reference-local/media.json
in the same shape as Content/data/media.madar.json.

The downloaded media belongs to Cartier. Downloading it does not grant reuse rights, so reference-local/ is
excluded from Git, from the GitHub mirror and from every delivery package, and the page only uses it for
requests from this computer when the store setting madarsettings.mediaprofile is "reference".
Files are copied byte for byte: nothing is cropped, retouched or stripped of marks.

The three design sequences must be decoded first (tools/reference/decode_vseq.py + vseq-decoder.html) into
reference-local/sequences/<one|two|three>/d-###.webp (desktop) and m-###.webp (mobile).

    python tools/reference/build_reference_local.py [--source <download folder>]
"""
import argparse
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/Presentation/Nop.Web/Themes/Madar/Content/reference-local"
URL = "/Themes/Madar/Content/reference-local/"
DEFAULT_SOURCE = Path.home() / "Desktop/NopCommerce Project/Reference-Media/Cartier-Roadster-Assets"
DEFAULT_MODEL_SOURCE = Path.home() / "Desktop/NopCommerce Project/Reference-Media/Cartier-Roadster-3D"

FILES = {
    # target name: source path inside the download
    "hero-landscape.mp4": "videos/hero_landscape.mp4",
    "hero-landscape.jpg": "videos/hero_landscape.jpg",
    "hero-portrait.mp4": "videos/hero_portrait.mp4",
    "hero-portrait.jpg": "videos/hero_portrait.jpg",
    "film-landscape.mp4": "videos/savoir-faire_landscape@1280.mp4",
    "film-landscape.jpg": "videos/savoir-faire_landscape@1280.jpg",
    "film-portrait.mp4": "videos/savoir-faire_portrait@960.mp4",
    "film-portrait.jpg": "videos/savoir-faire_portrait@960.jpg",
    **{f"worn-{i}.webp": f"images/worn/{i}@1920.webp" for i in range(1, 6)},
    **{f"worn-{i}-768.webp": f"images/worn/{i}@768.webp" for i in range(1, 6)},
    **{f"design-{i}.webp": f"images/design/design-{i}@480.webp" for i in range(1, 4)},
    **{f"still-{n}.webp": f"images/sequence-{n}/beauty@768.webp" for n in ("one", "two", "three")},
}
# Collection grid: Cartier's own packshots (main and alternate strap), copied unchanged in their three widths.
LINEUP = [
    # rows as on the reference page: two, two, then three tiles
    [("CRWGRD0012", "Large, Yellow gold", "كبير، ذهب أصفر", "$57,000"),
     ("CRWGRD0011", "Medium, Yellow gold", "متوسط، ذهب أصفر", "$51,500")],
    [("CRW2RD0010", "Large, Yellow gold and steel", "كبير، ذهب أصفر وفولاذ", "$20,000"),
     ("CRW2RD0009", "Medium, Yellow gold and steel", "متوسط، ذهب أصفر وفولاذ", "$18,300")],
    [("CRWSRD0020", "Large, Steel, white dial", "كبير، فولاذ، ميناء أبيض", "$10,200"),
     ("CRWSRD0014", "Large, Steel, blue dial", "كبير، فولاذ، ميناء أزرق", "$10,200"),
     ("CRWSRD0019", "Medium, Steel, white dial", "متوسط، فولاذ، ميناء أبيض", "$9,300")],
]
for _row in LINEUP:
    for _sku, *_ in _row:
        for _v in (_sku, f"{_sku}_alt"):
            FILES[f"lineup/{_v}.webp"] = f"images/packshots/{_v}.webp"
            for _w in (208, 528):
                FILES[f"lineup/{_v}@{_w}.webp"] = f"images/packshots/{_v}@{_w}.webp"


def packshot(v):
    return f"{URL}lineup/{v}@208.webp 208w, {URL}lineup/{v}@528.webp 528w, {URL}lineup/{v}.webp 627w"

NOTICE = {
    "en": "Local reference preview. The films, gallery and design sequences are Cartier Roadster media, used on this computer for layout comparison only. They are not Madar products and are not published.",
    "ar": "معاينة مرجعية محلية. الأفلام والمعرض ومشاهد التصميم هنا وسائط Cartier Roadster، تُستخدم على هذا الجهاز فقط لمقارنة التصميم. ليست منتجات مدار ولا تُنشر.",
}


def worn(i, en, ar):
    return {"src": f"{URL}worn-{i}.webp", "srcMobile": f"{URL}worn-{i}-768.webp", "width": 1920, "height": 1080,
            "alt": {"en": f"Reference image (Cartier Roadster): {en}", "ar": f"صورة مرجعية (Cartier Roadster): {ar}"}}


def story(key, n, index, title, text):
    return {
        "key": key, "title": title, "text": text,
        "detail": f"{URL}design-{index}.webp",
        "sequence": {
            "width": 768, "height": 960,
            "still": f"{URL}still-{n}.webp",
            "desktop": {"base": f"{URL}sequences/{n}/d-", "frames": 120, "pad": 3, "ext": ".webp"},
            "mobile": {"base": f"{URL}sequences/{n}/m-", "frames": 60, "pad": 3, "ext": ".webp", "width": 480, "height": 600},
        },
    }


def manifest():
    return {
        "profile": "reference",
        "version": "ref1",
        "notice": NOTICE,
        "hero": {
            "kind": "video",
            "landscape": {"src": f"{URL}hero-landscape.mp4", "poster": f"{URL}hero-landscape.jpg", "width": 1920, "height": 1080},
            "portrait": {"src": f"{URL}hero-portrait.mp4", "poster": f"{URL}hero-portrait.jpg", "width": 900, "height": 1350},
            "alt": {"en": "Reference film (Cartier Roadster)", "ar": "فيلم مرجعي (Cartier Roadster)"},
        },
        "gallery": {
            "footnote": {"en": "Reference images © Cartier, local preview only.", "ar": "صور مرجعية © Cartier، للمعاينة المحلية فقط."},
            "items": [
                worn(1, "the watch worn with a jacket cuff", "الساعة على المعصم مع كمّ سترة"),
                worn(2, "a hand resting on a car", "يد مستندة إلى سيارة"),
                worn(3, "the watch worn at a steering wheel", "الساعة على المعصم عند المقود"),
                worn(4, "the watch worn outdoors", "الساعة على المعصم في الخارج"),
                worn(5, "the watch in a close crop", "الساعة في لقطة مقرّبة"),
            ],
        },
        "design": {
            "footnote": {"en": "Reference sequences © Cartier, decoded for local layout comparison.", "ar": "مشاهد مرجعية © Cartier، فُكّ ترميزها لمقارنة التصميم محليًا."},
            "stories": [
                story("case", "one", 1, {"en": "The case in profile", "ar": "الهيكل من الجانب"},
                      {"en": "Reference sequence: the case turns from its crown side until the dial faces you.",
                       "ar": "مشهد مرجعي: يدور الهيكل من جهة التاج حتى يواجهك الميناء."}),
                story("dial", "two", 2, {"en": "The dial comes forward", "ar": "الميناء يتقدّم"},
                      {"en": "Reference sequence: the watch rises on its bracelet and settles face on.",
                       "ar": "مشهد مرجعي: ترتفع الساعة على سوارها ثم تستقر مواجهة لك."}),
                story("bracelet", "three", 3, {"en": "Bracelet and strap", "ar": "السوار والحزام"},
                      {"en": "Reference sequence: the case back turns over and the strap closes around it.",
                       "ar": "مشهد مرجعي: ينقلب ظهر الهيكل ويلتف الحزام حوله."}),
            ],
        },
        "film": {
            "label": {"en": "Craft", "ar": "الصنعة"},
            "landscape": {"src": f"{URL}film-landscape.mp4", "poster": f"{URL}film-landscape.jpg", "width": 1280, "height": 720},
            "portrait": {"src": f"{URL}film-portrait.mp4", "poster": f"{URL}film-portrait.jpg", "width": 960, "height": 1707},
            "alt": {"en": "Reference film (Cartier Roadster savoir-faire)", "ar": "فيلم مرجعي (حرفة Cartier Roadster)"},
            "footnote": {"en": "Reference film © Cartier, local preview only.", "ar": "فيلم مرجعي © Cartier، للمعاينة المحلية فقط."},
        },
        # Collection grid as on the reference page: packshots on a light gradient, the alternate strap slides out on
        # hover. Cartier's names and USD prices are shown as reference text only: no link, no cart, no Madar price.
        "lineup": {
            "label": {"en": "The Roadster line", "ar": "مجموعة Roadster"},
            "name": {"en": "Roadster watch", "ar": "ساعة Roadster"},
            "width": 627, "height": 900,
            "rows": [[{
                "sku": sku, "title": {"en": en, "ar": ar}, "price": price,
                "srcset": packshot(sku), "altSrcset": packshot(f"{sku}_alt"),
                "src": f"{URL}lineup/{sku}@528.webp", "altSrc": f"{URL}lineup/{sku}_alt@528.webp",
            } for sku, en, ar, price in row] for row in LINEUP],
            "footnote": {"en": "Reference packshots and prices © Cartier, local preview only. These watches are not sold by Madar.",
                         "ar": "صور وأسعار مرجعية © Cartier، للمعاينة المحلية فقط. هذه الساعات لا تبيعها مدار."},
        },
        # Real-time 3D reference model, shown in its own section (never inside the Madar purchase configurator).
        # Part map, texture orientation, colours and variants live in model/model.json (hand-written, local only).
        "model": {
            "config": f"{URL}model/model.json",
            "label": {"en": "Reference model", "ar": "المجسّم المرجعي"},
            "title": {"en": "Cartier Roadster, reference model", "ar": "Cartier Roadster، مجسّم مرجعي"},
            "note": {"en": "Cartier's own 3D model, assembled here for a local design comparison. It is not a Madar watch and is not for sale. Madar's watches are in the next section.",
                     "ar": "مجسّم Cartier ثلاثي الأبعاد، رُكّب هنا لمقارنة التصميم على هذا الجهاز فقط. ليس ساعة من مدار ولا يُباع. ساعات مدار في القسم التالي."},
            "fallback": f"{URL}still-one.webp",
            "footnote": {"en": "Reference model © Cartier, local preview only.", "ar": "مجسّم مرجعي © Cartier، للمعاينة المحلية فقط."},
        },
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--model-source", type=Path, default=DEFAULT_MODEL_SOURCE)
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for target, source in FILES.items():
        (OUT / target).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(args.source / source, OUT / target)
    # 3D reference model: the four Draco-compressed GLB components, the PNG textures and the KTX2 environment,
    # copied unchanged into reference-local/model/ (same relative layout as the download's configurator/ folder)
    model = args.model_source / "configurator"
    if model.exists():
        for f in model.rglob("*"):
            if f.is_file():
                target = OUT / "model" / f.relative_to(model)
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(f, target)
    for n in ("one", "two", "three"):
        for kind, count in (("d", 120), ("m", 60)):
            missing = [i for i in range(count) if not (OUT / "sequences" / n / f"{kind}-{i:03d}.webp").exists()]
            if missing:
                raise SystemExit(f"sequence {n}/{kind}: {len(missing)} frames missing; run decode_vseq.py first")
    (OUT / "media.json").write_text(json.dumps(manifest(), ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT / "NOT-FOR-PUBLICATION.txt").write_text(
        "Cartier Roadster reference media for a local layout comparison. Downloading it does not grant reuse rights.\n"
        "Do not commit, package, deploy or publish this folder. Madar's own media in Content/media and Content/photos is the default.\n",
        encoding="utf-8")
    total = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"reference-local: {sum(1 for p in OUT.rglob('*') if p.is_file())} files, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
