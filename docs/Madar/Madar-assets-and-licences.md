# Assets and licences

| Asset | Source and licence |
|---|---|
| Product images, hero, gallery, collection tiles, design close-ups, 3D stage photos | 60 photographs from Unsplash (one per product; 12 of them also used for the hero, gallery, tiles, close-ups and 3D stage), [Unsplash License](https://unsplash.com/license) (free to use and modify, attribution not required). Listed below and in `store-data/photos.json` |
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

### Catalogue photographs added 20 December 2026

48 more Unsplash photographs, so that each product has its own. They were picked from the Unsplash search pages (free-licence results only), downloaded from images.unsplash.com, and the makers' names were removed with `tools/studio/retouch.py`. Photographer names were not recorded (the licence does not require credit). Photo 111 has only its image link.

| # | Photographer | Unsplash page or image | Used for |
|---|---|---|---|
| n21 | not recorded | https://unsplash.com/photos/R43_tQDLWMo | classic-watches |
| n24 | not recorded | https://unsplash.com/photos/5_kn5-AC9SQ | classic-watches |
| n41 | not recorded | https://unsplash.com/photos/eAOl9QREIY0 | classic-watches |
| n107 | not recorded | https://unsplash.com/photos/aKrMVLlaPFY | classic-watches |
| n124 | not recorded | https://unsplash.com/photos/zI9Ufnro0MM | classic-watches |
| n151 | not recorded | https://unsplash.com/photos/7Iid4mkhh98 | classic-watches |
| n152 | not recorded | https://unsplash.com/photos/79ZUOdTdeRM | classic-watches |
| n161 | not recorded | https://unsplash.com/photos/aR2r44lROIg | classic-watches |
| n186 | not recorded | https://unsplash.com/photos/k78p5frXztU | classic-watches |
| n206 | not recorded | https://unsplash.com/photos/D5x_zt6Yecw | classic-watches |
| n181 | not recorded | https://unsplash.com/photos/y6vTi5zsYzs | classic-watches |
| n189 | not recorded | https://unsplash.com/photos/XH7hZrBEKZ8 | classic-watches |
| n2 | not recorded | https://unsplash.com/photos/12V36G17IbQ | automatic-watches |
| n94 | not recorded | https://unsplash.com/photos/JswN5fqOOiI | automatic-watches |
| n102 | not recorded | https://unsplash.com/photos/5NhqzpjV_zc | automatic-watches |
| n112 | not recorded | https://unsplash.com/photos/zL85PNpmWNo | automatic-watches |
| n65 | not recorded | https://unsplash.com/photos/5RLqEOcHbXo | automatic-watches |
| n113 | not recorded | https://unsplash.com/photos/jK43UMc8Tr8 | automatic-watches |
| n172 | not recorded | https://unsplash.com/photos/2O96cMHiaEo | automatic-watches |
| n171 | not recorded | https://unsplash.com/photos/pILASAfUTHw | automatic-watches |
| n177 | not recorded | https://unsplash.com/photos/qSlhCtzHge8 | automatic-watches |
| n162 | not recorded | https://unsplash.com/photos/uI78CBmZdOU | automatic-watches |
| n9 | not recorded | https://unsplash.com/photos/4R_WEmhx8og | automatic-watches |
| n23 | not recorded | https://unsplash.com/photos/bBTWoeep1vw | dress-watches |
| n46 | not recorded | https://unsplash.com/photos/Hvquvxmf8z8 | dress-watches |
| n57 | not recorded | https://unsplash.com/photos/83DnGfaWV24 | dress-watches |
| n61 | not recorded | https://unsplash.com/photos/fjggW87EzYU | dress-watches |
| n50 | not recorded | https://unsplash.com/photos/gzAImEQvZco | dress-watches |
| n109 | not recorded | https://unsplash.com/photos/lkSCA67uj0g | dress-watches |
| n123 | not recorded | https://unsplash.com/photos/3o9B6Z85PHo | automatic-watches |
| n147 | not recorded | https://unsplash.com/photos/bxIHlXL0bpw | dress-watches |
| n164 | not recorded | https://unsplash.com/photos/bAS_PnTzytc | dress-watches |
| n174 | not recorded | https://unsplash.com/photos/YZSiFdRHh28 | dress-watches |
| n179 | not recorded | https://unsplash.com/photos/G6iiN78FstU | dress-watches |
| n210 | not recorded | https://unsplash.com/photos/L6FjPgAmqs8 | dress-watches |
| n8 | not recorded | https://unsplash.com/photos/3XbFQkhWKIA | sport-watches |
| n16 | not recorded | https://unsplash.com/photos/fgCnYUwK_E8 | sport-watches |
| n18 | not recorded | https://unsplash.com/photos/9SD5cs9KVBE | sport-watches |
| n28 | not recorded | https://unsplash.com/photos/OvcuGfIwHuc | sport-watches |
| n42 | not recorded | https://unsplash.com/photos/oZ-SRyjW76k | sport-watches |
| n63 | not recorded | https://unsplash.com/photos/T8W1EJUKnbY | sport-watches |
| n74 | not recorded | https://unsplash.com/photos/8w4VcLfa-Q8 | sport-watches |
| n89 | not recorded | https://unsplash.com/photos/8cojlbp3pNU | sport-watches |
| n149 | not recorded | https://unsplash.com/photos/wPUwlOQ6gcU | sport-watches |
| n160 | not recorded | https://unsplash.com/photos/8Z4YsUdpupo | sport-watches |
| n183 | not recorded | https://unsplash.com/photos/ToDl8jaVFVI | sport-watches |
| n118 | not recorded | https://unsplash.com/photos/hHAbMazJ2Is | sport-watches |
| 111 | not recorded | https://images.unsplash.com/photo-1751437761644-460ae92e34c9 | dress-watches |
