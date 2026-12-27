/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppSession } from "@/lib/auth/session";
import { getDevStore } from "@/lib/auth/dev-session";
import { liveIntegrationsStatus, env } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { canStatusBePubliclyAvailable, type AvailabilityStatus } from "@/lib/domain/real-estate";
import { sanitizeSearchTerm } from "@/lib/utils";
import type { PaginatedResult, PropertyRecord, PropertySearchFilters, PropertyMediaRecord } from "@/lib/domain/property-types";

function nowIso() { return new Date().toISOString(); }

function normalizeMedia(row: Record<string, unknown>): PropertyMediaRecord {
  const r = row as any;
  return {
    id: String(r.id),
    propertyId: String(r.property_id),
    kind: (r.media_kind ?? r.kind) as any,
    storagePath: r.storage_path ?? null,
    url: String(r.url ?? r.public_url ?? r.embed_url ?? ""),
    thumbnailUrl: r.thumbnail_url ?? null,
    title: r.title ?? null,
    sortOrder: Number(r.sort_order ?? 0),
    isPrimary: !!r.is_primary,
  };
}

async function withFreshMediaUrls(rows: PropertyRecord[]): Promise<PropertyRecord[]> {
  const needsSigned = rows.some((p) => p.media.some((m) => m.storagePath));
  if (!needsSigned) return rows;
  const admin = createSupabaseAdminClient();
  if (!admin) return rows.map((p) => ({ ...p, media: p.media.filter((m) => !m.storagePath) }));
  const cache = new Map<string, string>();
  const signedMedia = async (m: PropertyMediaRecord): Promise<PropertyMediaRecord> => {
    if (!m.storagePath) return m;
    let url = cache.get(m.storagePath);
    if (!url) {
      const { data } = await admin.storage
        .from(env.storageBucketPropertyMedia)
        .createSignedUrl(m.storagePath, env.mediaSignedUrlTtlSeconds);
      url = data?.signedUrl || "";
      if (url) cache.set(m.storagePath, url);
    }
    return { ...m, url: url || "", thumbnailUrl: url || m.thumbnailUrl };
  };
  return Promise.all(rows.map(async (p) => ({ ...p, media: await Promise.all(p.media.map(signedMedia)) })));
}

function normalizeProperty(row: any, media: any[] = []): PropertyRecord {
  return {
    id: row.id,
    ownerId: row.owner_profile_id,
    organizationId: row.organization_id,
    title: row.title,
    slug: row.slug,
    description: row.description ?? "",
    propertyType: row.property_type,
    listingType: row.listing_type,
    status: row.status,
    price: Number(row.price),
    pricePeriod: row.price_period,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    balconies: row.balconies,
    furnishingStatus: row.furnishing_status,
    areaValue: row.area_value ? Number(row.area_value) : null,
    areaUnit: row.area_unit,
    plotArea: row.plot_area ? Number(row.plot_area) : null,
    builtUpArea: row.built_up_area ? Number(row.built_up_area) : null,
    address: row.address,
    locality: row.locality,
    city: row.city,
    district: row.district,
    state: row.state,
    pincode: row.pincode,
    latitude: row.latitude ? Number(row.latitude) : null,
    longitude: row.longitude ? Number(row.longitude) : null,
    isPublished: !!row.is_published,
    isVerified: !!row.is_verified,
    lastConfirmedAt: row.last_confirmed_at,
    expiresAt: row.expires_at,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactWhatsapp: row.contact_whatsapp,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    media: media.filter((m) => m.property_id === row.id).map(normalizeMedia).sort((a,b)=>a.sortOrder-b.sortOrder),
  };
}

async function getContext() {
  const status = liveIntegrationsStatus();
  const session = await getAppSession();
  return { status, session };
}

export async function listMyProperties(): Promise<PropertyRecord[]> {
  const { status, session } = await getContext();
  if (!session) return [];
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let query = supabase.from("properties").select("*, property_media(*)").order("updated_at", { ascending: false });
    if (session.activeOrganizationId) query = query.or(`owner_profile_id.eq.${session.user.id},organization_id.eq.${session.activeOrganizationId}`);
    else query = query.eq("owner_profile_id", session.user.id);
    const { data, error } = await query;
    if (error || !data) return [];
    return withFreshMediaUrls(data.map((row: any) => normalizeProperty(row, row.property_media || [])));
  }
  const store = getDevStore();
  return store.properties
    .filter((p) => p.ownerId === session.user.id || (p.organizationId && p.organizationId === session.activeOrganizationId))
    .sort((a,b)=> +new Date(b.updatedAt)-+new Date(a.updatedAt))
    .map((p) => ({ ...(p as any), ownerId: p.ownerId, media: [...p.media] })) as unknown as PropertyRecord[];
}

export async function getPropertyById(id: string): Promise<PropertyRecord | null> {
  const { status } = await getContext();
  if (status.liveDatabase) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase.from("properties").select("*, property_media(*)").eq("id", id).maybeSingle();
    if (error || !data) return null;
    return (await withFreshMediaUrls([normalizeProperty(data, data.property_media || [])]))[0] ?? null;
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.id === id);
  return (p as unknown as PropertyRecord) ?? null;
}

