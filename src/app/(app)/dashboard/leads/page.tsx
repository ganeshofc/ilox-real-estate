import { requireDashboardUser } from "@/lib/auth/guards";
import { listMyLeads } from "@/lib/data/leads";
import { listMyProperties } from "@/lib/data/properties";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import Link from "next/link";

export default async function DashboardLeadsPage() {
  await requireDashboardUser();
  const [leads, properties] = await Promise.all([listMyLeads(), listMyProperties()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Leads & Enquiries</h1>
        <p className="text-slate-600">Customer enquiries from your property listings.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>All enquiries</CardTitle><CardDescription>{leads.length} total enquiries.</CardDescription></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-slate-500"><th className="py-2 pr-3">Customer</th><th className="py-2 pr-3">Contact</th><th className="py-2 pr-3">Property</th><th className="py-2 pr-3">Message</th><th className="py-2 pr-3">Status</th><th className="py-2">Date</th></tr></thead>
              <tbody>
                {leads.map((l) => {
                  const prop = properties.find((p) => p.id === l.propertyId);
                  return (
                    <tr key={l.id} className="border-b border-slate-100 align-top">
                      <td className="py-3 pr-3 font-medium text-slate-900">{l.customerName}</td>
                      <td className="py-3 pr-3 text-slate-600"><div>{l.customerPhone}</div><div className="text-xs">{l.customerEmail || ""}</div></td>
                      <td className="py-3 pr-3">{prop ? <Link href={`/dashboard/properties/${prop.id}`} className="text-teal-700 hover:underline">{prop.title}</Link> : "-"}</td>
                      <td className="py-3 pr-3 text-slate-600 max-w-xs">{l.message || "-"}</td>
                      <td className="py-3 pr-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{l.status}</span></td>
                      <td className="py-3 text-slate-500">{formatDate(l.createdAt)}</td>
                    </tr>
                  );
                })}
                {leads.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">No enquiries yet. When customers contact you from a property page, they will appear here.</td></tr>}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

