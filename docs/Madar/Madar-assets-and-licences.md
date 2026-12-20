# Assets and licences

| Asset | Source and licence |
|---|---|
| Product images, hero, gallery, collection tiles, design close-ups, 3D stage photos | 12 photographs from Unsplash, [Unsplash License](https://unsplash.com/license) (free to use and modify, attribution not required). Listed below and in `store-data/photos.json` |
| Cut-out packshots for the "Madar line" grid (`Content/lineup/`) | Made from seven of the same Unsplash photographs (retouched originals, makers' names already removed) by `tools/studio/cutout_packshots.py`; background removed with the U²-Net model |
| U²-Net salient-object model (`u2net.onnx`, 176 MB) | Apache-2.0 ([xuebinqin/U-2-Net](https://github.com/xuebinqin/U-2-Net)); file as published by the rembg project, MD5 `60024c5c889badc19c04ad937298a77b`. Used offline on the build machine only; not in the repository or the delivery package |
| Depth maps for the 3D stage | Drawn for this project (`tools/studio/build_photo_media.py`) |
| Three.js r187 with its loaders, Draco and Basis decoders | MIT and Apache-2.0, `Content/vendor/three-r187/` (LICENSE and README files) |
| Tenor Sans, EB Garamond, Noto Naskh Arabic, Tajawal | SIL Open Font License, `Content/fonts/OFL-*.txt` |
| Manrope, Noto Sans Arabic | SIL OFL; kept from the earlier design, not used by the current theme |
| Arabic voice (ar_JO Kareem, medium) | See `App_Data/MadarSpeech/MODEL_CARD`; Piper runtime is GPL-3.0-or-later, installed separately |
| nopCommerce 5.00.2 | nopCommerce Public License, `LICENSE.md` |

Cartier is a reference for composition only. Its name, logo, models and media are not part of the project.

## Photographs

The photographs show watches by other makers. They were cropped and the makers' names and logos on the dials were removed (the licence allows modification). They are used as illustrations only: the site says so in the gallery and on every product page, and no photograph is presented as the item sold. Photo 40 was uploaded by the watch brand Nordgreen's own Unsplash account. Credit is not required by the licence and is given here.

| # | Photographer | Unsplash page | Used for |
|---|---|---|---|
| 37 | Salvador Escalante | https://unsplash.com/photos/silver-and-white-analog-watch-EfjlkpoGjs4 | classic-watches |
| 38 | Marios Gkortsilas | https://unsplash.com/photos/black-leather-strap-silver-round-analog-watch-4eViEoxOzX0 | classic-watches |
| 16 | Hossein Fatemi | https://unsplash.com/photos/a-close-up-of-a-watch-on-a-black-surface-m_MRaOntuGs | classic-watches |
| 39 | QUENTIN Mahe | https://unsplash.com/photos/a-watch-sitting-on-top-of-a-leather-case-btSAf5f2TMo | automatic-watches |
| 30 | Jake Charles | https://unsplash.com/photos/watch-at-220-KLh1oaE5WvU | automatic-watches |
| 10 | Faraz Fayaz | https://unsplash.com/photos/a-black-minimalist-watch-with-a-leather-strap-3weffxf3mdk | automatic-watches |
| 40 | Nordgreen | https://unsplash.com/photos/white-round-analog-watch-at-10-10-1PosCRNoxJg | dress-watches |
| 102 | Fashion Needles | https://unsplash.com/photos/a-stylish-rose-gold-watch-rests-on-a-display-55ZjBmoOH1U | dress-watches |
| 110 | Fashion Needles | https://unsplash.com/photos/a-gold-watch-displays-its-emerald-green-face-OxbD3D1lMDA | dress-watches |
| 17 | Olga Kovalski | https://unsplash.com/photos/a-watch-sitting-on-top-of-a-white-cloth-JMljwG1tPM4 | sport-watches |
| 21 | Barrett Ward | https://unsplash.com/photos/round-black-analog-watch-with-brown-leather-band-reading-at-1010-P44RIGl9V54 | sport-watches |
| 31 | Rick Muigo | https://unsplash.com/photos/round-gray-analog-watch-with-brown-band-SX9IouL_qOg | sport-watches |
