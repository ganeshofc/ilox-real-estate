import { requireDashboardUser } from "@/lib/auth/guards";
import { listMyProperties } from "@/lib/data/properties";
import { listMyLeads } from "@/lib/data/leads";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatINR, formatDate } from "@/lib/utils";
import Link from "next/link";
import { Building2, CheckCircle2, Clock3, IndianRupee, MessageSquare, XCircle } from "lucide-react";

export default async function DashboardPage() {
  const session = await requireDashboardUser();
  const [myProps, leads] = await Promise.all([listMyProperties(), listMyLeads()]);
  const available = myProps.filter((p) => p.status === "available").length;
  const sold = myProps.filter((p) => p.status === "sold").length;
  const rented = myProps.filter((p) => p.status === "rented").length;
  const leased = myProps.filter((p) => p.status === "leased").length;
  const pendingConfirm = myProps.filter((p) => p.status === "available" && p.expiresAt && new Date(p.expiresAt).getTime() - Date.now() < 4 * 86400000).length;
  const recent = myProps.slice().sort((a,b)=> +new Date(b.updatedAt)-+new Date(a.updatedAt)).slice(0,5);

  const kpis = [
    { label: "Total properties", value: myProps.length, icon: Building2 },
    { label: "Available", value: available, icon: CheckCircle2 },
    { label: "Sold/Rented/Leased", value: sold + rented + leased, icon: IndianRupee },
    { label: "Pending confirmations", value: pendingConfirm, icon: Clock3 },
    { label: "Total enquiries", value: leads.length, icon: MessageSquare },
    { label: "Unavailable", value: myProps.filter((p) => ["withdrawn","expired","on_hold"].includes(p.status)).length, icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-600">Welcome back, {session.user.fullName || session.user.email}. Manage listings and availability.</p>
        </div>
        <Link href="/dashboard/properties/new" className="inline-flex h-10 items-center justify-center rounded-md bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800">Add property</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Icon className="h-5 w-5" /></div>
                <div>
                  <div className="text-sm text-slate-500">{k.label}</div>
                  <div className="text-2xl font-bold text-slate-900">{k.value}</div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent properties</CardTitle>
            <CardDescription>Your latest listings and their availability status.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recent.map((p) => (
                <Link key={p.id} href={`/dashboard/properties/${p.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{p.title}</div>
                    <div className="text-sm text-slate-500">{p.locality}, {p.city} · {formatINR(p.price)}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${p.status === "available" ? "bg-emerald-50 text-emerald-700" : p.status === "on_hold" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-700"}`}>{p.status}</span>
                </Link>
              ))}
              {recent.length === 0 && <p className="text-sm text-slate-500">No properties yet. <Link href="/dashboard/properties/new" className="text-teal-700 underline">Create your first listing</Link>.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent enquiries</CardTitle>
            <CardDescription>Leads from customers interested in your properties.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {leads.slice().reverse().slice(0,5).map((l) => {
                const prop = myProps.find((p) => p.id === l.propertyId);
                return (
                  <div key={l.id} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-slate-900">{l.customerName}</div>
                      <div className="text-xs text-slate-500">{formatDate(l.createdAt)}</div>
                    </div>
                    <div className="text-sm text-slate-500">{l.customerPhone} {l.customerEmail ? `· ${l.customerEmail}` : ""}</div>
                    <div className="mt-1 text-sm text-slate-600 line-clamp-1">{prop?.title || "Property"} {l.message ? `— ${l.message}` : ""}</div>
                  </div>
                );
              })}
              {leads.length === 0 && <p className="text-sm text-slate-500">No enquiries yet. Enquiries from property pages will appear here.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
