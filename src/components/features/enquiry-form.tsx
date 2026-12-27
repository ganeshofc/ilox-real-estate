"use client";
import { useActionState } from "react";
import { createLeadAction } from "@/app/actions/property";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";

export function EnquiryForm({ propertyId }: { propertyId: string }) {
  const [state, formAction, pending] = useActionState(createLeadAction, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="propertyId" value={propertyId} />
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
        <label htmlFor="company_website">Leave this field empty</label>
        <input id="company_website" name="company_website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {state?.success && <Alert variant="success">{state.success}</Alert>}
      {state?.error?._form && <Alert variant="error">{state.error._form[0]}</Alert>}
      <div className="space-y-1"><Label htmlFor="customerName">Your name</Label><Input id="customerName" name="customerName" required />{state?.error?.customerName && <p className="text-xs text-red-600">{state.error.customerName[0]}</p>}</div>
      <div className="space-y-1"><Label htmlFor="customerPhone">Phone</Label><Input id="customerPhone" name="customerPhone" required placeholder="+91..." />{state?.error?.customerPhone && <p className="text-xs text-red-600">{state.error.customerPhone[0]}</p>}</div>
      <div className="space-y-1"><Label htmlFor="customerEmail">Email (optional)</Label><Input id="customerEmail" name="customerEmail" type="email" /></div>
      <div className="space-y-1"><Label htmlFor="message">Message</Label><Textarea id="message" name="message" placeholder="I'm interested in this property..." /></div>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending..." : "Send enquiry"}</Button>
    </form>
  );
}
