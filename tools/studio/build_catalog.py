"""Regenerate the 60-watch educational catalog so that text, specifications and photographs agree.

Writes store-data/catalog.json and Themes/Madar/Content/data/variants.json.
SKU, category and price are preserved from the existing catalog.
"""
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "store-data" / "catalog.json"
VARIANTS = ROOT / "src/Presentation/Nop.Web/Themes/Madar/Content/data/variants.json"

FINISH = {
    "steel": ("Stainless-steel finish", "فولاذي"),
    "gold": ("Gold-tone finish", "بلون ذهبي"),
    "rose": ("Rose-gold-tone finish", "بلون ذهبي وردي"),
    "black": ("Black finish", "أسود"),
}
DIAL = {
    "white": ("White", "أبيض"), "silver": ("Silver", "فضي"), "black": ("Black", "أسود"),
    "green": ("Green", "أخضر"), "brown": ("Brown", "بني"),
}
STRAP = {
    "bracelet": ("Steel-link bracelet", "سوار معدني بحلقات"),
    "bracelet-gold": ("Gold-tone link bracelet", "سوار حلقات بلون ذهبي"),
    "bracelet-rose": ("Rose-gold-tone link bracelet", "سوار حلقات بلون ذهبي وردي"),
    "mesh": ("Steel mesh strap", "سوار شبكي معدني"),
    "leather-brown": ("Brown leather strap", "سوار جلد بني"),
    "leather-black": ("Black leather strap", "سوار جلد أسود"),
    "leather-tan": ("Tan leather strap", "سوار جلد عسلي"),
    "leather-white": ("White leather strap", "سوار جلد أبيض"),
}
MOVEMENT = {"automatic": ("Automatic (illustrative)", "أوتوماتيكية (توضيحية)"),
            "quartz": ("Quartz (illustrative)", "كوارتز (توضيحية)")}

def article(phrase):
    return ("an " if phrase[0].lower() in "aeiou" else "a ") + phrase.lower()


# Each collection uses three photographs (store-data/photos.json); five watches share a photograph and differ in case size.
COLLECTIONS = {
    "classic-watches": ("classic", "automatic", "Classic", "الكلاسيكية", [36, 38, 39, 40, 41]),
    "automatic-watches": ("automatic", "automatic", "Automatic", "الأوتوماتيكية", [38, 39, 40, 41, 42]),
    "dress-watches": ("dress", "quartz", "Dress", "للمناسبات", [32, 34, 35, 36, 38]),
    "sport-watches": ("sport", "quartz", "Sport", "الرياضية", [40, 41, 42, 43, 44]),
}
PHOTOS = json.loads((ROOT / "store-data" / "photos.json").read_text(encoding="utf-8"))["photos"]
IMAGES = ROOT / "store-data" / "images"

NOTE_EN = ("Educational catalog. The photograph shows a similar watch by another maker, used as an illustration "
           "(Unsplash licence, maker's name removed); it is not a photograph of the item sold. Specifications, price and "
           "stock are for demonstration. No water-resistance rating, certification or warranty is claimed.")
NOTE_AR = ("كتالوج تعليمي. الصورة لساعة مشابهة من صانع آخر نستخدمها للتوضيح (برخصة Unsplash، وأُزيل اسم الصانع منها)، "
           "وليست صورة للقطعة المعروضة. المواصفات والسعر والمخزون للعرض فقط. لا ندّعي مقاومة ماء أو شهادات أو ضمانًا.")


def main():
    data = json.loads(CATALOG.read_text(encoding="utf-8-sig"))
    variants, seen, counters = [], set(), {}
    for index, product in enumerate(data["products"], 1):
        category = product["category"]
        style, movement, label, label_ar, sizes = COLLECTIONS[category]
        n = counters.get(category, 0)
        counters[category] = n + 1
        photo = [p for p in PHOTOS if p["collection"] == category][n // 5]
        size = sizes[n % 5]
        finish, dial, strap = photo["finish"], photo["dialColour"], photo["strap"]
        key = (category, photo["id"], size)
        assert key not in seen, key
        seen.add(key)
        dial_en, dial_ar = DIAL[dial]
        strap_en, strap_ar = STRAP[strap]
        finish_en, finish_ar = FINISH[finish]
        movement_en, movement_ar = MOVEMENT[movement]
        product["name"] = f"Madar {label} {n + 1:02d}"
        product["nameAr"] = f"مدار {label_ar} {n + 1:02d}"
        product["photo"] = photo["id"]
        product["shortEn"] = f"{size} mm, {finish_en.lower()}, {dial_en.lower()} dial, {strap_en.lower()}."
        product["shortAr"] = f"قطر {size} مم، هيكل {finish_ar}، ميناء {dial_ar}، {strap_ar}."
        product["descriptionEn"] = (f"<p>{label} collection watch with a {size} mm case in a {finish_en.lower()}, "
                                    f"{article(dial_en)} dial and {article(strap_en)}. Movement: {movement_en.lower()}.</p><p>{NOTE_EN}</p>")
        product["descriptionAr"] = (f"<p>ساعة من المجموعة {label_ar if label_ar != 'للمناسبات' else 'الخاصة بالمناسبات'} بهيكل {finish_ar} قطره {size} مم، "
                                    f"وميناء {dial_ar}، و{strap_ar}. الحركة: {movement_ar}.</p><p>{NOTE_AR}</p>")
        product["specs"] = [
            {"key": "Case diameter", "keyAr": "قطر الهيكل", "value": f"{size} mm", "valueAr": f"{size} مم"},
            {"key": "Case finish", "keyAr": "لون الهيكل", "value": finish_en, "valueAr": finish_ar},
            {"key": "Dial colour", "keyAr": "لون الميناء", "value": dial_en, "valueAr": dial_ar},
            {"key": "Strap", "keyAr": "السوار", "value": strap_en, "valueAr": strap_ar},
            {"key": "Movement", "keyAr": "الحركة", "value": movement_en, "valueAr": movement_ar},
        ]
        shutil.copyfile(ROOT / "store-data" / "photos-src" / "clean" / f"{photo['id']}.jpg", IMAGES / f"watch-{index:03d}.jpg")
        variants.append({"index": index, "sku": product["sku"], "category": category, "style": style, "size": size,
                         "finish": finish, "dial": dial, "strap": strap, "photo": photo["id"]})
    assert len(variants) == 60 and all(v == 15 for v in counters.values())
    CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    VARIANTS.parent.mkdir(parents=True, exist_ok=True)
    VARIANTS.write_text(json.dumps(variants, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("catalog:", len(data["products"]), "variants:", len(variants), "photos:", len({v["photo"] for v in variants}))


if __name__ == "__main__":
    main()
