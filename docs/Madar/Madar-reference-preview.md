# Local reference preview (Cartier Roadster media)

20 December 2026. This page covers how the homepage can show the downloaded Cartier Roadster media on this computer for a layout comparison, while the published store keeps Madar's own media.

## Rights and separation

- The media is Cartier's. The download's own `SOURCE.txt` says downloading it does not grant reuse rights. No publication permission has been given.
- It is used only in a **local reference profile**:
  - Files live in `src/Presentation/Nop.Web/Themes/Madar/Content/reference-local/`.
  - That folder is listed in `.gitignore` (project and GitHub mirror) and skipped by the GitHub mirror script, `tools/package-final.py` (which also asserts it is absent), and the package and staged-file scans.
  - No `.vseq` or `.mp4` file is tracked in Git.
- The page uses the reference profile only when **all three** hold:
  1. the store setting `madarsettings.mediaprofile` is `reference`;
  2. the request comes from this computer (loopback address **and** a `localhost`/`127.0.0.1` host name);
  3. `reference-local/media.json` exists.

  Otherwise it uses Madar's media. `Nop.Web.csproj` removes `Themes\Madar\Content\reference-local\**` from publish output (checked: 0 of 3,171 published content items), so a published copy has neither the files nor the manifest and always shows Madar's media.
- The delivery database clone deletes `madarsettings.mediaprofile`, so it starts with Madar's media.
- In the reference profile, each reference section has a footnote ("Reference images © Cartier, local preview only" and similar), and image and film labels start with "Reference". A page-wide notice bar was shown at first and removed on 20 December 2026 at the owner's request; the profile only ever appears on this computer.
- Files are copied byte for byte. Nothing is cropped, retouched or stripped of marks; the Cartier name stays visible on dials.
- Reference media is kept out of the configurator, product cards, the shop grid and product data. Prices and "Add to cart" always sit next to Madar's photographs, never next to a Cartier watch.
- Screenshots of the reference profile are kept only in `Desktop\NopCommerce Project\reference-comparison-local\`, not in `docs/`, the presentation or any package.

## 3D reference model

The reference profile also adds a "Reference model" section with Cartier's Roadster 3D model, assembled from the downloaded GLB files. See [Madar-reference-model.md](Madar-reference-model.md).

## Switching

| Want | Do |
|---|---|
| Reference preview by default on this computer | `UPDATE Setting SET Value='reference' WHERE Name='madarsettings.mediaprofile'`, then restart the site (settings are cached) |
| Madar media by default | `UPDATE Setting SET Value='madar' WHERE Name='madarsettings.mediaprofile'` (or delete the row), then restart |
| Compare once, without changing the setting | open `https://localhost:61484/?media=madar` or `?media=reference` (honoured only on this computer) |
| Replace the reference media with licensed or original Madar media later | put the files anywhere under the theme and point `Content/data/media.madar.json` at them: hero (`reel` of images or `video` with landscape/portrait files and posters), gallery items, design stories (detail image, still, desktop/mobile frame sets), optional `film`. No view changes are needed. Bump `version` so browsers fetch the new files |

Rebuild the local folder from the download: decode the sequences (below), then run `python tools/reference/build_reference_local.py [--source <download folder>]`.

## What the reference page does (observed 19–20 December 2026)

Desktop was viewed at 1440×900 and mobile at 390×844, in isolated automated browsers. Technical cookies only.

| Section | Implemented on the reference as | How it was established |
|---|---|---|
| Opening | Full-bleed **video** (landscape on desktop, portrait on mobile; only one is requested per viewport). A white title card rises at the bottom centre, and the frame closes into a rounded arch on scroll | network log by scroll position; screenshots |
| Introduction | Centred heading and paragraph under the arch | screenshots |
| Gallery | **Static images** (`worn/1–5`) in a full-width carousel with arrows | network log; screenshots |
| Find your Roadster | **Real-time 3D**: `.glb` models, `.ktx2` textures and an HDRI load at start; size, material and bracelet options; price; purchase button | network log (configurator/gltf, ktx2, basis transcoder) |
| Design (three stories) | Small thumbnail and text, with a large pinned frame scrubbed by scroll. The frames are **pre-rendered image sequences** in `.vseq` containers decoded by a video-decoder worker | network log (`video-decoder.worker`, `sequence-*/frames.vseq`); screenshots |
| Savoir-faire | Full-width **video** with a sound toggle | network log; screenshots |
| Collection grid | **Static packshots** (`images/packshots/<sku>.png` and `<sku>_alt.png`, 627×900, in 208/528/627 widths) in a six-column grid: rows of 2, 2 and 3 tiles, 4 px gutter, 96 px between rows; each tile a #FAF9F7→#EAE9E4 gradient with 128 px padding around a 264 px packshot, then "Roadster watch", the variant and the USD price. On hover the packshot moves 50 px aside while the alternate-strap packshot slides out from behind it (scale 0.9→1, blur and brightness cleared, 0.8 s, ease (.5, 0, .1, 1)). On phones the tiles are 104 px, the shift 20 px, and the blue-dial tile moves to the end at full width | the public page script: product table, grid component and animation values; screenshots |

