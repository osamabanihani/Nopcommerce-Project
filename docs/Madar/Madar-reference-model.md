# Local reference model (Cartier Roadster 3D)

The local reference preview can show Cartier's own Roadster 3D model in a section of its own, "Reference model", after the gallery. It is there to compare Madar's page with the reference design on this computer only.

## Rights and separation

- The model, its textures and its environment map belong to Cartier (the glTF files carry the copyright "abeto", the studio that built the configurator). Downloading them gave no right to publish, rebrand or sell them.
- The section is labelled "Cartier reference, not a Madar product" and says the watch is not for sale. It shows no price and no purchase button; its only action goes to Madar's own watches ("Browse Madar watches").
- Logos printed on the dial (CARTIER, AUTOMATIC) are left as they are.
- The files live in `Themes/Madar/Content/reference-local/model/`, which is:
  - ignored by Git in this project and in the GitHub mirror (and `*.glb` and `*.ktx2` are ignored everywhere);
  - removed from the publish output by `Nop.Web.csproj`;
  - excluded from the source package by `tools/package-final.py`, which also fails if any `.glb`, `.ktx2` or `reference-local` file gets in;
  - served only to loopback requests whose host is `localhost`, `127.0.0.1` or `[::1]`; any other host gets 404 (the handler is in `Nop.Web.Framework/Infrastructure/Extensions/ApplicationBuilderExtensions.cs`).
- Madar's own "Find your Madar" configurator was removed from the site on 20 December 2026 at the owner's request. The published (Madar) page therefore has no 3D section; the button in this section now goes to Madar's collections.

## Switching

Nothing new to switch: the model follows the existing media profile.

| Want | Do |
|---|---|
| Madar only (default, publishable) | Leave `madarsettings.mediaprofile` at `madar`, or open `https://localhost:61484/?media=madar` |
| Reference films, gallery and model | Set the profile to `reference`, or open `https://localhost:61484/?media=reference` (works on this computer only) |
| Rebuild the local reference folder | `python tools/reference/build_reference_local.py` (add `--model-source <folder>` if the 3D download moved) |

With the Madar profile the page has no model section, loads no `model-viewer.js` and requests nothing from `reference-local`.

## Files

| File | Published | Role |
|---|---|---|
| `Themes/Madar/Content/model-viewer.js` | yes (generic code, no Cartier data) | Lazy 3D viewer: loading, assembly, materials, controls |
| `Themes/Madar/Content/vendor/three-r187/` | yes | three.js r187 with GLTFLoader, DRACOLoader, KTX2Loader, RoomEnvironment, and the Draco and Basis decoders |
| `Themes/Madar/Views/Home/Index.cshtml` | yes | Renders the section only when the active manifest has a `model` block |
| `Themes/Madar/Content/css/maison.css` | yes | `.mz-model-*` styles |
| `Content/reference-local/media.json` (`model` block) | no | Section labels, note, fallback still, footnote |
| `Content/reference-local/model/model.json` | no | The central asset and material configuration (below) |
| `Content/reference-local/model/gltf/*.glb`, `watch/**`, `hdris/*.ktx2` | no | Cartier's files, copied unchanged |
| `Content/reference-local/lab.html`, `ktx-test.html` | no | Local test pages used to work out the part map and texture orientation |

Everything the viewer needs to know about the model is in `model.json`: files, part IDs, texture roles and orientation, colours, the four materials, the straps, the home pose and the screen-reader label. Replacing the model with a licensed or original one means writing a new `model.json`, not changing the viewer. Two limits: the viewer expects the same kind of part-ID attribute (`_id`) in the new files, and `*.glb` and `*.ktx2` are currently ignored by Git and left out of packages everywhere, so a Madar-owned model would need those two rules narrowed to `reference-local/` first.

## Assembly

- The four GLB files (head, metal bracelet, leather strap, rubber strap) are glTF 2.0 with `KHR_draco_mesh_compression`. They load through GLTFLoader and DRACOLoader with the bundled WASM decoder.
- All four were authored in one shared frame at identity transforms: the straps meet the lugs with no offset. They are therefore added unchanged to one group. Nothing is re-centred, scaled or moved per component. The whole watch is centred once, from the bounding box of the parts on show.
- Model axes: the dial faces +Y, the crown points +X, 12 o'clock is −Z. The viewer turns the group by 90° about X so the dial faces the camera with 12 o'clock up.
- Checked visually from the front, top and side, and at 12 rendered combinations (4 materials × 3 straps): no gaps, no floating parts and no scale mismatch; the crown is on the right of the dial; only the chosen strap is drawn.
- Parts are defined by a per-vertex `_id` attribute, not by mesh names. The viewer splits each mesh into material groups by that ID:

