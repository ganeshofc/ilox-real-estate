"use client";
import { useActionState } from "react";
import { updatePropertyAction } from "@/app/actions/property";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { propertyTypeLabels, listingTypeLabels, brandConfig } from "@/lib/domain/real-estate";
import type { PropertyRecord } from "@/lib/domain/property-types";

export function PropertyEditForm({ property }: { property: PropertyRecord }) {
  const [state, formAction, pending] = useActionState(updatePropertyAction, null);
  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="propertyId" value={property.id} />
      {state?.error?._form && <Alert variant="error">{state.error._form[0]}</Alert>}
      {state?.success && <Alert variant="success">{state.success}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="title">Property title</Label><Input id="title" name="title" required defaultValue={property.title} /></div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" required defaultValue={property.description} /></div>
        <div className="space-y-1"><Label htmlFor="propertyType">Property type</Label><Select id="propertyType" name="propertyType" required defaultValue={property.propertyType}>{Object.entries(propertyTypeLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></div>
        <div className="space-y-1"><Label htmlFor="listingType">Listing type</Label><Select id="listingType" name="listingType" required defaultValue={property.listingType}>{Object.entries(listingTypeLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></div>
        <div className="space-y-1"><Label htmlFor="price">Price (INR)</Label><Input id="price" name="price" type="number" min="0" required defaultValue={property.price} /></div>
        <div className="space-y-1"><Label htmlFor="pricePeriod">Price period (optional)</Label><Input id="pricePeriod" name="pricePeriod" defaultValue={property.pricePeriod || ""} /></div>
        <div className="space-y-1"><Label htmlFor="bedrooms">Bedrooms</Label><Input id="bedrooms" name="bedrooms" type="number" min="0" defaultValue={property.bedrooms ?? ""} /></div>
        <div className="space-y-1"><Label htmlFor="bathrooms">Bathrooms</Label><Input id="bathrooms" name="bathrooms" type="number" min="0" defaultValue={property.bathrooms ?? ""} /></div>
        <div className="space-y-1"><Label htmlFor="areaValue">Area</Label><Input id="areaValue" name="areaValue" type="number" min="0" defaultValue={property.areaValue ?? ""} /></div>
        <div className="space-y-1"><Label htmlFor="areaUnit">Area unit</Label><Select id="areaUnit" name="areaUnit" defaultValue={property.areaUnit || "sqft"}><option value="sqft">sqft</option><option value="sqmt">sqmt</option><option value="cent">cent</option><option value="acre">acre</option></Select></div>
        <div className="space-y-1"><Label htmlFor="locality">Locality / Area</Label><Input id="locality" name="locality" required defaultValue={property.locality} /></div>
        <div className="space-y-1"><Label htmlFor="city">City</Label><Input id="city" name="city" required defaultValue={property.city || brandConfig.defaultCity} /></div>
        <div className="space-y-1"><Label htmlFor="district">District</Label><Input id="district" name="district" required defaultValue={property.district} /></div>
        <div className="space-y-1"><Label htmlFor="state">State</Label><Input id="state" name="state" required defaultValue={property.state || brandConfig.defaultState} /></div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="address">Full address</Label><Input id="address" name="address" required defaultValue={property.address} /></div>
        <div className="space-y-1"><Label htmlFor="contactName">Contact name</Label><Input id="contactName" name="contactName" defaultValue={property.contactName || ""} /></div>
        <div className="space-y-1"><Label htmlFor="contactPhone">Contact phone</Label><Input id="contactPhone" name="contactPhone" defaultValue={property.contactPhone || ""} /></div>
        <div className="space-y-1"><Label htmlFor="contactWhatsapp">WhatsApp number</Label><Input id="contactWhatsapp" name="contactWhatsapp" defaultValue={property.contactWhatsapp || ""} /></div>
        <div className="space-y-1"><Label htmlFor="status">Availability status</Label><Select id="status" name="status" defaultValue={property.status}><option value="available">Available</option><option value="on_hold">On Hold</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="leased">Leased</option><option value="withdrawn">Withdrawn</option><option value="expired">Expired</option></Select></div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="isPublished" defaultChecked={property.isPublished} /> Publish listing (visible when Available)</label>
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save changes"}</Button>
    </form>
  );
}
