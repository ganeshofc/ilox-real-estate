/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppSession } from "@/lib/auth/session";
import { getDevStore } from "@/lib/auth/dev-session";
import { liveIntegrationsStatus } from "@/lib/config/env";
import type { LeadRecord, StatusHistoryRecord } from "@/lib/domain/property-types";

export async function listMyLeads(): Promise<LeadRecord[]> {
  const status = liveIntegrationsStatus();
  const session = await getAppSession();
  if (!session) return [];
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(200);
    return (data || []).map((r: any) => ({
      id: r.id, propertyId: r.property_id, ownerId: r.owner_profile_id, organizationId: r.organization_id,
      customerName: r.customer_name, customerPhone: r.customer_phone, customerEmail: r.customer_email,
      message: r.message, source: r.source || "website", status: r.status || "new", createdAt: r.created_at,
    }));
  }
  const store = getDevStore();
  return store.leads.filter((l) => l.ownerId === session.user.id).slice().reverse().map((l) => ({ ...l })) as any;
}

export async function listPropertyLeads(propertyId: string): Promise<LeadRecord[]> {
  const status = liveIntegrationsStatus();
  const session = await getAppSession();
  if (!session) return [];
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase.from("leads").select("*").eq("property_id", propertyId).order("created_at", { ascending: false });
    return (data || []).map((r: any) => ({
      id: r.id, propertyId: r.property_id, ownerId: r.owner_profile_id, organizationId: r.organization_id,
      customerName: r.customer_name, customerPhone: r.customer_phone, customerEmail: r.customer_email,
      message: r.message, source: r.source || "website", status: r.status || "new", createdAt: r.created_at,
    }));
  }
  const store = getDevStore();
  // Local mode has no RLS: enforce the same owner/org boundary in app code.
  return store.leads
    .filter((l) => l.propertyId === propertyId && (l.ownerId === session.user.id || session.user.role === "super_admin" || (l.organizationId && l.organizationId === session.activeOrganizationId)))
    .slice().reverse() as any;
}

export async function listPropertyStatusHistory(propertyId: string): Promise<StatusHistoryRecord[]> {
  const status = liveIntegrationsStatus();
  const session = await getAppSession();
  if (!session) return [];
  if (status.liveDatabase && session.mode === "live") {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase.from("property_status_history").select("*").eq("property_id", propertyId).order("created_at", { ascending: false });
    return (data || []).map((r: any) => ({
      id: r.id, propertyId: r.property_id, oldStatus: r.old_status, newStatus: r.new_status,
      changedBy: r.changed_by, note: r.note, createdAt: r.created_at,
    }));
  }
  const store = getDevStore();
  const property = store.properties.find((x) => x.id === propertyId);
  const can = property && (property.ownerId === session.user.id || session.user.role === "super_admin" || (property.organizationId && property.organizationId === session.activeOrganizationId));
  if (!can) return [];
  return store.statusHistory.filter((h) => h.propertyId === propertyId).slice().reverse() as any;
}
