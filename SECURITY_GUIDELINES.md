# SECURITY GUIDELINES

## Core Rules
- Never expose service role key to browser.
- Never trust client-sent owner/organization IDs without server-side authorization.
- RLS is mandatory on all sensitive tables.
- Validate all inputs with Zod on server.
- Use official Meta Instagram APIs only.

## Auth & Sessions
- Supabase Auth for production.
- Middleware refreshes sessions.
- Local dev in-memory auth is non-production only and disabled in production runtime.
- Password reset via Supabase email flow.

## Authorization
- Profile role: `customer|owner|broker|agency_admin|agency_staff|super_admin`.
- Org role: `owner|admin|manager|agent`.
- Server guards (`requireUser`, `requireRole`, `requireOrgRole`) used in actions/routes.
- DB RLS mirrors access rules.

## Data Protection
- Instagram tokens stored encrypted server-side (`access_token_encrypted`).
- Sensitive tables: `social_accounts`, `leads`, `audit_logs`, `subscriptions`, `notifications`.
- Public property queries return only safe fields.

## Storage
- Buckets: `property-media`, `avatars`, `documents` (private by default).
- Validate file type/size server-side.
- Use signed URLs for private access where needed.
- Store owner-scoped object paths (`{owner_id}/{uuid}.{ext}`).

## API / Abuse Protection
- Rate limit lead submissions and auth-sensitive endpoints (middleware/route-level).
- Honeypot + basic throttling for enquiry forms.
- Cron endpoints require `CRON_SECRET`.
- OAuth callback validates `state`.

## Audit Logging
- Log status changes, role changes, verification actions, admin actions, integration connect/disconnect.

## Secrets
- `.env.local` only locally; never commit.
- Rotate leaked keys.
- Use Vercel/Supabase secret managers in production.

## Known Security TODOs (post-foundation)
- Add CAPTCHA/Turnstile for public lead form.
- Add formal rate-limit store (Upstash/Redis) for multi-instance deployment.
- Add malware scanning for uploads (if required).
- Complete token encryption key management (KMS/managed secret).
