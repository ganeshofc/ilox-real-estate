import { requireDashboardUser } from "@/lib/auth/guards";
import { liveIntegrationsStatus, env, instagramIntegrationStatus } from "@/lib/config/env";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/card";
import { brandConfig } from "@/lib/domain/real-estate";

export default async function SettingsPage() {
  const session = await requireDashboardUser();
  const status = liveIntegrationsStatus();
  const ig = instagramIntegrationStatus();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-600">Account, brand configuration, and integration status.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Account</CardTitle><CardDescription>Your profile and role.</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div><span className="text-slate-500">Name:</span> <strong>{session.user.fullName || "-"}</strong></div>
            <div><span className="text-slate-500">Email:</span> {session.user.email}</div>
            <div><span className="text-slate-500">Phone:</span> {session.user.phone || "-"}</div>
            <div><span className="text-slate-500">City:</span> {session.user.city || "-"}</div>
            <div><span className="text-slate-500">Role:</span> <Badge>{session.user.role}</Badge></div>
            <div><span className="text-slate-500">User ID:</span> <code className="text-xs">{session.user.id}</code></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Brand / Location defaults</CardTitle><CardDescription>Configurable via environment variables.</CardDescription></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div><span className="text-slate-500">Brand name:</span> {brandConfig.name}</div>
            <div><span className="text-slate-500">App name:</span> {brandConfig.appName}</div>
            <div><span className="text-slate-500">Default city:</span> {brandConfig.defaultCity}</div>
            <div><span className="text-slate-500">Default state:</span> {brandConfig.defaultState}</div>
            <div><span className="text-slate-500">Currency:</span> {brandConfig.currencySymbol} {brandConfig.currency}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Integration status</CardTitle><CardDescription>Live services require credentials. No fake connections are shown as active.</CardDescription></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><span>Supabase configured</span><Badge variant={status.supabaseConfigured ? "success" : "warning"}>{status.supabaseConfigured ? "yes" : "pending"}</Badge></div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><span>Live authentication</span><Badge variant={status.liveAuth ? "success" : "warning"}>{status.liveAuth ? "enabled" : "pending (local mode)"}</Badge></div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><span>Live database</span><Badge variant={status.liveDatabase ? "success" : "warning"}>{status.liveDatabase ? "enabled" : "pending (local mode)"}</Badge></div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><div><div>Instagram (Meta Graph API)</div><div className="text-xs text-slate-500">{ig.message}</div></div><Badge variant={ig.configured ? "success" : "warning"}>{ig.mode}</Badge></div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><div><div>Maps</div><div className="text-xs text-slate-500">Provider: {env.mapsProvider}. Add key for live maps.</div></div><Badge variant={env.googleMapsApiKey || env.mapboxToken ? "success" : "warning"}>{env.googleMapsApiKey || env.mapboxToken ? "configured" : "pending"}</Badge></div>
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 p-3"><div><div>Razorpay</div><div className="text-xs text-slate-500">Prepared for future subscriptions. Not active.</div></div><Badge variant="warning">pending</Badge></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Availability rules</CardTitle><CardDescription>Configurable defaults used by the availability engine.</CardDescription></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-lg border border-slate-100 p-3"><div className="text-slate-500">Confirm reminder</div><div className="text-lg font-semibold">{env.availabilityConfirmDays} days</div></div>
          <div className="rounded-lg border border-slate-100 p-3"><div className="text-slate-500">Mark unconfirmed</div><div className="text-lg font-semibold">{env.availabilityUnconfirmedDays} days</div></div>
          <div className="rounded-lg border border-slate-100 p-3"><div className="text-slate-500">Hide if unconfirmed</div><div className="text-lg font-semibold">{env.availabilityExpireDays} days</div></div>
        </CardContent>
      </Card>
    </div>
  );
}
