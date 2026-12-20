# Gift cards — implemented and verified

Three virtual gift-card products: 25, 50 and 100 JOD, under /gift-cards. The existing 60 watches and four watch collections are unchanged. Header/footer links and a gift-card balance link are included. Recipient fields, gift message and cart redemption share the Madar design tokens in Arabic/English and light/dark.

## Workflow
Gift cards are issued inactive by native nopCommerce after order placement. The administrator reviews the demo purchase and activates the card at Admin > Sales > Gift cards. Do not activate unpaid real orders. This store uses demo funds only. Automatic email delivery is not claimed; SMTP must be configured and verified separately. The admin can provide the code through the approved demo process.

## Executed tests
- Blank recipient/sender details rejected with native validation.
- Virtual 100 JOD gift card purchased through CliQ Demo: order 21, unpaid; shipping 0; issued card 1 inactive.
- Invalid coupon and inactive card rejected.
- Card 1 explicitly activated for this educational test only; no order payment status altered.
- Card applied to watch 65 JOD plus delivery 3 JOD: 68 JOD redeemed; total 0; remaining 32 JOD.
- Native checkout completed order 22. GiftCardUsageHistory records 68 JOD, leaving 32 JOD. Zero-total order marked paid by native checkout without an external payment.
- Eight layout/theme/language combinations checked at 1440 and 390 px: no horizontal overflow; dark fields have light text on dark backgrounds.
- Arabic form labels corrected and verified as readable text, with matching input label associations.

## Installation and recovery
Run tools/Add-MadarGiftCards.ps1 -ProjectRoot <project-root> to install idempotently. Restart or clear nopCommerce cache after settings changes. A pre-change backup exists locally as Madar-before-gift-cards.bak. The database changes and gift images must accompany source when exporting a fresh delivery.

## Limits
No actual money or email delivery was tested. Orders 21 and 22 and card 1 are educational verification records. The final delivery archive was refreshed after these checks, including the three gift products and cart redemption setting.
