"use client";
import { useActionState } from "react";
import { addPropertyMediaUrlAction, uploadPropertyMediaAction } from "@/app/actions/media";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";

export function PropertyMediaManager({ propertyId }: { propertyId: string }) {
  const [urlState, urlAction, urlPending] = useActionState(addPropertyMediaUrlAction, null);
  const [upState, upAction, upPending] = useActionState(uploadPropertyMediaAction, null);
  return (
    <div className="space-y-4">
      <form action={urlAction} className="space-y-3 rounded-lg border border-slate-200 p-4">
        <input type="hidden" name="propertyId" value={propertyId} />
        <div className="text-sm font-medium text-slate-900">Add media by URL</div>
        {urlState?.error && <Alert variant="error">{urlState.error}</Alert>}
        {urlState?.success && <Alert variant="success">{urlState.success}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2"><Label htmlFor="url">Image/Video URL</Label><Input id="url" name="url" placeholder="https://..." required /></div>
          <div className="space-y-1"><Label htmlFor="kind">Kind</Label><Select id="kind" name="kind" defaultValue="image"><option value="image">Image</option><option value="video">Video</option></Select></div>
        </div>
        <Button type="submit" variant="outline" disabled={urlPending}>{urlPending ? "Adding..." : "Add URL media"}</Button>
      </form>

      <form action={upAction} className="space-y-3 rounded-lg border border-slate-200 p-4">
        <input type="hidden" name="propertyId" value={propertyId} />
        <div className="text-sm font-medium text-slate-900">Upload file (Supabase Storage)</div>
        {upState?.error && <Alert variant="error">{upState.error}</Alert>}
        {upState?.success && <Alert variant="success">{upState.success}</Alert>}
        <div className="space-y-1"><Label htmlFor="file">Image or video file</Label><Input id="file" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime" /></div>
        <p className="text-xs text-slate-500">Max 10MB images / 100MB videos. Requires configured Supabase Storage bucket and auth.</p>
        <Button type="submit" variant="outline" disabled={upPending}>{upPending ? "Uploading..." : "Upload file"}</Button>
      </form>
    </div>
  );
}
