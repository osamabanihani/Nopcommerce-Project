# Madar Timepieces — final watch conversion

60 educational watches, four collections of 15: classic, automatic, dress and sport. Arabic/English, JOD, light/dark controls, wishlist, comparison, email sharing, coupons and native nopCommerce checkout retained.

## Original 3D experience
The local Three.js model is an original procedural, illustrative Madar watch. Drag rotates it; page scrolling changes its angle. Pause and reduced-motion controls are supported, with a static fallback for unavailable WebGL. This is not a Cartier model or an exact reproduction of its website animation. Cartier reference could not be inspected directly. No Cartier branding or models are distributed.

60 catalog images were rendered independently from this model with variant case, dial and strap colors. They illustrate educational products rather than commercial certified timepieces. Editorial photography: https://images.unsplash.com/photo-1524805444758-089113d48a6d and https://images.unsplash.com/photo-1523275335684-37898b6baf30 . Three.js MIT license is included beside the local module.

## Verification
- .NET build: zero warnings and errors.
- 60 product pages: HTTP 200.
- 48 page/viewport/language combinations sampled; no horizontal overflow.
- Wishlist images checked after decoding: no broken images.
- Original 3D canvas ready; drag changed pixels; pause state toggled.
- Watch AI query returned HTTP 200 and 3 recommendations under 200 JOD.
- CliQ demo order 11 completed; remains a non-paid simulated transfer.
- PayPal Sandbox integration preserved. Currency suite passed 100,000 rounding/round-trip cases. Previous completed Sandbox capture was order 7; a new PayPal buyer capture was not repeated in this watch conversion.
- Six editable PowerPoint slides with Arabic notes passed structural/layout and re-import checks.

## Restore and run
Restore MadarAutoStore.bak to a local SQL Server database and configure App_Data/appsettings.json using the included example. Build using Setup-Madar.ps1; run tools/Start-Madar.ps1. Restore is the preferred installation path for this finished catalog. Do not rerun the historical auto-parts seed script Initialize-Madar.ps1.
PayPal client/secret and email passwords are removed from the delivery database. Configure your own Sandbox credentials to repeat PayPal tests; never use a real card. Ollama embeddinggemma:300m is required for semantic recommendations. Voice input requires browser support and user permission.

Historical product URLs are retained for backwards compatibility; current visible names and SKUs are watches.
