import { requireDashboardUser } from "@/lib/auth/guards";
import { listMyProperties } from "@/lib/data/properties";
import Link from "next/link";
import { formatINR, formatDate } from "@/lib/utils";
import { propertyTypeLabels, listingTypeLabels, statusLabels } from "@/lib/domain/real-estate";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Plus, MapPin } from "lucide-react";

export default async function DashboardPropertiesPage() {
  const session = await requireDashboardUser();
  const properties = await listMyProperties();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Properties</h1>
          <p className="text-slate-600">Manage listings, update availability, and track confirmations.</p>
        </div>
        <Link href="/dashboard/properties/new" className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800"><Plus className="h-4 w-4" /> Add property</Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All listings</CardTitle>
          <CardDescription>{properties.length} propert{properties.length === 1 ? "y" : "ies"} in your account ({session.user.email}).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {properties.map((p) => (
              <Link key={p.id} href={`/dashboard/properties/${p.id}`} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-4 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.media[0]?.thumbnailUrl || p.media[0]?.url || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400&q=70&auto=format&fit=crop"} alt="" className="h-20 w-28 rounded-lg object-cover bg-slate-100 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-slate-900 truncate">{p.title}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${p.status === "available" ? "bg-emerald-50 text-emerald-700" : p.status === "on_hold" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-700"}`}>{statusLabels[p.status]}</span>
                      {!p.isPublished && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">Unpublished</span>}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{p.locality}, {p.city}</p>
                    <p className="mt-1 text-sm text-slate-600">{propertyTypeLabels[p.propertyType as keyof typeof propertyTypeLabels] || p.propertyType} · {listingTypeLabels[p.listingType]} · {formatINR(p.price)}</p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 sm:text-right shrink-0">
                  <div>Last confirmed: {formatDate(p.lastConfirmedAt)}</div>
                  <div>Updated: {formatDate(p.updatedAt)}</div>
                </div>
              </Link>
            ))}
            {properties.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center">
                <h3 className="font-semibold text-slate-900">No properties yet</h3>
                <p className="mt-2 text-sm text-slate-600">Create your first listing to start receiving enquiries.</p>
                <Link href="/dashboard/properties/new" className="mt-4 inline-flex h-10 items-center rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Add property</Link>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
