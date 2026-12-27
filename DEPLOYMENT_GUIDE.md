# DEPLOYMENT GUIDE

## Prerequisites
- Supabase project
- Vercel project
- GitHub repo
- Meta app (for Instagram features) — optional for initial deploy

## Supabase
1. Create project and capture URL/anon key/service role key.
2. Apply migrations from `supabase/migrations` in order.
3. Create storage buckets: `property-media`, `avatars`, `documents`.
4. Configure Auth URL settings:
   - Site URL: `https://your-domain`
   - Redirect URLs: `https://your-domain/auth/callback`, `http://localhost:3000/auth/callback`
5. Enable RLS (migrations do this) and verify policies.

## Vercel
1. Import GitHub repo.
2. Set env vars from `ENVIRONMENT_VARIABLES.md`.
3. Build command: `npm run build`.
4. Add Cron Jobs (Vercel Cron) for:
   - `/api/jobs/instagram-sync` every 6 hours
   - `/api/jobs/availability-expiry` daily
   Include `Authorization: Bearer <CRON_SECRET>`.

## Instagram (Meta)
1. Configure Meta app, permissions, OAuth redirect.
2. Set Meta env vars.
3. Connect account from dashboard.

## Post-Deploy Checklist
- Auth signup/login/reset works.
- RLS prevents cross-user access.
- Property create/status change works.
- Public search hides unavailable listings.
- Cron endpoints reject missing secret.
- Storage uploads succeed with auth.

## Rollback
- Revert to previous Vercel deployment.
- Migrations should be forward-only; for rollback use compensating SQL migrations.
