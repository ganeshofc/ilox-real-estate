# TESTING GUIDE

## Automated Tests
- Unit tests (Vitest): `npm run test`
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Production build: `npm run build`

## What to Test
### Unit
- RBAC permission checks
- Zod validators (auth/property/lead/status)
- Availability visibility rules
- Slug/price/phone normalization helpers

### Integration
- Server action authorization (owner cannot edit others' property)
- Status change writes history
- Public search excludes sold/rented/leased/expired/unpublished

### E2E (Playwright)
Implemented smoke suite (`npm run test:e2e`; run `npm run build` first and `npx playwright install chromium` if the browser is missing):
- Health endpoint reports live flags as disabled
- Public home and search pages render
- Signup form does not expose privileged role selection

Still pending (requires live Supabase/auth fixture):
- Register/login
- Create property
- Publish property
- Public search sees available property
- Owner marks rented
- Public search no longer shows rented property
- Lead submission

## SQL/RLS Verification
Use Supabase SQL editor with `supabase/tests/*.sql` scripts after migrations.

- `rls_real_estate.sql` — manual RLS/tenant-isolation checklist.
- `authorization_escalation_security.sql` — rollback-only regression suite proving a normal user cannot change/insert a privileged profile role, cannot become owner of another user's organization, cannot transfer `organizations.owner_profile_id` or grant the owner role to another user, that legitimate owner membership/org field updates/profile field edits still work. Each escalation is checked against grants/RLS and independently against the DB trigger. Expect PASS notices; no FAIL/UNEXPECTED errors.
- `storage_property_media_policies.sql` — private `property-media` bucket policy template (review before applying).

These scripts are not run by Vitest and have not been executed against the live Supabase project.

## Manual Smoke Checklist
- Mobile nav/layout
- Property form validation
- Status toggle updates badges immediately after refresh
- Image upload limits enforced
- Instagram connect shows pending/configured state correctly
- Admin pages blocked for non-admin
