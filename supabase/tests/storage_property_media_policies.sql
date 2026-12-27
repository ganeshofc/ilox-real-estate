-- supabase/tests/storage_property_media_policies.sql
-- MANUAL / REVIEW BEFORE APPLYING. Do NOT run automatically.
-- Purpose: private `property-media` bucket policies.
-- Assumes bucket name: property-media (private).
-- Path convention used by app: {auth.uid()}/{property_id}/{filename}

-- 1) Create bucket manually in Supabase Dashboard: Storage > New bucket
--    Name: property-media
--    Public: OFF (private)

-- 2) Policies on storage.objects (adjust to your project conventions)

-- Allow authenticated users to upload only into their own folder
-- create policy "property_media_insert_own_folder"
-- on storage.objects for insert to authenticated
-- with check (
--   bucket_id = 'property-media'
--   and (storage.foldername(name))[1] = auth.uid()::text
-- );

-- Allow authenticated users to read their own objects (and rely on app for signed URLs)
-- create policy "property_media_select_own_folder"
-- on storage.objects for select to authenticated
-- using (
--   bucket_id = 'property-media'
--   and (storage.foldername(name))[1] = auth.uid()::text
-- );

-- Allow authenticated users to delete their own objects
-- create policy "property_media_delete_own_folder"
-- on storage.objects for delete to authenticated
-- using (
--   bucket_id = 'property-media'
--   and (storage.foldername(name))[1] = auth.uid()::text
-- );

-- OPTIONAL stronger check (requires join to public.properties): ensure folder 2 is a property managed by auth.uid().
-- Use only after verifying performance/RLS behavior.

-- 3) Do NOT grant anon/public select on this private bucket.
-- 4) App generates short-lived signed URLs on read via the service-role client.
--    Configure lifetime with REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS (default 3600s).
