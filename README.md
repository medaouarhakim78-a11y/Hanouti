# HANOUTI – حانوتي

Marketplace platform for merchants and customers in Chlef, Algeria.

## Run locally

Requirements: Node.js 20+.

1. Install dependencies:
   `npm install`
2. Configure the public Supabase variables in `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_AUTH_REDIRECT_URL` (optional)
3. Start the app:
   `npm run dev`

## Verification

- `npm run lint`
- `npm run test:qa`
- `npm run build`

## Cloudflare Workers deployment

The Cloudflare build uses `npm run build` followed by `npx wrangler deploy`. `wrangler.jsonc` publishes the generated `dist/` files to the `hanouti` Worker and enables SPA route fallback. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Cloudflare build variables; do not commit `.env.local`.

## Merchant and courier registration review

Before deploying the registration-review UI, apply `supabase/registration_approval_migration.sql` to the configured Supabase project after the existing schema and RBAC migrations. Existing merchant, store, and courier approvals are preserved; new registrations remain pending until an Admin reviews them.

The audited admin order-status RPC is defined in `supabase/schema.sql`. For an existing deployment, review `supabase/admin_order_audit_migration.sql` against the target schema before applying it. This migration is not run automatically and does not change RLS policies.

## HANOUTI SAVER and scheduled offers

Before using SAVER or the merchant offer schedule on an existing Supabase project, apply `supabase/saver_catalog_and_scheduled_offers.sql` after the marketplace schema and RLS setup. The migration adds the verified comparison catalog, admin-only product matching, and optional offer start/end timestamps. No catalog products are seeded: an admin must create canonical items and verify each matching store product before customers can compare it. Offer schedules control promotion visibility only; they do not change merchant prices.

The homepage best-seller section also requires `supabase/homepage_best_sellers_migration.sql` on the target project. Apply migrations deliberately in the Supabase SQL editor or the project's approved migration workflow; the application does not execute SQL automatically.
