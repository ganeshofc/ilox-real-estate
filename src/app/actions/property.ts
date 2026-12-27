"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { propertySchema, propertyStatusSchema, leadSchema } from "@/lib/validators";
import { getDevStore } from "@/lib/auth/dev-session";
import { liveIntegrationsStatus } from "@/lib/config/env";
import { getAppSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { canStatusBePubliclyAvailable, type AvailabilityStatus } from "@/lib/domain/real-estate";
import { createProperty, updateProperty, updatePropertyStatus, confirmPropertyAvailability } from "@/lib/data/property-mutations";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ActionState = { error?: Record<string, string[]>; success?: string } | null;

function rid(prefix: string) { return `${prefix}-${Math.random().toString(36).slice(2, 10)}`; }

async function requireSession() {
  const session = await getAppSession();
  if (!session) return { ok: false as const, error: { _form: ["Please sign in to continue."] } };
  return { ok: true as const, session };
}

function parsePropertyForm(formData: FormData) {
  const raw = {
    title: String(formData.get("title") || ""),
    description: String(formData.get("description") || ""),
    propertyType: String(formData.get("propertyType") || ""),
    listingType: String(formData.get("listingType") || ""),
    status: String(formData.get("status") || "available"),
    price: String(formData.get("price") || ""),
    pricePeriod: String(formData.get("pricePeriod") || ""),
    bedrooms: String(formData.get("bedrooms") || ""),
    bathrooms: String(formData.get("bathrooms") || ""),
    areaValue: String(formData.get("areaValue") || ""),
    areaUnit: String(formData.get("areaUnit") || "sqft"),
    locality: String(formData.get("locality") || ""),
    city: String(formData.get("city") || ""),
    district: String(formData.get("district") || ""),
    state: String(formData.get("state") || ""),
    address: String(formData.get("address") || ""),
    pincode: String(formData.get("pincode") || ""),
    latitude: String(formData.get("latitude") || ""),
    longitude: String(formData.get("longitude") || ""),
    contactName: String(formData.get("contactName") || ""),
    contactPhone: String(formData.get("contactPhone") || ""),
    contactWhatsapp: String(formData.get("contactWhatsapp") || ""),
    isPublished: formData.get("isPublished") === "on" || formData.get("isPublished") === "true",
  };
  return propertySchema.safeParse(raw);
}

export async function createPropertyAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireSession();
  if (!auth.ok) return { error: auth.error };
  if (!hasPermission(auth.session.user.role, "property.create")) return { error: { _form: ["You do not have permission to create properties."] } };
  const parsed = parsePropertyForm(formData);
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const result = await createProperty(parsed.data);
  if (!result.ok) return { error: { _form: [result.error] } };
  revalidatePath("/dashboard/properties");
  revalidatePath("/search");
  revalidatePath("/");
  redirect(`/dashboard/properties/${result.data.id}`);
}

export async function updatePropertyAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireSession();
  if (!auth.ok) return { error: auth.error };
  if (!hasPermission(auth.session.user.role, "property.edit")) return { error: { _form: ["You do not have permission to edit properties."] } };
  const propertyId = String(formData.get("propertyId") || "");
  if (!propertyId) return { error: { _form: ["Property id is missing."] } };
  const parsed = parsePropertyForm(formData);
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const result = await updateProperty(propertyId, parsed.data);
  if (!result.ok) return { error: { _form: [result.error] } };
  revalidatePath("/dashboard/properties");
  revalidatePath(`/dashboard/properties/${propertyId}`);
  revalidatePath("/search");
  revalidatePath("/");
  return { success: "Property updated." };
}

export async function updatePropertyStatusAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const auth = await requireSession();
  if (!auth.ok) return { error: auth.error };
  if (!hasPermission(auth.session.user.role, "property.edit")) return { error: { _form: ["You do not have permission to update property status."] } };
  const parsed = propertyStatusSchema.safeParse({
    propertyId: String(formData.get("propertyId") || ""),
    status: String(formData.get("status") || ""),
    note: String(formData.get("note") || ""),
  });
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };
  const result = await updatePropertyStatus(parsed.data.propertyId, parsed.data.status, parsed.data.note);
  if (!result.ok) return { error: { _form: [result.error] } };
  revalidatePath("/dashboard/properties");
  revalidatePath(`/dashboard/properties/${parsed.data.propertyId}`);
  revalidatePath("/search");
  revalidatePath("/");
  return { success: "Property status updated." };
}

