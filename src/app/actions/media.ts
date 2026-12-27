/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { revalidatePath } from "next/cache";
import { getAppSession } from "@/lib/auth/session";
import { liveIntegrationsStatus, env } from "@/lib/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDevStore } from "@/lib/auth/dev-session";
import { hasPermission } from "@/lib/rbac/permissions";
import { validateMediaFile } from "@/lib/domain/media";

export type MediaActionState = { error?: string; success?: string } | null;
function rid(prefix: string) { return `${prefix}-${Math.random().toString(36).slice(2, 10)}`; }

export async function addPropertyMediaUrlAction(_: MediaActionState, formData: FormData): Promise<MediaActionState> {
  const session = await getAppSession();
  if (!session) return { error: "Please sign in." };
  if (!hasPermission(session.user.role, "property.edit")) return { error: "Permission denied." };
  const propertyId = String(formData.get("propertyId") || "");
  const url = String(formData.get("url") || "").trim();
  const kindRaw = String(formData.get("kind") || "image");
  if (kindRaw !== "image" && kindRaw !== "video") return { error: "Media kind must be image or video." };
  const kind = kindRaw as "image" | "video";
  const title = String(formData.get("title") || "").trim();
  if (!propertyId || !url) return { error: "Property and URL are required." };
  if (!/^https?:\/\//i.test(url)) return { error: "URL must start with http(s)://" };

  const status = liveIntegrationsStatus();
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: "Supabase unavailable." };
    // RLS enforces ownership
    const { data: existing } = await supabase.from("property_media").select("id").eq("property_id", propertyId);
    const sortOrder = (existing?.length || 0) + 1;
    // Derive owner_profile_id from property so org managers can upload for properties they manage.
    const { data: prop } = await supabase.from("properties").select("id,owner_profile_id").eq("id", propertyId).maybeSingle();
    if (!prop) return { error: "Property not found or access denied." };
    const { error } = await supabase.from("property_media").insert({
      property_id: propertyId,
      owner_profile_id: prop.owner_profile_id,
      media_kind: kind,
      url,
      title: title || null,
      sort_order: sortOrder,
      is_primary: (existing?.length || 0) === 0,
    });
    if (error) return { error: error.message };
    revalidatePath(`/dashboard/properties/${propertyId}`);
    return { success: "Media link added." };
  }

  const store = getDevStore();
  const p = store.properties.find((x) => x.id === propertyId);
  if (!p) return { error: "Property not found." };
  const can = p.ownerId === session.user.id || session.user.role === "super_admin" || (p.organizationId && p.organizationId === session.activeOrganizationId);
  if (!can) return { error: "Permission denied." };
  p.media.push({ id: rid("media"), kind, url, thumbnailUrl: kind === "image" ? url : undefined, title } as any);
  revalidatePath(`/dashboard/properties/${propertyId}`);
  return { success: "Media link added (local mode)." };
}

export async function deletePropertyMediaAction(propertyId: string, mediaId: string): Promise<MediaActionState> {
  const session = await getAppSession();
  if (!session) return { error: "Please sign in." };
  if (!hasPermission(session.user.role, "property.edit")) return { error: "Permission denied." };
  const status = liveIntegrationsStatus();
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: "Supabase unavailable." };
    // fetch for storage cleanup best-effort
    const { data: media } = await supabase.from("property_media").select("id,storage_path").eq("id", mediaId).eq("property_id", propertyId).maybeSingle();
    const { error } = await supabase.from("property_media").delete().eq("id", mediaId).eq("property_id", propertyId);
    if (error) return { error: error.message };
    if (media?.storage_path) {
      await supabase.storage.from(env.storageBucketPropertyMedia).remove([media.storage_path]).catch(() => null);
    }
    revalidatePath(`/dashboard/properties/${propertyId}`);
    return { success: "Media removed." };
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.id === propertyId);
  if (!p) return { error: "Property not found." };
  const can = p.ownerId === session.user.id || session.user.role === "super_admin" || (p.organizationId && p.organizationId === session.activeOrganizationId);
  if (!can) return { error: "Permission denied." };
  p.media = p.media.filter((m) => m.id !== mediaId) as any;
  revalidatePath(`/dashboard/properties/${propertyId}`);
  return { success: "Media removed (local mode)." };
}

export async function uploadPropertyMediaAction(_: MediaActionState, formData: FormData): Promise<MediaActionState> {
  const session = await getAppSession();
  if (!session) return { error: "Please sign in." };
  if (!hasPermission(session.user.role, "property.edit")) return { error: "Permission denied." };
  const propertyId = String(formData.get("propertyId") || "");
  const file = formData.get("file");
  if (!propertyId || !(file instanceof File) || !file.size) return { error: "Select a file to upload." };
  const kind = file.type.startsWith("video/") ? "video" : "image";
  const validation = validateMediaFile({ size: file.size, type: file.type, name: file.name }, kind);
  if (!validation.ok) return { error: validation.error };

  const status = liveIntegrationsStatus();
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: "Supabase unavailable." };
    // Verify the property is visible/accessible (RLS) before writing to
    // storage, so unauthorized uploads cannot create orphan objects.
    const { data: prop } = await supabase.from("properties").select("id,owner_profile_id").eq("id", propertyId).maybeSingle();
    if (!prop) return { error: "Property not found or access denied." };
    const ext = (file.name.split(".").pop() || (kind === "image" ? "jpg" : "mp4")).toLowerCase();
    const path = `${session.user.id}/${propertyId}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error: upErr } = await supabase.storage.from(env.storageBucketPropertyMedia).upload(path, bytes, { contentType: file.type, upsert: false });
    if (upErr) return { error: `Upload failed: ${upErr.message}. Ensure storage bucket "${env.storageBucketPropertyMedia}" exists and policies allow owner uploads.` };
    // Keep the private storage path only. Short-lived signed URLs are generated on read by the data layer.
    const url = "";
    const { data: existing } = await supabase.from("property_media").select("id").eq("property_id", propertyId);
    const { error } = await supabase.from("property_media").insert({
      property_id: propertyId,
      owner_profile_id: prop.owner_profile_id,
      media_kind: kind,
      storage_path: path,
      url,
      sort_order: (existing?.length || 0) + 1,
      is_primary: (existing?.length || 0) === 0,
    });
    if (error) {
      // Best-effort cleanup so a failed insert leaves no orphan object.
      await supabase.storage.from(env.storageBucketPropertyMedia).remove([path]).catch(() => null);
      return { error: error.message };
    }
    revalidatePath(`/dashboard/properties/${propertyId}`);
    return { success: "File uploaded." };
  }

  // Local mode: no real storage. Store a placeholder note.
  return { error: "File upload to Supabase Storage requires live Supabase configuration (storage bucket + policies). In local mode, use 'Add media by URL'." };
}
