import { getPropertyBySlug } from "@/lib/data/properties";
import { notFound } from "next/navigation";
import Link from "next/link";
import { formatINR, formatDate } from "@/lib/utils";
import { propertyTypeLabels, listingTypeLabels, statusLabels } from "@/lib/domain/real-estate";
import { MapPin, BedDouble, Bath, Ruler, Calendar, ShieldCheck, Phone, MessageCircle, Share2, Flag } from "lucide-react";
import { EnquiryForm } from "@/components/features/enquiry-form";

export const dynamic = "force-dynamic";

export default async function PropertyDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const property = await getPropertyBySlug(slug);
  if (!property) notFound();
  const isAvailable = property.status === "available" && (!property.expiresAt || new Date(property.expiresAt).getTime() > Date.now());
  const whatsapp = property.contactWhatsapp || property.contactPhone;
  const waLink = whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hi, I'm interested in "${property.title}" in ${property.locality}, ${property.city}. Is it still available?`)}` : null;
  const telLink = property.contactPhone ? `tel:${property.contactPhone.replace(/\s+/g, "")}` : null;

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <Link href="/search" className="text-sm text-teal-700 hover:underline">← Back to search</Link>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="aspect-[16/9] bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={property.media[0]?.thumbnailUrl || property.media[0]?.url || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1600&q=80&auto=format&fit=crop"} alt={property.title} className="h-full w-full object-cover" />
            </div>
            {property.media.length > 1 && (
              <div className="grid grid-cols-4 gap-2 p-3">
                {property.media.slice(1,5).map((m) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={m.id} src={m.thumbnailUrl || m.url} alt="" className="aspect-video w-full rounded-lg object-cover bg-slate-100" />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isAvailable ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{isAvailable ? "Available" : statusLabels[property.status]}</span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{listingTypeLabels[property.listingType]}</span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">{propertyTypeLabels[property.propertyType as keyof typeof propertyTypeLabels] || property.propertyType}</span>
                  {property.isVerified && <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700"><ShieldCheck className="h-3.5 w-3.5" /> Verified</span>}
                </div>
                <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">{property.title}</h1>
                <p className="mt-2 flex items-center gap-1 text-slate-600"><MapPin className="h-4 w-4" />{property.locality}, {property.city}, {property.state}</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold text-slate-900">{formatINR(property.price)}{property.pricePeriod ? <span className="text-base font-normal text-slate-500">/{property.pricePeriod}</span> : null}</div>
                <div className="mt-1 text-sm text-slate-500">Last confirmed: {formatDate(property.lastConfirmedAt)}</div>
              </div>
            </div>

            {!isAvailable && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                This property is currently marked as <strong>{statusLabels[property.status]}</strong> and may not be available. Contact the owner for confirmation.
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-4">
              {property.bedrooms != null && <div className="flex items-center gap-2 text-sm"><BedDouble className="h-4 w-4 text-slate-400" /><span><strong>{property.bedrooms}</strong> Bedrooms</span></div>}
              {property.bathrooms != null && <div className="flex items-center gap-2 text-sm"><Bath className="h-4 w-4 text-slate-400" /><span><strong>{property.bathrooms}</strong> Bathrooms</span></div>}
              {property.areaValue && <div className="flex items-center gap-2 text-sm"><Ruler className="h-4 w-4 text-slate-400" /><span><strong>{property.areaValue}</strong> {property.areaUnit || "sqft"}</span></div>}
              <div className="flex items-center gap-2 text-sm"><Calendar className="h-4 w-4 text-slate-400" /><span>Updated {formatDate(property.updatedAt)}</span></div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6">
              <h2 className="text-lg font-semibold text-slate-900">Description</h2>
              <p className="mt-3 whitespace-pre-wrap text-slate-700 leading-7">{property.description}</p>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6">
              <h2 className="text-lg font-semibold text-slate-900">Location</h2>
              <p className="mt-2 text-slate-700">{property.address}</p>
              <p className="mt-1 text-sm text-slate-500">{property.locality}, {property.district}, {property.state}</p>
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
                Map view: configure <code>GOOGLE_MAPS_API_KEY</code> or <code>MAPBOX_TOKEN</code> to enable interactive maps. Coordinates: {property.latitude ?? "N/A"}, {property.longitude ?? "N/A"}.
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
              <button className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" type="button"><Share2 className="h-4 w-4" /> Share</button>
              <button className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" type="button"><Flag className="h-4 w-4" /> Report listing</button>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sticky top-4">
            <h2 className="font-semibold text-slate-900">Contact owner</h2>
            <p className="mt-1 text-sm text-slate-600">{property.contactName || "Property owner"}{property.isVerified ? " · Verified" : ""}</p>
            <div className="mt-4 flex flex-col gap-2">
              {waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-green-600 px-4 text-sm font-medium text-white hover:bg-green-700"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
              {telLink && <a href={telLink} className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50"><Phone className="h-4 w-4" /> Call owner</a>}
            </div>
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="text-sm font-semibold text-slate-900">Send enquiry</h3>
              <p className="mt-1 text-xs text-slate-500">Your details are shared only with this property owner.</p>
              <div className="mt-3">
                <EnquiryForm propertyId={property.id} />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Safety tip:</strong> Verify property documents and ownership before making payments. Meet at the property location.
          </div>
        </aside>
      </div>
    </main>
  );
}
