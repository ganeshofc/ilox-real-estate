# API DOCUMENTATION

## Auth
- Supabase Auth handles user creation/login/reset.
- `POST /auth/callback` (route handler) exchanges auth code for session (Supabase SSR).

## Server Actions (App Router)
### Auth
- `signInAction(formData)` - validates credentials; Supabase sign-in or local dev fallback.
- `signUpAction(formData)` - creates user with role/phone/city/terms metadata.
- `resetPasswordAction(formData)` - sends reset email when live.
- `signOutAction()` - clears session.

### Organization/Profile
- `createOrganizationAction` - creates org and owner membership.
- `updateProfileAction` - updates profile fields.
- `inviteOrgMemberAction` - creates invited membership record.

### Properties
- `createPropertyAction` - validates and inserts property.
- `updatePropertyAction` - owner/admin update.
- `updatePropertyStatusAction` - transactional status change + history + audit.
- `confirmAvailabilityAction` - sets `last_confirmed_at`, extends expiry window.
- `deleteOrWithdrawPropertyAction` - soft withdraw/delete.

### Leads
- `createLeadAction` - public enquiry submission (rate-limited).

### Instagram (Phase 5)
- `GET /api/integrations/instagram/connect` - starts OAuth.
- `GET /api/integrations/instagram/callback` - token exchange/store.
- `POST /api/integrations/instagram/sync` - manual sync (authorized owner).
- `POST /api/jobs/instagram-sync` - scheduled sync (CRON_SECRET).
- `POST /api/jobs/availability-expiry` - scheduled expiry/reminders (CRON_SECRET).

## Public Data Queries
- Property search uses server-side Supabase queries with filters/pagination.
- Only published+available+non-expired listings returned for active search.

## Response/Error Conventions
- Server actions return `{ error?: {field: string[]}, success?: string }`.
- Route handlers return JSON `{ ok, data|error }` with proper HTTP status.
- Validation errors: 400. Auth: 401. Permission: 403. Not found: 404.

## Security Notes
- All mutations validate with Zod server-side.
- Ownership/org membership checked before property/lead mutations.
- RLS enforces DB-level isolation.
- Cron endpoints require `Authorization: Bearer $CRON_SECRET`.