Uncertain or not observed: exact easing curves, the pinning distances in pixels, and when frames start decoding. Deep DOM inspection was blocked by shadow roots. All three `.vseq` files are requested on page load, so the reference does not load them lazily.

## Asset-to-section map

| Madar section | Reference profile uses | Madar profile uses |
|---|---|---|
| Opening (`#ch-intro`) | `videos/hero_landscape.mp4` (1920×1080) / `hero_portrait.mp4` (900×1350), posters `hero_*.jpg` | three photographs, slow cross-fade |
| Gallery (`#ch-gallery`) | `images/worn/1–5@1920.webp`, `@768` on phones | four retouched Unsplash photographs |
| Find your Madar (`#find-your-madar`) | removed from the site on 20 December 2026 at the owner's request | removed |
| Design (`#ch-design`) | thumbnails `design/design-1–3@480.webp`; sequences `sequence-one/two/three/frames.vseq` decoded to 120 desktop frames (768×960) and 60 mobile frames (480×600) each; stills `sequence-*/beauty@768.webp` | 40-frame close-up sequences of Madar's photographs |
| Craft film (`#ch-film`, reference only) | `videos/savoir-faire_landscape@1280.mp4` / `savoir-faire_portrait@960.mp4` with posters | section not shown |
| Collection grid (`#ch-lineup`) | the seven Cartier packshots and their `_alt` versions, `.webp` in three widths; Cartier's variant names (with Arabic translations) and USD prices as reference text; no link, no cart, footnote "not sold by Madar" | "Madar line": seven Madar products named by SKU in `media.madar.json`; cut-out packshots of their Unsplash photographs (`Content/lineup/`); name, price and link from the live catalogue, size/case/dial line from `variants.json`; each tile links to its product page; no alternate-strap image, so no hover swap |
| Collections, shop, concierge, offers, delivery, footer | **unchanged** Madar content | same |

The sequence-to-story order was matched from the beauty stills:
- one: case and crown in profile, turning to the dial
- two: the watch rising on its bracelet to face on
- three: the case back turning over as the strap closes

Not used: packshots and swatches (they would sit next to Madar prices) and the other resolution variants.

## VSEQ conversion

**Result: decoding worked, with no protection involved.**

Each `.vseq` file is:
- a 4-byte little-endian header length
- a JSON header (`codec` avc1.640033, `codedWidth` 1536, `codedHeight` 1920, `description` = the base64 avcC box, and a `frames` list of offset, size, timestamp, duration and sync flag)
- the plain length-prefixed H.264 samples

There is no encryption, DRM or key. Each file holds 240 frames over 4 s, one keyframe, stored in decode order (B-frames).

The tools in `tools/reference/`:
1. `decode_vseq.py --source <download>/images --out <theme>/Content/reference-local/sequences` starts a small server on 127.0.0.1:8765. `--info` prints the headers.
2. `vseq-decoder.html?seq=one&variants=[...]` decodes with the browser's standard **WebCodecs `VideoDecoder`**. It feeds samples in file order, flushes, puts frames in presentation order by timestamp, scales each kept frame on a canvas, encodes it as WebP, and uploads the frames one at a time. It runs in Chrome or Edge, which ship H.264. The run used Playwright's bundled Chrome 159; `canPlayType` and `isConfigSupported` both reported support.
3. Variants used: desktop every 2nd frame at 768×960, quality 0.8; mobile every 4th frame at 480×600, quality 0.78.

   Result: 240/240 frames decoded per file, 180 files written, 0 failures. A contact sheet of every 20th frame shows smooth, correctly ordered motion.
4. `build_reference_local.py` checks all frames exist, copies the other files and writes `media.json`.

No file was renamed to pretend a conversion. The decoder and tooling are this project's own code, using only browser APIs, so no third-party decoder licence applies.

## Homepage behaviour (both profiles)

- **Opening film**
  - No `src` in the markup. `maison.js` picks landscape or portrait with the same media query as the `<picture>` still behind it, only when the film is first needed. One film is downloaded per visitor.
  - Muted, `playsinline`, looping. It plays only while visible and the tab is shown, and has a pause/play button; the visitor's choice wins.
  - Reduced motion or data saver: no film downloads, and the still is shown. If the film fails, it hides and the still remains.