| Mesh | ID → part |
|---|---|
| Head | 0 case (crown where x ≥ 0.196), 1 bezel, 2 screws, 3 inner case, 4 dial, 5 date disc, 6 seconds hand, 7 minute lume, 8 minute hand, 9 hour lume, 10 hour hand; `head-big-crystal` is the glass |
| Metal bracelet | 1 and 99 centre links, 2 outer links, 3 clasp |
| Leather strap | 1 clasp, 2 lug fittings, 3 outside leather, 4 lining, 5 bottom stitching, 6 top stitching |
| Rubber strap | 1 clasp, 2 fittings, 99 rubber |

The roles were worked out by drawing each ID alone in a highlight colour (`lab.html`, `__iso`).

- The hands are separate meshes pivoting on the dial centre and show the visitor's local time; the date disc shows today's date. Checked at 3:00, 7:45:45 and 10:10:30, and for days 1, 10, 20 and 31.

## Textures and materials

Texture roles were confirmed by rendering each texture on the model and reading the printed text, not from file names.

| Texture | Used as | Colour space | Orientation |
|---|---|---|---|
| `interior-parts-highq.png` | Masks for the dial print: R metal parts, G printed text, B numerals. Combined on a canvas into a colour map and a metal/roughness map, per dial colour | data (masks) | glTF default (flipY off): CARTIER and AUTOMATIC read correctly |
| `interior-normal-highq.png` | Dial normal map | data | flipY off |
| `aoInterior.png` | Dial ambient occlusion | data | flipY off |
| `numbers.png` | Date disc | sRGB | flipY on; 31 numerals 11.6° apart |
| `l-normal4-highq.png`, `l-rough4-highq.png` | Leather normal and roughness, repeating | data | — |
| `c-normal-lowq.png`, `c-rough-highq.png` | Rubber normal and roughness, repeating | data | — |
| `hdri-bake-1-grey-2.ktx2` | Environment reflections (equirectangular) | linear HDR | Decoded by KTX2Loader and the Basis transcoder (ASTC HDR source, BC6H on this GPU) |

`metalRoughness-highq.png` is now used for the brushed lines (data texture, repeating). Not used, so not downloaded by the page: `ao.png`, `details1/2/3-normal`, `hand-shadows`, `logo.png`, `bnoise*`, `metalNormal`, `l-normal2`, `l-rough2`. They belong to effects the viewer does not reproduce (caseback engraving, hand shadows, brushed anisotropy, strap logo).

Colours come from the reference page's public configuration module: gold #f8c677, steel #b8b8b8, the white dial on gold or two-tone, the white dial on steel (blue hands), the blue dial, grey and blue leather, and blue rubber.

## Behaviour: observed, inferred, approximate

| Behaviour | Source | Here |
|---|---|---|
| Watch upright, seen from the 9 o'clock side with the crown at the far edge; options panel beside it | Observed; exact values in the module (camera fov 30°, phi 90°, theta −25°) | Same camera: it orbits to theta −25° at eye level with a 30° lens; the user's drag turns the watch |
| Light grey stage (#F7F7F7), ACES Filmic tone mapping | Module | Same |
| Each part reflects the environment at its own angle and strength (case 1.5, dial 1.75, bracelet 1.5, leather and rubber 2, glass 2) | Module | Same values through three.js `envMapRotation`; the hands use the case angle, because the module's own hand angle turns them dark in three.js |
| Horizontal drag turns the watch freely; vertical mouse drag tilts it | Observed | Same; tilt limited to ±63° |
| On release the watch springs back to its pose in about 1.5 s | Observed | Same, with a damped spring |
| No automatic rotation; the mouse wheel scrolls the page | Observed | Same |
| Vertical swipe on the watch scrolls the page on phones | Observed (235 px) | Same (`touch-action: pan-y`; 225 px measured) |
| Four materials; metal bracelet or a second strap per material | Observed | Four materials; all three straps for any material |
| Choosing an option fades the watch out and in (about 2.4 s) | Observed | Shorter fade (about 1 s); none with reduced motion |
| Live time on the hands | Inferred from the module | Same |
| Large and Medium sizes | Observed | Only Large: the medium case is not in the download. Medium is shown disabled with that reason, and the watch is not rescaled to fake it |
| Specifications overlay with callouts and glowing lume | Observed | Not built |
| Price and purchase | Observed | Left out on purpose |
| Brushed sides: `metalRoughness` as a line roughness map, tiled along the 12-6 axis of the case | Module | Same texture on the case and the bracelet's outer links and clasps, through a second UV set computed per vertex (lines along each face's length). Bezel, crown and centre links stay polished. The module's brushing-direction map (`metalNormal`, anisotropy) is not used: with three.js's derived tangents it gave blotches on these curved faces |
| Caseback engraving, hand shadows, transmissive glass | Inferred from the module | Not reproduced: no engraving, no hand shadows, a light transparent glass |
| Overall look | — | Close to the reference after the change above (pale gold, white dial); the reference's SMAA edge smoothing is not reproduced, so edges look slightly harder (see `r2-cmp.jpg`) |

