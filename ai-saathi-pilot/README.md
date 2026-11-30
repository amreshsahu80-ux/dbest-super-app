# DBest AI Saathi — isolated QA pilot (2026-11-30)

This remains a **preview-only pilot**, not the production assistant or a live ordering/payment application.

## Isolation and current behavior

- Changes are restricted to `ai-saathi-pilot/` on `feat/ai-saathi-consolidated-20261129`.
- Preview product discovery, delivery quotes, and role validation use the dedicated Supabase development branch with synthetic records only. The APIs fail closed unless the isolated branch URL and public key are configured.
- No connection to production Supabase, payment gateways, live customer/vendor sessions, orders, Google Drive or Gmail.
- The preview role selector remains a demo fallback. When the app is embedded on a same-origin DBest session, the preview adapter sends the existing opaque role token to the backend resolver; the backend derives Customer, Partner, or Owner access from DBest session stores and ignores client-supplied roles.
- Product prices and delivery quotes can come from synthetic records and settings on the isolated branch. No real bookings, jobs, customer records, transactions, balances or reports are exposed.
- Voice input/output offers English, Hindi, Odia, Bengali, Tamil and Telugu, subject to browser/device speech support.
- The preview cart is stored in browser local storage on the current device; it is not tied to a DBest account and cannot be checked out.
- Model calls, payment and production writes remain disabled.

## Verification

Run `npm test` and `npm run check` from this folder (Node 22+). Tests cover six-language support, fail-closed AI spend gates, catalogue isolation, delivery-quote validation, role resolution, and customer order tracking. The preview-only `/api/qa-smoke` endpoint checks synthetic offers and delivery; use `?check=auth` to validate Customer, Vendor, Vaahak, Partner-account, and Owner sessions (including spoof/cross-role denial), or `?check=tracking` for authenticated order status. `/api/health` distinguishes isolated preview configuration from production DBest access.

## Remaining before a release

Complete same-origin integration and role-specific tool enforcement; connect prescription upload/review, a reviewed effective-dated GST registry, checkout, Razorpay verification, the full Vendor–Vaahak–Customer lifecycle, precise live Vaahak location, and platform floating controls. Read-only customer order status now uses the existing customer session and order-history endpoint, and the spoken reply follows the selected language. Then run full end-to-end tests using isolated identities and Razorpay test mode. The current preview still blocks order creation and payment, and does not expose private partner or owner data.
