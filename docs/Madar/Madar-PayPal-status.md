> **Historical note / سجل تاريخي:** an earlier stage of the project; it may not match the current store. See `START-HERE.md`.

# PayPal Sandbox — current verification

Official Payments.PayPalCommerce 5.00.7 installed beside CliQ. Sandbox credentials saved by the user and OAuth/order retrieval verified successfully; credentials are not included in this report or source.

Local Sandbox adaptation: JOD store totals settle in USD at fixed educational parity 1 USD = 0.709 JOD. Conversion is disabled for production. Item amounts, shipping, discounts, rounded totals, approved amount comparisons and refund accounting use the settlement currency. Production webhook requirement remains; local Sandbox relies on authenticated create/approve/capture responses. External asynchronous events are not available on localhost. Loopback image URLs are omitted from PayPal requests.

Verified with a real Sandbox API order: 6 JOD item + 3 JOD shipping = 9 JOD. PayPal accepted 8.46 USD item + 4.23 USD shipping = 12.69 USD. Buyer approved using the Sandbox Personal account with the 5,000 USD fictitious PayPal balance selected; no real card was entered. PayPal order and capture both report COMPLETED (12.69 USD). nopCommerce order #7 is Paid / Processing with order total 9 JOD. Verified in browser, database, and authenticated PayPal API. End-to-end local return/capture test passed. Webhooks and production payments were not tested.

Build: 0 errors, 0 warnings.

Sources: https://developer.paypal.com/api/codes/currency and https://www.cbj.gov.jo/EN/Pages/Overview_of_the_Central_Bank_of_Jordan
