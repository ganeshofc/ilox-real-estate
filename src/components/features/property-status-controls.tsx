"use client";
import { useActionState } from "react";
import { updatePropertyStatusAction, confirmAvailabilityAction, withdrawPropertyAction } from "@/app/actions/property";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";

const statuses = [
  { value: "available", label: "Available" },
  { value: "sold", label: "Sold" },
  { value: "rented", label: "Rented" },
  { value: "leased", label: "Leased" },
  { value: "on_hold", label: "On Hold" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;

export function PropertyStatusControls({ propertyId, currentStatus }: { propertyId: string; currentStatus: string }) {
  const [state, formAction, pending] = useActionState(updatePropertyStatusAction, null);
  return (
    <div className="space-y-3">
      {state?.success && <Alert variant="success">{state.success}</Alert>}
      {state?.error?._form && <Alert variant="error">{state.error._form[0]}</Alert>}
      <form action={formAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="propertyId" value={propertyId} />
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">Availability status</span>
          <select name="status" defaultValue={currentStatus} className="h-10 rounded-md border border-slate-300 px-3 text-sm">
            {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <Button type="submit" disabled={pending}>{pending ? "Updating..." : "Update status"}</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={async () => { await confirmAvailabilityAction(propertyId); }}>
          <Button type="submit" variant="outline">Confirm availability (refresh expiry)</Button>
        </form>
        <form action={async () => { await withdrawPropertyAction(propertyId); }}>
          <Button type="submit" variant="danger">Withdraw listing</Button>
        </form>
      </div>
      <p className="text-xs text-slate-500">Status changes are permission-checked server-side and recorded in status history. No automatic sold/rented inference.</p>
    </div>
  );
}
