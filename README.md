# Madar Timepieces

## What the store is
An educational watch boutique on nopCommerce 5.00.2 (.NET 10, ASP.NET Core MVC, SQL Server) with its own theme, `Themes/Madar`. 60 illustrative watches in four collections of 15, Arabic and English, JOD, light and dark.

## Design reference
The Cartier "Roadster" universe page was inspected live at 1440x900 and 375x812. Madar follows its section order and interaction types with its own name, copy and fonts and with licensed Unsplash photographs; no Cartier asset is included. Page heights are within about 5% of the reference at both sizes.

Deliberate differences:
- Ivory and burgundy palette instead of white and black; the hero closes into a circle.
- Hero, gallery, tiles and product images are 12 Unsplash photographs of watches by other makers, with the makers' names removed, used as illustrations.
- The hero is a slow cross-fade of three photographs with a pause control, not a filmed video; there is no movement film ("Inside the watch" was removed with the renders).
- Store functions the brief requires are added: collections, cart/compare/wishlist on cards, concierge, offers, services.
- No social links or boutique finder.

### Homepage media profiles

All homepage media paths come from one manifest. `Themes/Madar/Content/data/media.madar.json` holds Madar's own, publishable media and is the default. A local-only reference profile, with the downloaded Cartier Roadster films, gallery and decoded design sequences, can be shown on this computer for a layout comparison. It is never committed, packaged or deployed. How it works, how to switch, the asset map, the VSEQ conversion and the tests are in [docs/Madar/Madar-reference-preview.md](docs/Madar/Madar-reference-preview.md). The same profile can also show Cartier's Roadster 3D model in a labelled "Reference model" section; its assembly, materials, behaviour and tests are in [docs/Madar/Madar-reference-model.md](docs/Madar/Madar-reference-model.md).

## Where things live
| Area | File |
|---|---|
| Home page | `Themes/Madar/Views/Home/Index.cshtml` |
| Header, footer | `Themes/Madar/Views/Shared/` |
| Styles | `Themes/Madar/Content/css/maison.css`, `concierge.css` |
| Behaviour | `Content/maison.js` (page), `chat.js` (concierge), `model-viewer.js` (local reference model only) |
| Concierge API | `Controllers/MadarAssistantController.cs`, `MadarSpeechController.cs` |
| Catalogue | `store-data/catalog.json`, `store-data/images/`, `tools/Apply-MadarCatalog.ps1` |
| Image pipeline | `tools/studio/retouch.py` (logo removal on 2000 px squares cut from the 3600 px downloads), `build_photo_media.py` (site images, depth maps; theme image links carry `?v=` so browsers fetch rebuilt files), `build_catalog.py` (catalogue text from the photos) |

## 3D and images
- The "Find your Madar" configurator (photo relief in 3D) was removed from the whole site at the owner's request on 20 December 2026: its home-page section, its header link and its scripts. Its files are kept in `backups-20261219-1931/finder-removed-20261220/`. The published site has no real-time 3D now; the only 3D is the local-only reference model ([docs/Madar/Madar-reference-model.md](docs/Madar/Madar-reference-model.md)).
- The design chapters scrub 40-frame close-ups cut from the same photographs.
- The cart shows only the discount-code box: the store sells no gift cards, so nopCommerce's gift-card code box is turned off (`shoppingcartsettings.showgiftcardbox`).
- Every one of the 60 watches has its own photograph; its specifications (case finish, dial, strap) are written from that photograph. Product pages say the photo shows a similar watch by another maker, not the item sold.

## Database changes made by `Apply-MadarCatalog.ps1`
Product text, slugs (old ones redirect), pictures, five filterable specifications, collection text and images, two topics, JOD format, picture sizes (800 px thumbnails, 1600 px product pages, JPEG quality 90), and nopCommerce's two sample air shipping methods hidden through shipping restrictions (undo in Admin > Configuration > Shipping > Restrictions). Customers, orders, carts, wishlists and plugin settings are not touched.

The local database also holds test data from 19 December: CliQ order #12 (pending, unpaid) and guest cart, wishlist and comparison rows.

## Payments, coupons, shipping
- CliQ Demo: simulated manual transfer; orders stay unpaid.
- PayPal Commerce: Sandbox only, settlement in USD at a fixed educational rate of 1 USD = 0.709 JOD. PayPal's own buttons include "Debit or Credit Card": sandbox test cards only, never a real card.
- MADAR10 (10%) and MADAR5 (5 JOD) do not stack; the larger applies.
- Delivery 3 JOD, free from 100 JOD.

## Backups
Pre-redesign database and source, and the previous package, are kept locally in `backups-20261219-1931`.


Run and restore instructions: `docs/Madar/START-HERE.md`. Test results: `docs/Madar/Madar-verification-report.md`.
