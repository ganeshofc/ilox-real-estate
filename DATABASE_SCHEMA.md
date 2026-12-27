# DATABASE SCHEMA

## Conventions
- UUID primary keys (`gen_random_uuid()`).
- `created_at`/`updated_at` timestamptz on mutable entities.
- Foreign keys with explicit delete rules.
- RLS enabled on sensitive tables.
- Enums for constrained status/type values.

## Tables

### profiles
- `id uuid pk` (references `auth.users.id`)
- `full_name text`, `email text`, `phone text`, `avatar_url text`
- `role user_role` (`customer|owner|broker|agency_admin|agency_staff|super_admin`)
- `city text`, `state text`, `is_verified boolean`, `terms_accepted_at timestamptz`
- timestamps

### organizations
- agency/builder/developer entity
- `owner_profile_id` FK profiles
- verification/status fields

### organization_members
- `organization_id` FK organizations
- `profile_id` FK profiles
- `role org_role` (`owner|admin|manager|agent`)
- `status` (`invited|active|suspended|removed`)
- unique `(organization_id, profile_id)`

### social_accounts
- connected Instagram account metadata
- `owner_profile_id`, optional `organization_id`
- encrypted token, expiry, scopes, sync status/errors

### social_media
- imported Instagram media metadata (no unauthorized file downloads)
- `external_media_id`, permalink, caption, thumbnail/media URL (if permitted), posted_at
- unique `(platform, external_media_id)`

### properties
Core listing table. Key fields:
- ownership: `owner_profile_id`, `organization_id`
- content: `title`, `slug`, `description`
- classification: `property_type`, `listing_type`, `status`
- pricing: `price`, `price_period`, `currency`
- specs: beds/baths/balconies/furnishing/areas/parking/facing/age/floors
- location: address/locality/city/district/state/pincode/lat/lng
- publication: `is_published`, `is_verified`, `published_at`, `last_confirmed_at`, `expires_at`
- contact: `contact_name`, `contact_phone`, `contact_whatsapp`

### property_media
- media attached to property (uploaded image/video or embed)
- `media_kind`, `storage_path`, `embed_url`, `thumbnail_url`, `sort_order`, `is_primary`

### property_social_media
- many-to-many junction: property <-> social_media

### property_status_history
- immutable history of status changes (`old_status`, `new_status`, `changed_by`, `change_source`, `note`)

### availability_checks
- reminder/confirmation/expiry records

### leads
- property enquiry records
- customer contact + message + status + assignment

### saved_properties
- customer favorites (profile_id + property_id unique)

### subscription_plans / subscriptions
- plan limits and subscription state (Razorpay-ready)

### reports
- listing/user reports for moderation

### audit_logs
- actor/action/entity/old/new JSON

### notifications
- in-app notifications

### sync_jobs
- Instagram sync job tracking

## Indexes
- properties public search: `(is_published,status,city,district,property_type,listing_type,price)`
- properties owner/org/updated/confirmed
- social_media owner/account/external id unique
- leads owner/property/org
- status history/checks by property+created_at

## RLS Summary
- Profiles: self read/update; super admin full.
- Organizations/members: member read; owner/admin manage.
- Social accounts/media: owner/org manager access; no public token access.
- Properties: public can read published rows; owners/org members manage own; super admin moderate.
- Property media/junction/history/checks: follow property access.
- Leads: owner/org members read/manage; public insert via controlled API; customer can read own submitted where linked.
- Reports: public insert; admin read/update.
- Audit logs/notifications/sync jobs: restricted.

See migrations `0004`-`0006` for exact SQL.
