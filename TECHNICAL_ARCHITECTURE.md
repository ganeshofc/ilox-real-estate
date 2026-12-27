# TECHNICAL ARCHITECTURE

## Overview
Next.js App Router monolith with Supabase backend. Server components/actions handle privileged operations; browser uses Supabase anon client only for session-aware public flows. Service role is server-only.

## Layers
- **UI (App Router)**: `src/app` routes for public site, auth, dashboard, admin.
- **Components**: `src/components/ui` primitives, `src/components/features` domain components.
- **Domain/Validation**: `src/lib/domain/*`, `src/lib/validators/*` (Zod).
- **Auth/RBAC**: `src/lib/auth/*`, `src/lib/rbac/*` server-side guards.
- **Data Access**: `src/lib/supabase/*` (server/browser/admin clients), domain query helpers.
- **Integrations**: `src/lib/integrations/instagram/*` (OAuth, sync, token handling) — official Meta APIs only.
- **Jobs/Availability**: API route handlers for cron/sync/expiry (`/api/jobs/*`) secured by `CRON_SECRET`.

## Runtime Modes
- **Local dev mode** (`REALESTATE_LIVE_*` false): Supabase not required; in-memory dev session/store for selected flows. Non-production only.
- **Live mode**: Supabase Auth + Postgres + Storage + RLS. Required for production.

## Key Domain Boundaries
- `profiles` = user identity/role.
- `organizations` + `organization_members` = agency/builder tenancy.
- `properties` = listing source of truth.
- `property_media` = uploaded images/videos/embeds.
- `social_accounts` / `social_media` = Instagram connection/imported media metadata.
- `property_social_media` = many-to-many link.
- `property_status_history` / `availability_checks` = availability intelligence.
- `leads` = enquiries.

## Availability Source of Truth
`properties.status` + `is_published` + `expires_at/last_confirmed_at` determine public visibility. Public queries MUST filter:
`is_published = true AND status = 'available' AND (expires_at IS NULL OR expires_at > now())`.

Status transitions are validated server-side, written to `properties`, logged to `property_status_history`, and audited.

## Instagram Integration (Official)
- OAuth via Meta/Facebook login for Instagram professional accounts.
- Tokens exchanged server-side; stored encrypted (`access_token_encrypted`).
- Sync pulls eligible media metadata/permalinks/thumbnails; stores in `social_media`.
- No scraping, no unofficial download endpoints.
- Embeds use official embed/permalink/oEmbed where applicable.
- Sync jobs are idempotent (unique platform+external_media_id).

## Security
- Supabase RLS on all sensitive tables.
- Server-side role/ownership checks in actions/routes.
- Zod validation on all mutations.
- Service role key never exposed to browser.
- Cron endpoints require secret.

## Scalability Notes
- Indexed search columns.
- Pagination/infinite query patterns.
- Separate media entities to avoid duplication.
- Background sync with retry/status logging.
- Configurable brand/location/availability windows.

## Future Extensions
- Tamil localization (`next-intl` or message dictionaries)
- PostGIS for geo search
- Razorpay subscriptions
- WhatsApp/SMS notifications
- Edge Functions for scheduled expiry/sync