Added here, not in the reference: keyboard control (arrow keys turn 15°, Home or Escape resets), a Reset view button, and a pause button that stops the seconds hand.

## Loading and performance

- `model-viewer.js` is a module loaded only with the reference profile. It fetches the configuration and three.js only when the section is within 600 px of the screen.
- First view loads the head, the metal bracelet, three dial textures, the date texture and the environment. The leather or rubber strap and its two textures load only when chosen, once, and are then cached.
- Rendering is on demand: once per second for the seconds hand, and every frame only while dragging or springing back. Measured: 0 renders in 3 s with the section off screen, 3 renders in 3 s when idle on screen.
- The device pixel ratio is capped at 1.5 on phones and 2 on desktops. Rendering stops when the tab is hidden.
- Without WebGL, or if loading fails, the still image stays and a status line explains it. If the GPU context is lost the still image returns with a reload hint.
- A newer choice always wins: a slower load for an earlier choice is dropped, and every click is kept, so choosing a strap and then a colour quickly gives both.
- Only one copy of three.js (r187) is loaded now that Madar's configurator is gone.

## Dependencies and licences

| Component | Licence |
|---|---|
| three.js r187 and its loaders (`vendor/three-r187`) | MIT |
| Draco decoder (`addons/libs/draco`) | Apache-2.0 |
| Basis Universal transcoder (`addons/libs/basis`) | Apache-2.0 |
| ktx-parse | MIT |
| zstddec | MIT and BSD (zstd) |
| Cartier Roadster model, textures, environment | Cartier; no licence. Local comparison only |

## Test report (20 December 2026, local, isolated Playwright Chromium)

All on `https://localhost:61484` with an RTX 3070 (ANGLE D3D11).

Passed:
- All four GLBs decode with Draco; the needed textures and the KTX2 environment load (`data-environment="ktx2"`); no console errors.
- Assembly and materials: 12 combinations rendered; dial text readable and the right way round; hands and date correct; leather, rubber and metal clearly different.
- Desktop drag turns and tilts; released, it returns to the pose (−0.597 from −0.6).
- Keyboard: two arrow presses turn 30°; Home and the Reset button return to the pose.
- Pause stops the seconds hand and sets `aria-pressed="true"`; resume starts it again.
- Reduced motion: no fade, the watch snaps back on release, the pause button is disabled.
- Six rapid clicks end on the last choice (steel and gold with rubber), with matching pressed buttons.
- Resizing keeps the selection and resizes the canvas.
- Off screen: no rendering.
- No WebGL: still image and explanation. Lost GPU context: the canvas is hidden, the still image is visible (`naturalWidth > 0`) and a reload hint appears.
- Hidden tab: 0 renders in 3 s; rendering resumes when the tab is visible again.
- Mobile 390×844: a vertical swipe over the watch scrolls the page 225 px; a horizontal swipe turns it and does not scroll; canvas at 1.5× pixel ratio; no horizontal overflow.
- English (LTR) and dark mode read correctly; Arabic (RTL) and light mode read correctly.
- Madar profile: no model section, no viewer script, no request to `reference-local`. After the configurator's removal (20 December): no "Find your Madar" section or link in either profile, no console errors, no failed requests, no horizontal overflow on desktop or phone, and "Browse Madar watches" lands on the collections.
- Store: product, search, cart, wishlist, comparison and login pages return 200; adding a watch and applying MADAR10 gives 65 − 6.5 + 3 shipping = 61.5 JOD.
- Assistant: on a 390×844 phone the assistant button never covers the material, strap, Reset, pause or "Browse Madar watches" controls (each checked scrolled to the bottom and the middle of the screen); it opens and closes with Escape.
- Foreign host (`Host: shop.example.com` via 127.0.0.1): `model.json`, GLB, KTX2, textures and the lab page return 404; the publishable `model-viewer.js` and `vendor/three-r187` return 200.

Not executed in this round: checkout, payment-method selection (CliQ Demo, PayPal Sandbox) and order confirmation, because no checkout or payment code changed (they passed in the earlier rounds listed in the verification report); real phones; Safari and Firefox; a screen reader; a GPU without BC6H support (the viewer would fall back to the built-in room lighting).

Test data left behind: two guest carts from these runs, each with Madar Classic 01, one with MADAR10 applied. They belong to throwaway browser sessions and can be removed from the admin area.

Screenshots (local only, contain Cartier imagery): `C:\Users\user\Desktop\NopCommerce Project\reference-comparison-local\model-preview-20261220\`: `r2-cmp.jpg` (reference beside the current render), `compare-desktop.jpg` (before the lighting change), `variants-sheet.jpg`, `date3-sheet.jpg`, `h-compare.jpg`, `m-sheet.jpg`, `en-dark.png`, `i-fallback.png`.
