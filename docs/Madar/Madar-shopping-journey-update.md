> **Historical note / سجل تاريخي:** an earlier stage of the project; it may not match the current store. See `START-HERE.md`.

# Shopping journey UI update

- Refined product cards, price hierarchy, image hover, and consistent purchase buttons.
- Product detail layout now separates the image from information and purchase controls; stacks on mobile.
- Cart includes an order summary, explicit next-step button, and an empty-state browse link.
- Three-stage order indicator follows cart, delivery/payment, and confirmation.
- Checkout panels use the shared charcoal/yellow system, clear active steps, and keyboard-operable completed step headings.
- Demo payment instructions remain explicit. Completion explains that no transfer is required.
- Improved dark-mode quantity input and secondary text contrast.

## Verification

Browser test completed educational order 3: 6 JOD item + 3 JOD shipping = 9 JOD. Database verified PaymentStatusId=10 (pending), OrderStatusId=10.
Reviewed Arabic and English product views, mobile layout at the browser minimum client width of 416 CSS pixels, home product grid, cart empty state, and all checkout transitions through completion. No horizontal overflow or broken loaded images in inspected views. Returned preview to Arabic/light.
JavaScript syntax validation passed. Changes are CSS/JavaScript; no backend logic changed. SQL backup completed and RESTORE VERIFYONLY passed.

Existing educational catalog and vehicle fitment limitations remain applicable. Existing additional sample shipping methods remain available; the tested selection is Jordan demo delivery.
