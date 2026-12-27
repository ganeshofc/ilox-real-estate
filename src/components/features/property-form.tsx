"use client";
import { useActionState } from "react";
import { createPropertyAction } from "@/app/actions/property";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/card";
import { propertyTypeLabels, listingTypeLabels, brandConfig } from "@/lib/domain/real-estate";

export function PropertyForm() {
  const [state, formAction, pending] = useActionState(createPropertyAction, null);
  return (
    <form action={formAction} className="space-y-5">
      {state?.error?._form && <Alert variant="error">{state.error._form[0]}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="title">Property title</Label><Input id="title" name="title" required placeholder="2 BHK Apartment in Fairlands" />{state?.error?.title && <p className="text-xs text-red-600">{state.error.title[0]}</p>}</div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" required placeholder="Describe the property, nearby landmarks, and key highlights." />{state?.error?.description && <p className="text-xs text-red-600">{state.error.description[0]}</p>}</div>
        <div className="space-y-1"><Label htmlFor="propertyType">Property type</Label><Select id="propertyType" name="propertyType" required defaultValue="apartment">{Object.entries(propertyTypeLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></div>
        <div className="space-y-1"><Label htmlFor="listingType">Listing type</Label><Select id="listingType" name="listingType" required defaultValue="sale">{Object.entries(listingTypeLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></div>
        <div className="space-y-1"><Label htmlFor="price">Price (INR)</Label><Input id="price" name="price" type="number" min="0" required placeholder="4500000" />{state?.error?.price && <p className="text-xs text-red-600">{state.error.price[0]}</p>}</div>
        <div className="space-y-1"><Label htmlFor="pricePeriod">Price period (optional)</Label><Input id="pricePeriod" name="pricePeriod" placeholder="month / year / total" /></div>
        <div className="space-y-1"><Label htmlFor="bedrooms">Bedrooms</Label><Input id="bedrooms" name="bedrooms" type="number" min="0" /></div>
        <div className="space-y-1"><Label htmlFor="bathrooms">Bathrooms</Label><Input id="bathrooms" name="bathrooms" type="number" min="0" /></div>
        <div className="space-y-1"><Label htmlFor="areaValue">Area</Label><Input id="areaValue" name="areaValue" type="number" min="0" placeholder="1200" /></div>
        <div className="space-y-1"><Label htmlFor="areaUnit">Area unit</Label><Select id="areaUnit" name="areaUnit" defaultValue="sqft"><option value="sqft">sqft</option><option value="sqmt">sqmt</option><option value="cent">cent</option><option value="acre">acre</option></Select></div>
        <div className="space-y-1"><Label htmlFor="locality">Locality / Area</Label><Input id="locality" name="locality" required placeholder="Fairlands" /></div>
        <div className="space-y-1"><Label htmlFor="city">City</Label><Input id="city" name="city" required defaultValue={brandConfig.defaultCity} /></div>
        <div className="space-y-1"><Label htmlFor="district">District</Label><Input id="district" name="district" required defaultValue={brandConfig.defaultCity} /></div>
        <div className="space-y-1"><Label htmlFor="state">State</Label><Input id="state" name="state" required defaultValue={brandConfig.defaultState} /></div>
        <div className="space-y-1 sm:col-span-2"><Label htmlFor="address">Full address</Label><Input id="address" name="address" required placeholder="Street, locality, Salem, Tamil Nadu" /></div>
        <div className="space-y-1"><Label htmlFor="contactName">Contact name</Label><Input id="contactName" name="contactName" /></div>
        <div className="space-y-1"><Label htmlFor="contactPhone">Contact phone</Label><Input id="contactPhone" name="contactPhone" placeholder="+91..." /></div>
        <div className="space-y-1"><Label htmlFor="contactWhatsapp">WhatsApp number</Label><Input id="contactWhatsapp" name="contactWhatsapp" placeholder="+91..." /></div>
        <div className="space-y-1"><Label htmlFor="status">Initial status</Label><Select id="status" name="status" defaultValue="available"><option value="available">Available</option><option value="on_hold">On Hold</option></Select></div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="isPublished" defaultChecked /> Publish listing (visible when Available)</label>
      <Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create property"}</Button>
    </form>
  );
}
