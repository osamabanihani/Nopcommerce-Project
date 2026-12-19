"""Regenerate the 60-watch educational catalog so that data, images and the 3D model agree.

Writes store-data/catalog.json and Themes/Madar/Content/data/variants.json.
SKU, category and price are preserved from the existing catalog.
"""
import json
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
    "ivory": ("Ivory", "عاجي"), "silver": ("Silver", "فضي"), "champagne": ("Champagne", "شمبانيا"),
    "black": ("Black", "أسود"), "navy": ("Navy", "كحلي"), "green": ("Green", "أخضر"),
    "burgundy": ("Burgundy", "خمري"), "slate": ("Slate grey", "رمادي"),
}
STRAP = {
    "bracelet": ("Steel-link bracelet", "سوار معدني بحلقات"),
    "leather-brown": ("Brown leather strap", "سوار جلد بني"),
    "leather-black": ("Black leather strap", "سوار جلد أسود"),
    "leather-burgundy": ("Burgundy leather strap", "سوار جلد خمري"),
    "leather-green": ("Green leather strap", "سوار جلد أخضر"),
    "leather-navy": ("Navy leather strap", "سوار جلد كحلي"),
    "leather-tan": ("Tan leather strap", "سوار جلد عسلي"),
    "rubber-black": ("Black rubber strap", "سوار مطاطي أسود"),
    "rubber-navy": ("Navy rubber strap", "سوار مطاطي كحلي"),
}
MOVEMENT = {"automatic": ("Automatic (illustrative)", "أوتوماتيكية (توضيحية)"),
            "quartz": ("Quartz (illustrative)", "كوارتز (توضيحية)")}

def article(phrase):
    return ("an " if phrase[0].lower() in "aeiou" else "a ") + phrase.lower()


# (finish, dial, strap, size in mm) -- fifteen distinct watches per collection.
COLLECTIONS = {
    "classic-watches": ("classic", "automatic", "Classic", "الكلاسيكية", [
        ("steel", "ivory", "leather-brown", 40), ("gold", "ivory", "leather-black", 38), ("steel", "silver", "bracelet", 40),
        ("rose", "ivory", "leather-tan", 36), ("steel", "navy", "bracelet", 40), ("gold", "champagne", "bracelet", 38),
        ("steel", "black", "leather-black", 40), ("rose", "silver", "leather-burgundy", 36), ("gold", "black", "leather-brown", 40),
        ("steel", "ivory", "bracelet", 38), ("steel", "navy", "leather-navy", 40), ("rose", "champagne", "bracelet", 36),
        ("gold", "ivory", "bracelet", 40), ("steel", "silver", "leather-tan", 38), ("rose", "black", "leather-black", 40),
    ]),
    "automatic-watches": ("automatic", "automatic", "Automatic", "الأوتوماتيكية", [
        ("steel", "black", "bracelet", 42), ("steel", "navy", "leather-navy", 40), ("rose", "silver", "leather-brown", 40),
        ("steel", "green", "bracelet", 42), ("black", "slate", "leather-black", 42), ("gold", "ivory", "leather-brown", 39),
        ("steel", "silver", "leather-black", 40), ("steel", "slate", "bracelet", 40), ("gold", "green", "leather-green", 40),
        ("black", "black", "bracelet", 42), ("rose", "navy", "leather-navy", 39), ("steel", "ivory", "leather-tan", 40),
        ("gold", "black", "bracelet", 42), ("rose", "slate", "leather-black", 40), ("steel", "navy", "bracelet", 39),
    ]),
    "dress-watches": ("dress", "quartz", "Dress", "للمناسبات", [
        ("gold", "ivory", "leather-black", 36), ("rose", "ivory", "leather-burgundy", 34), ("steel", "silver", "leather-black", 38),
        ("gold", "champagne", "bracelet", 34), ("steel", "burgundy", "leather-burgundy", 36), ("rose", "silver", "bracelet", 34),
        ("gold", "black", "leather-black", 38), ("steel", "ivory", "bracelet", 36), ("rose", "champagne", "leather-brown", 36),
        ("gold", "burgundy", "leather-burgundy", 34), ("steel", "black", "leather-navy", 38), ("rose", "black", "leather-black", 36),
        ("gold", "silver", "leather-brown", 38), ("steel", "champagne", "leather-tan", 36), ("rose", "burgundy", "bracelet", 34),
    ]),
    "sport-watches": ("sport", "quartz", "Sport", "الرياضية", [
        ("steel", "black", "bracelet", 42), ("black", "black", "rubber-black", 44), ("steel", "navy", "rubber-navy", 42),
        ("steel", "green", "bracelet", 42), ("black", "slate", "rubber-black", 42), ("steel", "slate", "rubber-black", 40),
        ("steel", "burgundy", "bracelet", 40), ("black", "navy", "rubber-navy", 44), ("steel", "silver", "rubber-navy", 40),
        ("rose", "black", "rubber-black", 42), ("black", "green", "rubber-black", 44), ("steel", "navy", "bracelet", 44),
        ("black", "burgundy", "rubber-black", 42), ("steel", "black", "rubber-black", 40), ("rose", "navy", "rubber-navy", 44),
    ]),
}

NOTE_EN = ("Educational catalog. Images are renders of Madar's own illustrative 3D model; specifications, price and "
           "stock are for demonstration. No water-resistance rating, certification or warranty is claimed.")
NOTE_AR = ("كتالوج تعليمي. الصور مُنشأة من مجسم مدار التوضيحي ثلاثي الأبعاد، والمواصفات والسعر والمخزون للعرض فقط. "
           "لا ندّعي مقاومة ماء أو شهادات أو ضمانًا.")


def main():
    data = json.loads(CATALOG.read_text(encoding="utf-8-sig"))
    variants, seen = [], set()
    counters = {}
    for index, product in enumerate(data["products"], 1):
        category = product["category"]
        style, movement, label, label_ar, combos = COLLECTIONS[category]
        n = counters.get(category, 0)
        counters[category] = n + 1
        finish, dial, strap, size = combos[n]
        key = (style, finish, dial, strap, size)
        assert key not in seen, key
        seen.add(key)
        dial_en, dial_ar = DIAL[dial]
        strap_en, strap_ar = STRAP[strap]
        finish_en, finish_ar = FINISH[finish]
        product["name"] = f"Madar {label} {n + 1:02d}"
        product["nameAr"] = f"مدار {label_ar} {n + 1:02d}"
        product["shortEn"] = f"{size} mm, {finish_en.lower()}, {dial_en.lower()} dial, {strap_en.lower()}."
        product["shortAr"] = f"قطر {size} مم، هيكل {finish_ar}، ميناء {dial_ar}، {strap_ar}."
        movement_en, movement_ar = MOVEMENT[movement]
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
        variants.append({"index": index, "sku": product["sku"], "category": category, "style": style, "size": size,
                         "finish": finish, "dial": dial, "strap": strap, "date": style != "dress"})
    assert len(variants) == 60
    CATALOG.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    VARIANTS.parent.mkdir(parents=True, exist_ok=True)
    VARIANTS.write_text(json.dumps(variants, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("catalog:", len(data["products"]), "variants:", len(variants), "unique:", len(seen))


if __name__ == "__main__":
    main()