export async function confirmAvailabilityAction(propertyId: string): Promise<ActionState> {
  const auth = await requireSession();
  if (!auth.ok) return { error: auth.error };
  if (!hasPermission(auth.session.user.role, "property.edit")) return { error: { _form: ["You do not have permission to confirm availability."] } };
  const result = await confirmPropertyAvailability(propertyId);
  if (!result.ok) return { error: { _form: [result.error] } };
  revalidatePath("/dashboard/properties");
  revalidatePath(`/dashboard/properties/${propertyId}`);
  revalidatePath("/search");
  revalidatePath("/");
  return { success: "Availability confirmed." };
}

export async function withdrawPropertyAction(propertyId: string): Promise<ActionState> {
  const auth = await requireSession();
  if (!auth.ok) return { error: auth.error };
  if (!hasPermission(auth.session.user.role, "property.edit")) return { error: { _form: ["You do not have permission to withdraw properties."] } };
  const result = await updatePropertyStatus(propertyId, "withdrawn", "Property withdrawn by owner");
  if (!result.ok) return { error: { _form: [result.error] } };
  revalidatePath("/dashboard/properties");
  revalidatePath(`/dashboard/properties/${propertyId}`);
  revalidatePath("/search");
  revalidatePath("/");
  return { success: "Property withdrawn." };
}

export async function createLeadAction(_: ActionState, formData: FormData): Promise<ActionState> {
  // Hidden anti-bot field. Real users never see or fill it.
  if (String(formData.get("company_website") || "").trim()) {
    return { error: { _form: ["Could not submit enquiry. Please try again."] } };
  }
  const parsed = leadSchema.safeParse({
    propertyId: String(formData.get("propertyId") || ""),
    customerName: String(formData.get("customerName") || ""),
    customerPhone: String(formData.get("customerPhone") || ""),
    customerEmail: String(formData.get("customerEmail") || ""),
    message: String(formData.get("message") || ""),
  });
  if (!parsed.success) return { error: parsed.error.flatten().fieldErrors };

  const status = liveIntegrationsStatus();
  const session = await getAppSession();

  // Public enquiries must work for anonymous visitors too; do not require a
  // live session here (RLS insert policy is the DB-side gate).
  if (status.liveDatabase) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { error: { _form: ["Supabase client unavailable."] } };
    // Only allow leads for publicly available properties; derive owner/org from property row (never trust client).
    const { data: property } = await supabase
      .from("properties")
      .select("id,owner_profile_id,organization_id,is_published,status,expires_at")
      .eq("id", parsed.data.propertyId)
      .maybeSingle();
    if (!property || !property.is_published || property.status !== "available") {
      return { error: { _form: ["This property is not currently accepting enquiries."] } };
    }
    if (property.expires_at && new Date(property.expires_at).getTime() < Date.now()) {
      return { error: { _form: ["This property listing has expired."] } };
    }
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: dup } = await supabase.from("leads").select("id").eq("property_id", property.id).eq("customer_phone", parsed.data.customerPhone).gte("created_at", since).limit(1);
    if (dup && dup.length > 0) return { error: { _form: ["An enquiry was already submitted recently. Please wait before trying again."] } };
    const { error } = await supabase.from("leads").insert({
      property_id: property.id,
      owner_profile_id: property.owner_profile_id,
      organization_id: property.organization_id,
      customer_profile_id: session?.mode === "live" ? session.user.id : null,
      customer_name: parsed.data.customerName,
      customer_phone: parsed.data.customerPhone,
      customer_email: parsed.data.customerEmail || null,
      message: parsed.data.message || null,
      source: "website",
      status: "new",
    });
    if (error) return { error: { _form: ["Could not submit enquiry. Please try again."] } };
    revalidatePath("/dashboard/leads");
    return { success: "Enquiry sent. The owner will contact you." };
  }

  const store = getDevStore();
  const property = store.properties.find((p) => p.id === parsed.data.propertyId);
  if (!property) return { error: { _form: ["Property not found."] } };
  if (!canStatusBePubliclyAvailable({ status: property.status as AvailabilityStatus, isPublished: property.isPublished, expiresAt: property.expiresAt })) {
    return { error: { _form: ["This property is not currently accepting enquiries."] } };
  }
  const recentDuplicate = store.leads.find((l) => l.propertyId === property.id && l.customerPhone === parsed.data.customerPhone && Date.now() - new Date(l.createdAt).getTime() < 10 * 60 * 1000);
  if (recentDuplicate) return { error: { _form: ["An enquiry was already submitted recently. Please wait before trying again."] } };
  store.leads.push({ id: rid("lead"), propertyId: property.id, ownerId: property.ownerId, organizationId: property.organizationId, customerName: parsed.data.customerName, customerPhone: parsed.data.customerPhone, customerEmail: parsed.data.customerEmail || undefined, message: parsed.data.message || undefined, source: "website", status: "new", createdAt: new Date().toISOString() });
  revalidatePath("/dashboard/leads");
  return { success: "Enquiry sent. The owner will contact you." };
}

