import { requireDashboardUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { instagramIntegrationStatus } from "@/lib/config/env";

export default async function DashboardMediaPage() {
  await requireDashboardUser();
  const ig = instagramIntegrationStatus();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Instagram Media</h1>
        <p className="text-slate-600">Connect Instagram (official Meta API) to import eligible media and link reels to properties. Manual uploads/URLs remain available.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Connection status</CardTitle><CardDescription>No fake connection states.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <div className="font-medium">Status: {ig.mode}</div>
            <p className="mt-1 text-slate-600">{ig.message}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button disabled className="inline-flex h-10 items-center rounded-md bg-slate-200 px-4 text-sm font-medium text-slate-500 cursor-not-allowed">Connect Instagram (requires Meta credentials)</button>
            <button disabled className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-400 cursor-not-allowed">Sync now</button>
          </div>
          <div className="text-sm text-slate-600">
            <p className="font-medium text-slate-800">When configured, this page will support:</p>
            <ul className="mt-2 list-disc pl-5 space-y-1">
              <li>OAuth connect/disconnect for Instagram professional accounts</li>
              <li>Import eligible media metadata (permalink, caption, thumbnail, timestamp)</li>
              <li>Link one reel to multiple properties / multiple reels to one property</li>
              <li>Manual Reel URL paste and manual media upload fallback</li>
              <li>Background sync status and retry/error visibility</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
