/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppSession } from "@/lib/auth/session";
import { getDevStore } from "@/lib/auth/dev-session";
import { liveIntegrationsStatus, env } from "@/lib/config/env";
import type { PropertyInput } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import type { AvailabilityStatus } from "@/lib/domain/real-estate";

function rid(prefix: string) { return `${prefix}-${Math.random().toString(36).slice(2, 10)}`; }
function nowIso() { return new Date().toISOString(); }
function plusDays(days: number) { return new Date(Date.now() + days * 86400000).toISOString(); }

export type MutationResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function getAuthContext() {
  const status = liveIntegrationsStatus();
  const session = await getAppSession();
  if (!session) return { status, session: null } as const;
  return { status, session } as const;
}

export async function createProperty(input: PropertyInput): Promise<MutationResult<{ id: string; slug: string }>> {
  const { status, session } = await getAuthContext();
  if (!session) return { ok: false, error: "Please sign in." };
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { ok: false, error: "Supabase client unavailable." };
    const slug = `${slugify(input.title)}-${Math.random().toString(36).slice(2, 7)}`;
    const payload: any = {
      owner_profile_id: session.user.id,
      organization_id: session.activeOrganizationId ?? null,
      title: input.title,
      slug,
      description: input.description,
      property_type: input.propertyType,
      listing_type: input.listingType,
      status: input.status,
      price: input.price,
      price_period: input.pricePeriod || null,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      area_value: input.areaValue ?? null,
      area_unit: input.areaUnit || "sqft",
      address: input.address,
      locality: input.locality,
      city: input.city,
      district: input.district,
      state: input.state,
      pincode: input.pincode || undefined,
      latitude: input.latitude ?? undefined,
      longitude: input.longitude ?? undefined,
      is_published: !!input.isPublished,
      contact_name: input.contactName || session.user.fullName || undefined,
      contact_phone: input.contactPhone || session.user.phone || undefined,
      contact_whatsapp: input.contactWhatsapp || input.contactPhone || session.user.phone || undefined,
      source: "manual",
      last_confirmed_at: input.status === "available" ? nowIso() : null,
      next_confirmation_due_at: input.status === "available" ? plusDays(env.availabilityConfirmDays) : null,
      expires_at: input.status === "available" ? plusDays(env.availabilityExpireDays) : null,
    };
    const { data, error } = await supabase.from("properties").insert(payload as any).select("id,slug").single();
    if (error || !data) return { ok: false, error: error?.message || "Could not create property." };
    // status history is also handled by DB trigger on status change, but insert doesn't fire status transition trigger; record initial
    await supabase.from("property_status_history").insert({ property_id: data.id, old_status: null as any, new_status: input.status, changed_by: session.user.id, note: "Listing created" });
    return { ok: true, data: { id: data.id, slug: data.slug } };
  }
  // local
  const store = getDevStore();
  const id = rid("prop");
  const slug = `${slugify(input.title)}-${id.slice(-4)}`;
  const now = nowIso();
  const p: any = { id, ownerId: session.user.id, organizationId: session.activeOrganizationId, title: input.title, slug, description: input.description, propertyType: input.propertyType, listingType: input.listingType, status: input.status, price: input.price, pricePeriod: input.pricePeriod || undefined, bedrooms: input.bedrooms, bathrooms: input.bathrooms, areaValue: input.areaValue, areaUnit: input.areaUnit || "sqft", locality: input.locality, city: input.city, district: input.district, state: input.state, address: input.address, isPublished: !!input.isPublished, isVerified: false, lastConfirmedAt: input.status === "available" ? now : undefined, expiresAt: input.status === "available" ? plusDays(env.availabilityExpireDays) : undefined, contactName: input.contactName || session.user.fullName || "", contactPhone: input.contactPhone || session.user.phone || "", contactWhatsapp: input.contactWhatsapp || input.contactPhone || session.user.phone || "", media: [], createdAt: now, updatedAt: now };
  store.properties.unshift(p);
  store.statusHistory.push({ id: rid("hist"), propertyId: id, oldStatus: undefined, newStatus: input.status, changedBy: session.user.id, note: "Listing created", createdAt: now });
  return { ok: true, data: { id, slug } };
}

