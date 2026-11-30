# DBest AI Saathi — isolated QA pilot (2026-11-30)

This remains a **preview-only pilot**, not the production assistant or a live ordering/payment application.

## Isolation and current behavior

- Changes are restricted to `ai-saathi-pilot/` on `feat/ai-saathi-consolidated-20261129`.
- Preview product discovery, delivery quotes, and role validation use the dedicated Supabase development branch with synthetic records only. The APIs fail closed unless the isolated branch URL and public key are configured.
- No production Supabase or payment-gateway connection. Authenticated-session checks use isolated QA fixtures only; no live customer/vendor tokens or production orders are accessed.
- The preview role selector remains a demo fallback. When the app is embedded on a same-origin DBest session, the preview adapter sends the existing opaque role token to the backend resolver; the backend derives Customer, Partner, or Owner access from DBest session stores and ignores client-supplied roles.
- Product prices and delivery quotes can come from synthetic records and settings on the isolated branch. No real bookings, jobs, customer records, transactions, balances or reports are exposed.
- Voice input/output offers English, Hindi, Odia, Bengali, Tamil and Telugu, subject to browser/device speech support.
- The preview cart is mirrored to an isolated QA table for a backend-verified customer session, with a browser-local fallback. The server stores only validated product IDs and quantities; checkout and payment remain disabled.
- Model calls, payment and production writes remain disabled.

## Verification

Run `npm test` and `npm run check` from this folder (Node 22+). Tests cover six-language support, fail-closed AI spend gates, catalogue isolation, delivery-quote validation, role resolution, and customer order tracking. The preview-only `/api/qa-smoke` endpoint checks synthetic offers and delivery; use `?check=auth` to validate Customer, Vendor, Vaahak, Partner-account, and Owner sessions (including spoof/cross-role denial), `?check=member-cart` to save, restore and clear a cart through the authenticated QA customer session, `?check=tracking` for authenticated order status, `?check=order` for an idempotent two-vendor order creation/readback, or `?check=workflow` for the vendor/Vaahak PIN handover and payment gate. The order smoke remains payment-pending, applies zero test GST because synthetic products have no reviewed HSN, and sends no vendor or customer notifications. `/api/health` distinguishes isolated preview configuration from production DBest access.

## Remaining before a release

Complete same-origin integration and role-specific tool enforcement; connect prescription upload/review, a reviewed effective-dated GST registry, Razorpay checkout/verification, payment-gated delivery completion, precise live Vaahak location, and platform floating controls. Customer order status uses authenticated QA fixtures and the existing marketplace order-history path; speech replies follow the selected language. The QA branch can create/read a synthetic multi-vendor master order and exercise vendor and Vaahak handover through customer PIN verification, but delivery completion remains blocked until payment is verified. No Razorpay payment has been captured or verified. The preview does not expose private partner or owner data.
