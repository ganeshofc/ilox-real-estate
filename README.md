# Real Estate Availability Platform

Production-oriented Real Estate Availability Management Platform (Instagram-first) for Salem, Tamil Nadu, India. Built with Next.js App Router + Supabase.

## What this is
- Multi-role platform for owners, landlords, brokers, agencies, and property seekers.
- Property availability is the source of truth (Available/Sold/Rented/Leased/On Hold/Expired/Withdrawn).
- Instagram integration uses official Meta APIs / supported embeds (no scraping). Manual uploads and manual Reel URL embedding also supported.

## Tech Stack
- Next.js 15 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4, shadcn-style UI primitives, Lucide icons
- React Hook Form + Zod
- Supabase (Postgres, Auth, Storage, RLS, Edge Functions-ready)
- Vitest (unit/integration), Playwright (E2E scaffolding)

## Project Structure
- `src/app` - routes (public site, auth, dashboard, admin, API)
- `src/components` - UI and feature components
- `src/lib` - auth, supabase, RBAC, validators, domain services, integrations
- `supabase/migrations` - SQL migrations (schema + RLS)
- `supabase/tests` - SQL RLS verification scripts
- `tests` - Vitest/Playwright tests
- `docs/` / root docs - architecture, schema, security, deployment, testing

## Local Setup
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment**
   ```bash
   cp .env.example .env.local
   ```
   Fill Supabase values. Without Supabase config, the app runs in **local dev mode** (non-production only, in-memory session/data for selected flows) so UI/foundation can be developed.
3. **Run dev server**
   ```bash
   npm run dev
   ```
4. **Quality checks**
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```

## Supabase Setup
1. Create a Supabase project.
2. In Auth settings, enable Email auth (and configure email templates/SMTP as needed). Phone/OTP can be enabled later.
3. Copy project URL + anon key to `.env.local`. Keep service role key server-only.
4. Apply migrations in order from `supabase/migrations` using Supabase SQL editor or CLI.
5. Create Storage buckets:
   - `property-media` (private; served via signed URLs / controlled access)
   - `avatars` (private)
   - `documents` (private)
6. Review and apply storage policies (see `SECURITY_GUIDELINES.md` / migration notes).
7. Configure Auth redirect URLs:
   - `http://localhost:3000/auth/callback`
   - Production Vercel URL `/auth/callback`

## Meta / Instagram Setup (Official APIs only)
> Requires user-provided Meta app credentials. The code includes configuration/connection architecture; live sync will not work without valid credentials.

1. Create Meta app (Business type) in Meta Developer portal.
2. Add Instagram Graph API / Facebook Login for Business as required by your app flow.
3. Request/Configure permissions (subject to Meta approval): `instagram_basic`, `instagram_manage_insights` (if needed), pages permissions required for Instagram Business/Creator linkage.
4. Set OAuth redirect URI to: `https://YOUR_DOMAIN/api/integrations/instagram/callback` (and localhost for dev).
5. Add env vars: `META_APP_ID`, `META_APP_SECRET`, `META_APP_WEBHOOK_VERIFY_TOKEN`, `INSTAGRAM_REDIRECT_URI`.
6. Use the in-app "Connect Instagram" button (owner dashboard) to authorize.
7. Background sync runs via scheduled job endpoint/cron (configured in deployment). Manual sync button is also available.

## Environment Variables
See `.env.example` and `ENVIRONMENT_VARIABLES.md`.

## Database Migrations
SQL migrations are in `supabase/migrations`.
- `0001`-`0003`: legacy foundation/RLS hardening (from prior scaffold)
- `0004_real_estate_foundation.sql`: real-estate domain schema
- `0005_real_estate_rls.sql`: real-estate RLS policies
- `0006_real_estate_storage_and_functions.sql`: storage/helpers/triggers (where applicable)

> If starting fresh Supabase project for this product, you may apply only the real-estate migrations after reviewing dependencies. For existing local scaffold DB, apply in order.

## Key Product Rules (enforced)
- Public search shows only **published + Available + not expired/unconfirmed (per configured window)** properties.
- Sold/Rented/Leased/On Hold/Expired/Withdrawn are never shown as currently available.
- Status changes are authorization-checked, recorded in history, and audited.
- Instagram media and properties are separate entities (many-to-many).
- No scraping / unofficial Instagram download methods.

## Testing
See `TESTING_GUIDE.md`. Includes Vitest tests for validators/RBAC/availability rules and Playwright smoke scaffolding.

## Deployment
See `DEPLOYMENT_GUIDE.md`. Target: Vercel + Supabase.

## Known Limitations / External Dependencies
- Instagram live sync requires Meta app review/credentials and a connected professional account.
- Instagram media downloading is not assumed; supported embeds/metadata/permalinks used.
- Maps require Google Maps/Mapbox key.
- Razorpay payments are prepared but disabled without credentials.
- SMS/WhatsApp OTP and some notifications require provider configuration.
- Local dev mode is non-production convenience only.

## Documentation
- `DEVELOPMENT_STATUS.md`
- `TECHNICAL_ARCHITECTURE.md`
- `DATABASE_SCHEMA.md`
- `API_DOCUMENTATION.md`
- `SECURITY_GUIDELINES.md`
- `DEPLOYMENT_GUIDE.md`
- `TESTING_GUIDE.md`
- `ENVIRONMENT_VARIABLES.md`
