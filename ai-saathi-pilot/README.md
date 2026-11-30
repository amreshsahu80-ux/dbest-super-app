# DBest AI Saathi — isolated QA pilot (2026-11-30)

This remains a **preview-only pilot**, not the production assistant or a live ordering/payment application.

## Isolation and current behavior

- Changes are restricted to `ai-saathi-pilot/` on `feat/ai-saathi-consolidated-20261129`.
- Preview product discovery and delivery quotes use a dedicated Supabase development branch with no production customer/vendor data. The APIs fail closed unless the isolated branch URL and public key are configured.
- No connection to production Supabase, payment gateways, customer/vendor sessions, live orders, Google Drive or Gmail.
- Customer, Partner and Owner role selection is a demonstration persona, not authentication or authorization.
- Product prices and delivery quotes can come from synthetic records and settings on the isolated branch. No real bookings, jobs, customer records, transactions, balances or reports are exposed.
- Voice input/output offers English, Hindi, Odia, Bengali, Tamil and Telugu, subject to browser/device speech support.
- The preview cart is stored in browser local storage on the current device; it is not tied to a DBest account and cannot be checked out.
- Model calls, payment and production writes remain disabled.

## Verification

Run `npm test` and `npm run check` from this folder (Node 22+). Tests cover six-language support, fail-closed AI spend gates, catalogue isolation and delivery-quote validation. The authenticated, preview-only `/api/qa-smoke` endpoint checks two synthetic vendor offers and their configured delivery quote without writing orders. `/api/health` confirms model calls, payments and production writes are disabled.

## Remaining before a release

Authenticate Customer, Partner and Owner through their existing role-specific backends and enforce permissions server-side; implement prescription review, category GST, order lifecycle, Razorpay test verification and voice order tracking; then complete end-to-end tests with non-production identities and payment credentials. The current preview does not enable those workflows.
