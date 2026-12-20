# Verification report — 19 December 2026

Local store, Chromium (Playwright), SQL Server, Ollama `embeddinggemma:300m`.

## Run today, passed
| Area | Result |
|---|---|
| Build | Web project and plugins: 0 errors; a full rebuild shows one warning in nopCommerce's own VAT service code |
| Product pages | 60/60 in English and Arabic: status, name, SKU, specifications, catalogue price, image served and identical to the photograph assigned to that watch, no car wording; 12 photographs across the 60 watches by design (`watch-product-verification.json`) |
| Collections, search | 15 watches in each collection; filters shown; search by name finds the watch |
| Wishlist, compare | add, remove, empty states |
| Cart | quantity, removal, coupons without stacking, 3 JOD delivery, free from 100 JOD |
| Checkout | required-field validation; one delivery option; CliQ order #12 pending and unpaid; confirmation and order details |
| PayPal | Sandbox buttons load with USD SDK; note states the fixed rate |
| Currency checks | 100,000 rounding and round-trip cases |
| Forms | validation messages on contact, share by email, login |
| Concierge (earlier run) | Arabic, English, budget, collection, delivery/coupon/returns/warranty policy, invalid input, missing antiforgery token, model unavailable (503 with guidance) |
| Voice | unsupported browser fallback; consent before recording and editable transcript with a simulated recognizer; Arabic speech engine absent gives a clean 503 |
| 3D (photo relief), removed on 20 December 2026 at the owner's request; historical result | loads on desktop and phone; drag and touch drag tilt the photo; the idle sway moves and stops when paused; reduced motion starts paused with identical frames a second apart; without WebGL the selected watch's flat photo is shown and no canvas is created; drawing stops off screen; no script errors; no horizontal overflow |
| Homepage media profiles (20 Dec) | Madar profile unchanged and default; local reference preview: one hero film per viewport, pause/play, reduced motion loads no film or frames, sequences load lazily in a bounded queue, foreign host falls back to Madar; CliQ order 14 completed; details in Madar-reference-preview.md |
| Image sharpness | photos re-downloaded at 3600 px; product page serves a 1600 px picture (was 1000) at JPEG quality 90 (was 80); hero 2400 px, stage 1800 px; side-by-side zoom at device pixel ratio 2 shows sharper fabric, case edges and hands than before; all 60 product pages still show their assigned photo in English and Arabic |
| Configurator | collection, case, dial, strap and case-size choices reach all 60 watches |
| Concierge after the photo change | "green dial" (English and Arabic) returns Dress 12 and 14, which use the green-dial photograph; "rubber strap" returns closest sport matches without claiming a rubber strap |
| Hero reel | cross-fades while visible, stops off screen, shows the first photo still under reduced motion |
| Layout | no horizontal overflow on 48 page/language/viewport combinations; no broken images on sampled pages |
| Phone category pages | filters fold behind a button, watches visible on the first screen, filtering still works (English and Arabic) |
| Accessibility samples | visible focus on every tab stop sampled (4 pages); no text contrast failures on 8 pages in light and dark (text over images and video not measured); assistant button clears buying controls on phones |
| Presentation | 9 editable slides with Arabic notes; opened and rendered in PowerPoint |
| Delivery database | restored and served on a second instance; demo admin sign-in works; no PayPal keys, mail password or personal addresses found by byte scan |
| Clean install | source archive extracted to an empty folder: web project and three plugins built with 0 errors (one warning in nopCommerce's own VAT service code), served the delivery database, demo admin sign-in and theme files work |

## Reference 3D model (20 December 2026)

The local-only Cartier Roadster model section was tested on its own: assembly of all straps and materials, hands and date, drag, touch, keyboard, reset, pause, reduced motion, rapid choices, resize, off-screen suspension, no-WebGL and lost-context fallbacks, English and Arabic, light and dark, separation from the Madar profile, and a store smoke test (product, search, cart with MADAR10, wishlist, comparison, login). All passed; details and limits in [Madar-reference-model.md](Madar-reference-model.md).

## Collection grid (20 December 2026)

- Reference profile: the Cartier packshot grid (7 tiles, rows 2/2/3) with the hover strap reveal; no links or cart.
- Madar profile: "Madar line" with seven cut-out Madar watches; names, prices and links from the catalogue; tiles open the product pages.
- Both: desktop 1905 and 1440 px, phone 390 px; no errors, no failed requests, no horizontal overflow.
- Cut-outs are automatic (U²-Net) with three manual fixes recorded in the script: a backdrop streak beside watch 102, the cloth under watch 37's strap, and watch 31 turned upright.

## Historical, not repeated
PayPal Sandbox capture (order #7); CliQ order #11.

## Not executed
Real microphone; text-to-speech playback in either language; real email delivery; a new PayPal buyer payment or refund; physical phones; Safari and Firefox; screen reader; performance profiling; running `Initialize-Madar.ps1`.

## Limitations
- Arabic spoken replies need `piper-tts`, which is not installed on this machine.
- Specifications, prices and stock are illustrative; no certification, warranty or water resistance is claimed.
- The assignment document was not available.
- Product and site photographs show watches by other makers (Unsplash licence, makers' names removed) and are labelled as illustrations; each of the 60 watches has its own photograph (60 distinct images, checked by hash in the database on 20 December 2026).
- Logo removal is a local retouch: the patched areas are smoother than the dial around them under close inspection. Two candidate photographs were dropped because their logos could not be removed cleanly.
- Photos 37 and 21 are cut from about 1450 px of their originals and enlarged to 2000 px; photo 16's source holds little more detail than its 1800 px version. The other nine are cut from 2150 to 3560 px.
- The "Find your Madar" section with its photo-relief 3D was removed on 20 December 2026; the published site has no real-time 3D.

## One photograph per product (20 December 2026)

- 48 more Unsplash photographs were added so every product has its own (60 in all); the makers' names were removed and checked one by one in before/after close-ups.
- `tools/studio/build_catalog.py` assigns one photograph per product and writes the case finish, dial and strap from it. The seven products on the homepage grid keep the photographs their cut-outs were made from.
- Database (after a verified backup, `MadarAutoStore-before-unique-photos.bak`): 60 products, 60 distinct picture hashes, picture file names changed to `-p2` so thumbnails are regenerated and browser caches are bypassed. Orders: 16, unchanged.
- Browser check at 1440 px: the four collection pages, the Madar homepage and a product page: every product image distinct, no broken images, no console errors, no failed requests, no horizontal overflow. Product page specifications match the photograph (e.g. MAD-WATCH-048: blue dial, steel mesh strap).

## Cart gift-card box (20 December 2026)

- The store has no gift cards (0 rows in GiftCard, no gift-card products), so the gift-card code box in the cart is turned off. Database backed up first (`MadarAutoStore-before-giftcard-box.bak`). Checked with a product in the cart: gift-card box absent, discount-code box present.


## Gift cards update
Three additional virtual gift products (25 / 50 / 100 JOD) are available at /gift-cards. The existing 60 watches are unchanged. Cart redemption and balance lookup are enabled. Purchase, invalid/inactive rejection and redemption were tested: order 21 issues an inactive card; manual activation was performed for the demo test; order 22 redeems 68 JOD from 100 JOD, leaving 32 JOD. New cards require administrator activation. Email delivery was not tested. See Madar-gift-cards.md.
