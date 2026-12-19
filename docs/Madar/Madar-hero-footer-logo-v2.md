> **Historical note / سجل تاريخي:** an earlier stage of the project; it may not match the current store. See `START-HERE.md`.

# Hero, footer and logo — second design direction

This update supersedes the hero/footer/logo described in Madar-identity-refresh.md.

- Hero: split composition; short heading and purchase links occupy their own panel. Real footage shows a mechanic working on car brakes. On mobile the film and text stack, without overlapping.
- Film: Gustavo Fring / Pexels. Source https://www.pexels.com/video/a-mechanic-repairing-a-car-wheel-6870337/ . Website use permitted by https://www.pexels.com/license/ . No endorsement is claimed.
- Remote video playback is verified inside the store (readyState 4, playback advancing). Local download did not complete. This film requires internet; a local poster/background remains available. The previous animated still is no longer the hero video.
- Logo: bilingual typographic wordmark converted to vector outlines from the locally licensed Tajawal/Manrope fonts. The previous M icon is removed from header and footer.
- Footer: custom animated route, large destination link, interactive category destinations, concise utility/legal links. Pause/resume tested. Reduced-motion preference disables animation.
- Inner-page header background corrected to preserve wordmark and control contrast.

Validation: dotnet build passed with zero warnings and zero errors. JavaScript syntax passed. Mobile and desktop breakpoint views checked. Arabic hero reviewed visually; English mobile hero reviewed visually. No horizontal overflow in checked views. Video pause and footer pause/resume succeeded. Product-page header measured rgb(16,20,24), logo loaded. Homepage restored for review.