export async function updateProperty(id: string, input: PropertyInput): Promise<MutationResult> {
  const { status, session } = await getAuthContext();
  if (!session) return { ok: false, error: "Please sign in." };
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { ok: false, error: "Supabase client unavailable." };
    // Ownership is enforced by RLS; also fetch current for status transition handling.
    const { data: existing, error: exErr } = await supabase.from("properties").select("id,owner_profile_id,organization_id,status").eq("id", id).maybeSingle();
    if (exErr || !existing) return { ok: false, error: "Property not found or access denied." };
    if (existing.owner_profile_id !== session.user.id && session.user.role !== "super_admin") {
      // org manager/agent may be allowed by RLS; let RLS decide on update, but avoid leaking.
    }
    const payload: any = {
      title: input.title, description: input.description, property_type: input.propertyType, listing_type: input.listingType,
      status: input.status, price: input.price, price_period: input.pricePeriod || null, bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null, area_value: input.areaValue ?? null, area_unit: input.areaUnit || "sqft",
      address: input.address, locality: input.locality, city: input.city, district: input.district, state: input.state,
      pincode: input.pincode || undefined, latitude: input.latitude ?? undefined, longitude: input.longitude ?? undefined,
      is_published: !!input.isPublished, contact_name: input.contactName || null, contact_phone: input.contactPhone || null, contact_whatsapp: input.contactWhatsapp || null,
    };
    if (input.status === "available") { payload.last_confirmed_at = nowIso(); payload.expires_at = plusDays(env.availabilityExpireDays); payload.next_confirmation_due_at = plusDays(env.availabilityConfirmDays); }
    else { payload.expires_at = null; payload.next_confirmation_due_at = null; }
    const { error } = await supabase.from("properties").update(payload).eq("id", id);
    if (error) return { ok: false, error: error.message };
    // status history is recorded by DB trigger on status change
    return { ok: true, data: undefined };
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Property not found." };
  const can = p.ownerId === session.user.id || session.user.role === "super_admin" || (p.organizationId && p.organizationId === session.activeOrganizationId);
  if (!can) return { ok: false, error: "You do not have permission to edit this property." };
  const oldStatus = p.status;
  Object.assign(p, { title: input.title, description: input.description, propertyType: input.propertyType, listingType: input.listingType, status: input.status, price: input.price, pricePeriod: input.pricePeriod || undefined, bedrooms: input.bedrooms, bathrooms: input.bathrooms, areaValue: input.areaValue, areaUnit: input.areaUnit || "sqft", locality: input.locality, city: input.city, district: input.district, state: input.state, address: input.address, isPublished: !!input.isPublished, contactName: input.contactName || p.contactName, contactPhone: input.contactPhone || p.contactPhone, contactWhatsapp: input.contactWhatsapp || p.contactWhatsapp, updatedAt: nowIso(), lastConfirmedAt: input.status === "available" ? nowIso() : p.lastConfirmedAt, expiresAt: input.status === "available" ? plusDays(env.availabilityExpireDays) : undefined });
  if (oldStatus !== input.status) store.statusHistory.push({ id: rid("hist"), propertyId: id, oldStatus, newStatus: input.status, changedBy: session.user.id, note: "Property updated", createdAt: nowIso() });
  return { ok: true, data: undefined };
}

export async function updatePropertyStatus(id: string, newStatus: AvailabilityStatus, note?: string): Promise<MutationResult> {
  const { status, session } = await getAuthContext();
  if (!session) return { ok: false, error: "Please sign in." };
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { ok: false, error: "Supabase client unavailable." };
    const { data: existing } = await supabase.from("properties").select("id,status,owner_profile_id").eq("id", id).maybeSingle();
    if (!existing) return { ok: false, error: "Property not found or access denied." };
    const payload: any = { status: newStatus };
    if (newStatus === "available") { payload.last_confirmed_at = nowIso(); payload.expires_at = plusDays(env.availabilityExpireDays); payload.next_confirmation_due_at = plusDays(env.availabilityConfirmDays); }
    else { payload.expires_at = null; payload.next_confirmation_due_at = null; }
    const { error } = await supabase.from("properties").update(payload).eq("id", id);
    if (error) return { ok: false, error: error.message };
    // status history recorded by DB trigger on status change
    // Audit logging for normal user actions should be handled by trusted server-side jobs only.
    return { ok: true, data: undefined };
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Property not found." };
  const can = p.ownerId === session.user.id || session.user.role === "super_admin" || (p.organizationId && p.organizationId === session.activeOrganizationId);
  if (!can) return { ok: false, error: "You do not have permission to update this property." };
  const old = p.status;
  p.status = newStatus as any;
  p.updatedAt = nowIso();
  if (newStatus === "available") { p.lastConfirmedAt = nowIso(); p.expiresAt = plusDays(env.availabilityExpireDays); } else { p.expiresAt = undefined; }
  store.statusHistory.push({ id: rid("hist"), propertyId: id, oldStatus: old, newStatus, changedBy: session.user.id, note: note || `Status changed to ${newStatus}`, createdAt: nowIso() });
  return { ok: true, data: undefined };
}

export async function confirmPropertyAvailability(id: string): Promise<MutationResult> {
  const { status, session } = await getAuthContext();
  if (!session) return { ok: false, error: "Please sign in." };
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { ok: false, error: "Supabase client unavailable." };
    const { data: existing } = await supabase.from("properties").select("id,status").eq("id", id).maybeSingle();
    if (!existing) return { ok: false, error: "Property not found or access denied." };
    const payload: any = { status: "available", last_confirmed_at: nowIso(), expires_at: plusDays(env.availabilityExpireDays), next_confirmation_due_at: plusDays(env.availabilityConfirmDays) };
    const { error } = await supabase.from("properties").update(payload).eq("id", id);
    if (error) return { ok: false, error: error.message };
    await supabase.from("availability_checks").insert({ property_id: id, owner_profile_id: session.user.id, check_type: "confirmed", channel: "in_app", status: "completed", note: "Owner confirmed availability" });
    // status history recorded by DB trigger on status change
    return { ok: true, data: undefined };
  }
  const store = getDevStore();
  const p = store.properties.find((x) => x.id === id);
  if (!p) return { ok: false, error: "Property not found." };
  const can = p.ownerId === session.user.id || session.user.role === "super_admin" || (p.organizationId && p.organizationId === session.activeOrganizationId);
  if (!can) return { ok: false, error: "You do not have permission." };
  const old = p.status;
  p.status = "available";
  p.lastConfirmedAt = nowIso();
  p.expiresAt = plusDays(env.availabilityExpireDays);
  p.updatedAt = nowIso();
  store.statusHistory.push({ id: rid("hist"), propertyId: id, oldStatus: old, newStatus: "available", changedBy: session.user.id, note: "Availability confirmed by owner", createdAt: nowIso() });
  return { ok: true, data: undefined };
}

export async function withdrawProperty(id: string): Promise<MutationResult> {
  return updatePropertyStatus(id, "withdrawn", "Property withdrawn by owner");
}

