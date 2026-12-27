# ENVIRONMENT VARIABLES

Copy `.env.example` to `.env.local` for local development. Never commit real secrets.

## Public (safe for browser)
| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Base URL (http://localhost:3000 locally) |
| `NEXT_PUBLIC_APP_NAME` | Yes | Configurable product name |
| `NEXT_PUBLIC_BRAND_NAME` | Yes | Display brand name (configurable) |
| `NEXT_PUBLIC_DEFAULT_CITY` | No | Default city (Salem) |
| `NEXT_PUBLIC_DEFAULT_STATE` | No | Default state (Tamil Nadu) |
| `NEXT_PUBLIC_SUPABASE_URL` | For live mode | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For live mode | Supabase anon key |
| `NEXT_PUBLIC_MAPS_PROVIDER` | No | `google` or `mapbox` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | If Google Maps | Public maps key (restrict by domain) |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | If Mapbox | Public Mapbox token |

## Server-only (NEVER expose to browser)
| Variable | Required | Description |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | For server admin jobs | Service role key (bypasses RLS; server-only) |
| `DATABASE_URL` | Optional | Direct Postgres connection for tooling |
| `META_APP_ID` | For Instagram | Meta app id |
| `META_APP_SECRET` | For Instagram | Meta app secret |
| `META_WEBHOOK_VERIFY_TOKEN` | For Instagram webhooks | Webhook verify token |
| `INSTAGRAM_REDIRECT_URI` | For Instagram OAuth | OAuth callback URL |
| `INSTAGRAM_TOKEN_ENCRYPTION_KEY` | For Instagram | 32-byte base64/hex key for encrypting tokens at rest |
| `CRON_SECRET` | For scheduled jobs | Secret for Vercel cron/job endpoints |
| `RAZORPAY_KEY_ID` | Future billing | Razorpay key id |
| `RAZORPAY_KEY_SECRET` | Future billing | Razorpay secret |
| `RAZORPAY_WEBHOOK_SECRET` | Future billing | Razorpay webhook signature secret |

## Feature/Mode Flags
| Variable | Default | Description |
|---|---|---|
| `REALESTATE_LIVE_AUTH_ENABLED` | `false` | Enable Supabase Auth live mode |
| `REALESTATE_LIVE_DB_ENABLED` | `false` | Enable Supabase DB live mode |
| `REALESTATE_ALLOW_LOCAL_DEV_AUTH` | `false` | Explicitly allow local in-memory auth in non-production |
| `REALESTATE_INSTAGRAM_SYNC_INTERVAL_HOURS` | `6` | Background sync interval (default 6-12 acceptable) |
| `REALESTATE_AVAILABILITY_CONFIRM_DAYS` | `7` | Reminder after publish/confirm |
| `REALESTATE_AVAILABILITY_UNCONFIRMED_DAYS` | `10` | Mark unconfirmed |
| `REALESTATE_AVAILABILITY_EXPIRE_DAYS` | `14` | Hide from active available search |
| `SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA` | `property-media` | Private Storage bucket used for uploads/signed URLs |
| `REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS` | `3600` | Lifetime of on-demand signed media URLs |

## Notes
- Local dev mode works without Supabase/Meta/Razorpay credentials (limited functionality).
- Do not prefix secrets with `NEXT_PUBLIC_`.
- Rotate any secret accidentally exposed.