- **Arch transition**: the existing scroll-linked `clip-path` that closes the opening frame into a rounded arch.
- **Sequences**
  - Frames load only within about one screen of the story, through a queue of at most 6 requests: every 16th frame first, then the gaps.
  - Loading pauses when the story moves away, and frames are released beyond about four screens.
  - The canvas is sized to the frame or the box at up to 2× density, and is redrawn only when the frame index changes. Missing frames are skipped.
  - Phones (≤900 px) use the 60-frame set. Reduced motion and data saver keep the still.
- **Craft film**: the same film logic, in a pinned frame (approximation of the reference's full-width film).

Approximations (behaviour not reproduced exactly):
- easing and pin distances
- the reference's sound toggle (our films are always muted)
- the reference's white title card animation (ours is the existing static card)
- sequences that start on scroll, where the reference decodes at load

## Side-by-side comparison (desktop 1440×900)

The comparison sheet and all captures are kept locally in `Desktop\NopCommerce Project\reference-comparison-local\`:
- `compare-desktop-20261220.jpg`
- `cartier-page-20261219\`
- `preview-20261220\`

Differences seen:
- **Opening**:
  - Same in both: full-bleed film with a white title card rising at the bottom centre.
  - Ours adds the reference notice above the film and a pause button.
  - The first frame differs only because the poster is a different moment of the same film.
- **Gallery**: same full-width framing and arrow carousel.
- **Find your watch**: deliberately different.
  - The reference shows Cartier's 3D watch with a purchase panel.
  - Ours keeps Madar's photo relief, collections, prices and cart button in both profiles, with the panel on the reading side (right in English, left in Arabic).
- **Design**:
  - Same in both: half-width pinned frame beside centred copy, alternating sides.
  - While one frame hands over to the next, the copy column is briefly empty. The reference shows the same pause between stories.
- **Film**: the reference uses a shorter full-width band with a sound toggle; ours is a pinned full-screen frame and stays muted (approximation).
- **Header**: the reference's black Shop button is Madar's burgundy; the Madar navigation, logo and store links stay.

## Test report (20 December 2026, local, isolated Playwright Chrome 159)

| Check | Result |
|---|---|
| Build | `dotnet build` Debug: 0 errors |
| Hero source selection | desktop requested only `hero-landscape.mp4` (playing, 1920×1080); mobile only `hero-portrait.mp4` (900×1350) |
| Autoplay and pause | playing on load; pause → paused, label "Play film"; play → playing, label "Pause film" (English and Arabic); paused when scrolled away |
| Reduced motion | 0 film requests, 0 frame requests, 3 stills shown |
| Sequences | desktop 360 frame requests (3×120), mobile 180 (3×60), frames advancing with scroll, e.g. 0 → 12 → 31 … → 119; Madar profile 120 (3×40) |
| Real-time 3D | canvas present; drag works; switching collection changes name, price and product link (Classic 01, 65 JOD → Dress 09, 385 JOD) |
| Profiles and fallback | default (setting `reference`) on localhost → reference; `?media=madar` → Madar; request to 127.0.0.1 with a foreign `Host` header → Madar |
| Arabic and English | `lang`/`dir` correct; section footnotes in both languages; no untranslated resource keys found |
| Light and dark | both readable (screenshots) |
| Anchors | every in-page link resolves |
| Product pages | all 60 product pages show their assigned photo in English and Arabic |
| Search, wishlist, compare | search "dress" returns results; wishlist and comparison list show the product |
| Cart and coupons | quantity 1 → 2 recalculates; MADAR5 −5 JOD, then MADAR10 replaces it with −10 % (larger wins, no stacking); removal works |
| Checkout, CliQ | guest checkout → "Jordan delivery (demo)" free above 100 JOD → CliQ Demo → order 14: 117 JOD, order pending, payment pending |
| PayPal | offered as "PayPal Sandbox"; `usesandbox` = True; no payment attempted |
| Errors and overflow | no page errors or 4xx responses; no horizontal overflow (mobile 0 px) |
| Packaging | reference folder ignored by both repositories, skipped by mirror and package, asserted absent; no `.mp4`/`.vseq` tracked |
| Roadster line grid (20 December) | 7 tiles in rows 2/2/3; tile 635 px tall at 1905 px wide, as on the reference; hover shows only the hovered tile's alternate strap and hides it on leave; phone 390 px: 2 columns, blue-dial tile last at full width; English LTR and dark mode readable; no errors, no failed requests, no overflow; with `?media=madar` the Madar line shows 7 linked tiles (first opens `/madar-dress-06`), all 7 packshots load, no failed requests, no overflow at 1905 and 390 px |

Not executed this time: a PayPal Sandbox payment (needs a buyer sign-in), real phones, Safari and Firefox, a screen reader. The delivery charge of 3 JOD below 100 JOD was verified earlier (order 12) and not repeated.
