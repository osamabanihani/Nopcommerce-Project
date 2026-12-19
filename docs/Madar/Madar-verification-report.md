# Verification report — 19 December 2026

Local store, Chromium (Playwright), SQL Server, Ollama `embeddinggemma:300m`.

## Run today, passed
| Area | Result |
|---|---|
| Build | Web project and PayPal plugin: 0 warnings, 0 errors. CliQ and shipping plugins built 0/0 earlier the same day |
| Product pages | 60/60 in English and Arabic: status, name, SKU, specifications, catalogue price, image, no car wording; 60 distinct images (`watch-product-verification.json`) |
| Collections, search | 15 watches in each collection; filters shown; search by name finds the watch |
| Wishlist, compare | add, remove, empty states |
| Cart | quantity, removal, coupons without stacking, 3 JOD delivery, free from 100 JOD |
| Checkout | required-field validation; one delivery option; CliQ order #12 pending and unpaid; confirmation and order details |
| PayPal | Sandbox buttons load with USD SDK; note states the fixed rate |
| Currency checks | 100,000 rounding and round-trip cases |
| Forms | validation messages on contact, share by email, login |
| Concierge | Arabic, English, budget, collection, delivery/coupon/returns/warranty policy, invalid input, missing antiforgery token, model unavailable (503 with guidance) |
| Voice | unsupported browser fallback; consent before recording and editable transcript with a simulated recognizer; Arabic speech engine absent gives a clean 503 |
| 3D | loads, drag, touch drag, vertical swipe still scrolls the page, pause, reduced motion, resize, WebGL failure fallback, stops off screen |
| Layout | no horizontal overflow on 48 page/language/viewport combinations; no broken images on sampled pages |
| Phone category pages | filters fold behind a button, watches visible on the first screen, filtering still works (English and Arabic) |
| Accessibility samples | visible focus on every tab stop sampled (4 pages); no text contrast failures on 8 pages in light and dark (text over images and video not measured); assistant button clears buying controls on phones |
| Presentation | 9 editable slides with Arabic notes; opened and rendered in PowerPoint |
| Delivery database | restored and served on a second instance; demo admin sign-in works; no PayPal keys, mail password or personal addresses found by byte scan |
| Clean install | source archive extracted to an empty folder: web project and three plugins built with 0 errors (one warning in nopCommerce's own VAT service code), served the delivery database, demo admin sign-in and theme files work |

## Historical, not repeated
PayPal Sandbox capture (order #7); CliQ order #11.

## Not executed
Real microphone; text-to-speech playback in either language; real email delivery; a new PayPal buyer payment or refund; physical phones; Safari and Firefox; screen reader; performance profiling; running `Initialize-Madar.ps1`.

## Limitations
- Arabic spoken replies need `piper-tts`, which is not installed on this machine.
- Specifications, prices and stock are illustrative; no certification, warranty or water resistance is claimed.
- The assignment document was not available.
