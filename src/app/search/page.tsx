import { searchProperties } from "@/lib/data/properties";
import Link from "next/link";
import { formatINR, formatDate } from "@/lib/utils";
import { propertyTypeLabels, listingTypeLabels } from "@/lib/domain/real-estate";
import { MapPin, SlidersHorizontal } from "lucide-react";
import { DemoModeBanner } from "@/components/demo-mode-banner";

export const dynamic = "force-dynamic";

function num(v: string | undefined) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : undefined; }
function str(v: string | string[] | undefined) { return typeof v === "string" ? v : ""; }

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(str(sp.page) || "1") || 1);
  const filters = {
    q: str(sp.q) || undefined,
    propertyType: str(sp.propertyType) || undefined,
    listingType: str(sp.listingType) || undefined,
    maxPrice: num(str(sp.maxPrice)),
    minPrice: num(str(sp.minPrice)),
    bedrooms: num(str(sp.bedrooms)),
    bathrooms: num(str(sp.bathrooms)),
    minArea: num(str(sp.minArea)),
    maxArea: num(str(sp.maxArea)),
    city: str(sp.city) || undefined,
    district: str(sp.district) || undefined,
    sort: (str(sp.sort) || "recent") as "recent" | "price_asc" | "price_desc" | "confirmed",
    page,
    pageSize: 12,
  };
  const result = await searchProperties(filters);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  const qp = (nextPage: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) { if (typeof v === "string" && v && k !== "page") p.set(k, v); }
    p.set("page", String(nextPage));
    return `/search?${p.toString()}`;
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <DemoModeBanner />
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Link href="/" className="text-sm text-teal-700 hover:underline">← Back to home</Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Available Properties</h1>
          <p className="text-slate-600">Showing only listings that are published and currently marked available (not expired).</p>
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[300px_1fr]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 h-fit">
          <div className="flex items-center gap-2 font-semibold text-slate-900"><SlidersHorizontal className="h-4 w-4" /> Filters</div>
          <form className="mt-4 space-y-3 text-sm">
            <div><label className="mb-1 block text-slate-600">Search</label><input name="q" defaultValue={str(sp.q)} placeholder="Locality, title..." className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            <div><label className="mb-1 block text-slate-600">City</label><input name="city" defaultValue={str(sp.city) || "Salem"} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            <div><label className="mb-1 block text-slate-600">District</label><input name="district" defaultValue={str(sp.district)} placeholder="Salem" className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            <div><label className="mb-1 block text-slate-600">Listing type</label>
              <select name="listingType" defaultValue={str(sp.listingType)} className="h-10 w-full rounded-md border border-slate-300 px-3">
                <option value="">All</option><option value="sale">Buy</option><option value="rent">Rent</option><option value="lease">Lease</option>
              </select>
            </div>
            <div><label className="mb-1 block text-slate-600">Property type</label>
              <select name="propertyType" defaultValue={str(sp.propertyType)} className="h-10 w-full rounded-md border border-slate-300 px-3">
                <option value="">All</option>
                {Object.entries(propertyTypeLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-slate-600">Min ₹</label><input name="minPrice" type="number" defaultValue={str(sp.minPrice)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
              <div><label className="mb-1 block text-slate-600">Max ₹</label><input name="maxPrice" type="number" defaultValue={str(sp.maxPrice)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-slate-600">Min beds</label><input name="bedrooms" type="number" min="0" defaultValue={str(sp.bedrooms)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
              <div><label className="mb-1 block text-slate-600">Min baths</label><input name="bathrooms" type="number" min="0" defaultValue={str(sp.bathrooms)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="mb-1 block text-slate-600">Min area</label><input name="minArea" type="number" min="0" defaultValue={str(sp.minArea)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
              <div><label className="mb-1 block text-slate-600">Max area</label><input name="maxArea" type="number" min="0" defaultValue={str(sp.maxArea)} className="h-10 w-full rounded-md border border-slate-300 px-3" /></div>
            </div>
            <div><label className="mb-1 block text-slate-600">Sort</label>
              <select name="sort" defaultValue={str(sp.sort) || "recent"} className="h-10 w-full rounded-md border border-slate-300 px-3">
                <option value="recent">Recently updated</option>
                <option value="confirmed">Recently confirmed</option>
                <option value="price_asc">Price low to high</option>
                <option value="price_desc">Price high to low</option>
              </select>
            </div>
            <button className="h-10 w-full rounded-md bg-teal-700 px-4 font-medium text-white hover:bg-teal-800">Apply filters</button>
            <Link href="/search" className="block text-center text-slate-500 hover:underline">Clear</Link>
          </form>
        </aside>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <div className="text-sm text-slate-600">{result.total} available propert{result.total === 1 ? "y" : "ies"}{result.total > 0 ? ` · page ${result.page} of ${totalPages}` : ""}</div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((p) => (
              <Link key={p.id} href={`/properties/${p.slug}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.media[0]?.thumbnailUrl || p.media[0]?.url || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&q=80&auto=format&fit=crop"} alt={p.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Available</span>
                    <span className="text-xs text-slate-500">{listingTypeLabels[p.listingType]}</span>
                  </div>
                  <h3 className="mt-3 font-semibold text-slate-900 line-clamp-1">{p.title}</h3>
                  <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{p.locality}, {p.city}</p>
                  <div className="mt-2 text-xs text-slate-500">{propertyTypeLabels[p.propertyType as keyof typeof propertyTypeLabels] || p.propertyType}{p.bedrooms ? ` · ${p.bedrooms} BHK` : ""}{p.areaValue ? ` · ${p.areaValue} ${p.areaUnit || "sqft"}` : ""}</div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="text-lg font-bold text-slate-900">{formatINR(p.price)}{p.pricePeriod ? <span className="text-sm font-normal text-slate-500">/{p.pricePeriod}</span> : null}</div>
                    <div className="text-xs text-slate-500">Updated {formatDate(p.updatedAt)}</div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {result.items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <h3 className="font-semibold text-slate-900">No available properties match your filters</h3>
              <p className="mt-2 text-sm text-slate-600">Try broadening your search. Sold, rented, leased, expired, and on-hold listings are hidden from active results.</p>
              <Link href="/search" className="mt-4 inline-block text-sm font-medium text-teal-700 hover:underline">Clear filters</Link>
            </div>
          )}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Link href={qp(Math.max(1, page - 1)) as unknown as import("next").Route} className={`rounded-md border px-3 py-2 text-sm ${page <= 1 ? "pointer-events-none opacity-50" : "hover:bg-slate-50"}`}>Previous</Link>
              <span className="text-sm text-slate-600">Page {page} of {totalPages}</span>
              <Link href={qp(Math.min(totalPages, page + 1)) as unknown as import("next").Route} className={`rounded-md border px-3 py-2 text-sm ${page >= totalPages ? "pointer-events-none opacity-50" : "hover:bg-slate-50"}`}>Next</Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