export async function getPropertyBySlug(slug: string): Promise<PropertyRecord | null> {
  const { status } = await getContext();
  if (status.liveDatabase) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("properties")
      .select("*, property_media(*)")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("status", "available")
      .or(`expires_at.is.null,expires_at.gt.${nowIso()}`)
      .maybeSingle();
    if (error || !data) return null;
    return (await withFreshMediaUrls([normalizeProperty(data, data.property_media || [])]))[0] ?? null;
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.slug === slug && canStatusBePubliclyAvailable({ status: x.status as AvailabilityStatus, isPublished: x.isPublished, expiresAt: x.expiresAt }));
  return (p as unknown as PropertyRecord) ?? null;
}

export async function getPublicAvailableProperties(limit = 6): Promise<PropertyRecord[]> {
  const result = await searchProperties({ page: 1, pageSize: limit, sort: "recent" });
  return result.items;
}

export async function searchProperties(filters: PropertySearchFilters): Promise<PaginatedResult<PropertyRecord>> {
  const { status } = await getContext();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 12, 1), 50);
  const page = Math.max(filters.page ?? 1, 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (status.liveDatabase) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { items: [], total: 0, page, pageSize, hasMore: false };
    let query = supabase.from("properties").select("*, property_media(*)", { count: "exact" })
      .eq("is_published", true)
      .eq("status", "available")
      .or(`expires_at.is.null,expires_at.gt.${nowIso()}`);
    if (filters.q) { const term = sanitizeSearchTerm(filters.q); if (term) { const q = `%${term}%`; query = query.or(`title.ilike.${q},locality.ilike.${q},city.ilike.${q},district.ilike.${q},address.ilike.${q}`); } }
    if (filters.city) query = query.ilike("city", `%${sanitizeSearchTerm(filters.city)}%`);
    if (filters.district) query = query.ilike("district", `%${sanitizeSearchTerm(filters.district)}%`);
    if (filters.locality) query = query.ilike("locality", `%${sanitizeSearchTerm(filters.locality)}%`);
    if (filters.propertyType) query = query.eq("property_type", filters.propertyType);
    if (filters.listingType) query = query.eq("listing_type", filters.listingType);
    if (filters.minPrice !== undefined) query = query.gte("price", filters.minPrice);
    if (filters.maxPrice !== undefined) query = query.lte("price", filters.maxPrice);
    if (filters.bedrooms !== undefined) query = query.gte("bedrooms", filters.bedrooms);
    if (filters.bathrooms !== undefined) query = query.gte("bathrooms", filters.bathrooms);
    if (filters.minArea !== undefined) query = query.gte("area_value", filters.minArea);
    if (filters.maxArea !== undefined) query = query.lte("area_value", filters.maxArea);
    if (filters.verifiedOnly) query = query.eq("is_verified", true);
    if (filters.sort === "price_asc") query = query.order("price", { ascending: true });
    else if (filters.sort === "price_desc") query = query.order("price", { ascending: false });
    else if (filters.sort === "confirmed") query = query.order("last_confirmed_at", { ascending: false });
    else query = query.order("updated_at", { ascending: false });
    query = query.range(from, to);
    const { data, error, count } = await query;
    if (error || !data) return { items: [], total: 0, page, pageSize, hasMore: false };
    const total = count ?? 0;
    return { items: await withFreshMediaUrls(data.map((row: any) => normalizeProperty(row, row.property_media || []))), total, page, pageSize, hasMore: from + data.length < total };
  }

  const store = getDevStore();
  let results = store.properties.filter((p) => canStatusBePubliclyAvailable({ status: p.status as AvailabilityStatus, isPublished: p.isPublished, expiresAt: p.expiresAt }));
  const q = filters.q?.toLowerCase();
  if (q) results = results.filter((p) => `${p.title} ${p.locality} ${p.city} ${p.district} ${p.address} ${p.propertyType}`.toLowerCase().includes(q));
  if (filters.city) results = results.filter((p) => p.city.toLowerCase().includes(filters.city!.toLowerCase()));
  if (filters.district) results = results.filter((p) => p.district.toLowerCase().includes(filters.district!.toLowerCase()));
  if (filters.locality) results = results.filter((p) => p.locality.toLowerCase().includes(filters.locality!.toLowerCase()));
  if (filters.propertyType) results = results.filter((p) => p.propertyType === filters.propertyType);
  if (filters.listingType) results = results.filter((p) => p.listingType === filters.listingType);
  if (filters.minPrice !== undefined) results = results.filter((p) => p.price >= filters.minPrice!);
  if (filters.maxPrice !== undefined) results = results.filter((p) => p.price <= filters.maxPrice!);
  if (filters.bedrooms !== undefined) results = results.filter((p) => (p.bedrooms || 0) >= filters.bedrooms!);
  if (filters.bathrooms !== undefined) results = results.filter((p) => (p.bathrooms || 0) >= filters.bathrooms!);
  if (filters.minArea !== undefined) results = results.filter((p) => (p.areaValue || 0) >= filters.minArea!);
  if (filters.maxArea !== undefined) results = results.filter((p) => (p.areaValue || 0) <= filters.maxArea!);
  if (filters.verifiedOnly) results = results.filter((p) => p.isVerified);
  results = results.sort((a,b) => {
    if (filters.sort === "price_asc") return a.price - b.price;
    if (filters.sort === "price_desc") return b.price - a.price;
    if (filters.sort === "confirmed") return +new Date(b.lastConfirmedAt || 0) - +new Date(a.lastConfirmedAt || 0);
    return +new Date(b.updatedAt) - +new Date(a.updatedAt);
  });
  const total = results.length;
  const items = results.slice(from, from + pageSize) as unknown as PropertyRecord[];
  return { items, total, page, pageSize, hasMore: from + items.length < total };
}

