import { getPropertyById } from "@/lib/data/properties";
import { notFound } from "next/navigation";
import Link from "next/link";
import { formatINR, formatDate } from "@/lib/utils";
import { propertyTypeLabels, listingTypeLabels, statusLabels } from "@/lib/domain/real-estate";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PropertyStatusControls } from "@/components/features/property-status-controls";
import { MapPin, Calendar, Eye } from "lucide-react";
import { PropertyMediaManager } from "@/components/features/property-media-manager";
import { liveIntegrationsStatus } from "@/lib/config/env";
import { listPropertyLeads, listPropertyStatusHistory } from "@/lib/data/leads";

export default async function DashboardPropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await (await import("@/lib/auth/guards")).requireDashboardUser();
  const property = await getPropertyById(id);
  if (!property) notFound();
  const isOwner = property.ownerId === session.user.id;
  const sameOrg = property.organizationId && property.organizationId === session.activeOrganizationId;
  const isAdmin = session.user.role === "super_admin";
  if (!isOwner && !sameOrg && !isAdmin) notFound();
  const mode = liveIntegrationsStatus();
  const [history, leads] = await Promise.all([listPropertyStatusHistory(property.id), listPropertyLeads(property.id)]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link href="/dashboard/properties" className="text-sm text-teal-700 hover:underline">← Back to properties</Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{property.title}</h1>
          <p className="mt-1 flex items-center gap-1 text-slate-600"><MapPin className="h-4 w-4" />{property.address}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${property.status === "available" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>{statusLabels[property.status]}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{listingTypeLabels[property.listingType]}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{propertyTypeLabels[property.propertyType as keyof typeof propertyTypeLabels] || property.propertyType}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{property.isPublished ? "Published" : "Unpublished"}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/dashboard/properties/${property.id}/edit` as unknown as import('next').Route} className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Edit</Link>
          {property.isPublished && property.status === "available" && (
            <Link href={`/properties/${property.slug}`} className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50"><Eye className="h-4 w-4" /> View public page</Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Availability management</CardTitle><CardDescription>Update status quickly. Changes are recorded in history and affect public search visibility.</CardDescription></CardHeader>
            <CardContent>
              <PropertyStatusControls propertyId={property.id} currentStatus={property.status} />
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-slate-500">Last confirmed</div><div className="font-medium">{formatDate(property.lastConfirmedAt)}</div></div>
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-slate-500">Expires / recheck by</div><div className="font-medium">{formatDate(property.expiresAt)}</div></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Property details</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="text-2xl font-bold text-slate-900">{formatINR(property.price)}{property.pricePeriod ? <span className="text-base font-normal text-slate-500">/{property.pricePeriod}</span> : null}</div>
              <p className="text-slate-700 whitespace-pre-wrap">{property.description}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><span className="text-slate-500">Bedrooms:</span> {property.bedrooms ?? "-"}</div>
                <div><span className="text-slate-500">Bathrooms:</span> {property.bathrooms ?? "-"}</div>
                <div><span className="text-slate-500">Area:</span> {property.areaValue ? `${property.areaValue} ${property.areaUnit || "sqft"}` : "-"}</div>
                <div><span className="text-slate-500">Contact:</span> {property.contactPhone || "-"}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Media</CardTitle><CardDescription>Images/videos/Instagram embeds. Uploads use Supabase Storage when live DB is configured; URL media works in local mode.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              {property.media.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {property.media.map((m) => (
                    <div key={m.id} className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.thumbnailUrl || m.url} alt="" className="aspect-video w-full rounded-lg object-cover bg-slate-100" />
                      <div className="text-xs text-slate-500 truncate">{m.kind}{m.isPrimary ? " · primary" : ""}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-600">
                  No media attached yet. Add an image URL (works in local mode) or upload a file (requires Supabase Storage configuration).
                </div>
              )}
              <PropertyMediaManager propertyId={property.id} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Enquiries ({leads.length})</CardTitle><CardDescription>{mode.liveDatabase && session.mode === "live" ? "Leads loaded from Supabase (RLS-scoped)." : "Local mode leads."}</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {leads.map((l) => (
                <div key={l.id} className="rounded-lg border border-slate-100 p-3 text-sm">
                  <div className="font-medium text-slate-900">{l.customerName}</div>
                  <div className="text-slate-600">{l.customerPhone}{l.customerEmail ? ` · ${l.customerEmail}` : ""}</div>
                  {l.message && <p className="mt-1 text-slate-600">{l.message}</p>}
                  <div className="mt-1 text-xs text-slate-500">{formatDate(l.createdAt)} · {l.status}</div>
                </div>
              ))}
              {leads.length === 0 && <p className="text-sm text-slate-500">No enquiries to display in this mode.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Status history</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {history.map((h) => (
                <div key={h.id} className="flex gap-3 text-sm">
                  <div className="mt-0.5"><Calendar className="h-4 w-4 text-slate-400" /></div>
                  <div>
                    <div className="font-medium text-slate-800">{h.oldStatus ? `${h.oldStatus} → ${h.newStatus}` : h.newStatus}</div>
                    <div className="text-slate-500">{formatDate(h.createdAt)}{h.note ? ` · ${h.note}` : ""}</div>
                  </div>
                </div>
              ))}
              {history.length === 0 && <p className="text-sm text-slate-500">No history to display in this mode.</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
