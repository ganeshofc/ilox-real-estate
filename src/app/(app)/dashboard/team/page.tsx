import { requireDashboardUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default async function DashboardTeamPage() {
  const session = await requireDashboardUser();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
        <p className="text-slate-600">Manage organization members and roles (agency workflows).</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Organization members</CardTitle><CardDescription>For individual owners, this can remain unused. Agency/builder org support is enabled in schema and RBAC.</CardDescription></CardHeader>
        <CardContent className="text-sm text-slate-600 space-y-3">
          <p>Current user: <strong>{session.user.fullName || session.user.email}</strong> ({session.user.role})</p>
          <p>No organization memberships yet. Organization creation/invite UI is wired in the foundation for Phase 1+ and will be fully enabled with live Supabase DB.</p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="font-medium text-slate-800">Supported roles</div>
            <p className="mt-1">Agency roles: Owner, Admin, Manager, Agent. Platform roles: Owner, Broker, Agency Admin, Agency Staff, Super Admin.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
