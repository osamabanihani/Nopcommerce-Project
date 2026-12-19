> **Historical note / سجل تاريخي:** an earlier stage of the project; it may not match the current store. See `START-HERE.md`.

# Madar visual identity refresh

## Implemented
- Original vector symbol: wheel orbit and an M shaped road, used in navigation and footer.
- Locally hosted Tajawal Arabic font with OFL license; Manrope retained for English.
- Integrated language and appearance controls, responsive navigation, accessible search disclosure.
- Larger hero with a 10-second muted MP4 camera-motion loop made from the existing owned hero illustration, not newly filmed footage or a newly generated scene. Approx. 604 KB. Pause control; poster fallback; reduced-motion and data-saver loading behavior.
- Homepage sections: category discovery, assistant explanation, featured products, coupon codes MADAR10/MADAR5, shopping steps, delivery/support links.
- Compact footer with shop/support destinations, privacy and terms.
- Product name, rating affordance, price, quantity and purchase controls have a clearer scale and spacing.

## Validation
- dotnet build: succeeded, 0 errors, 0 warnings.
- JavaScript syntax checks passed.
- Browser checked Arabic/light and English/dark; mobile and desktop breakpoint layouts.
- Hero video reached readyState 4 and pause control paused it.
- Mobile search panel remained within the client viewport. No horizontal overflow in inspected home, product, cart and checkout views.
- Add-to-cart showed success feedback, cart totals and next-step guidance appeared, and checkout loaded. Test items removed afterwards; cart restored empty.
- Loaded homepage images: zero broken images.
- Clipboard access was not confirmed in the automated browser. Coupon controls include a timeout and visible-code fallback when clipboard access is unavailable.
- Full demo order was verified in the preceding journey test; payment remains pending and no real transfer is involved.

## Design references and licenses
The layout research reviewed category discovery and promotional sections at [AutoZone](https://www.autozone.com/) and product information/filter organization at [FCP Euro](https://www.fcpeuro.com/Parts). No third-party theme code or branding was copied.
[Tajawal font source and OFL license](https://github.com/google/fonts/tree/main/ofl/tajawal).
Runway video generation was unavailable in the connected plan; the local motion treatment avoids an external video-generation dependency.
