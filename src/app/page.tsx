import Link from "next/link";
import type { Route } from "next";
import { ArrowRight, BadgeCheck, Building2, Clock3, Home, Instagram, MapPin, ShieldCheck } from "lucide-react";
import { brandConfig } from "@/lib/domain/real-estate";
import { getAppSession } from "@/lib/auth/session";
import { formatINR } from "@/lib/utils";
import { getPublicAvailableProperties } from "@/lib/data/properties";
import { Button } from "@/components/ui/button";
import { DemoModeBanner } from "@/components/demo-mode-banner";

export const dynamic = "force-dynamic";

const categories: { label: string; href: Route }[] = [
  { label: "Buy", href: "/search?listingType=sale" as Route },
  { label: "Rent", href: "/search?listingType=rent" as Route },
  { label: "Lease", href: "/search?listingType=lease" as Route },
  { label: "Land", href: "/search?propertyType=plot_residential" as Route },
  { label: "Commercial", href: "/search?propertyType=commercial_space" as Route },
];

export default async function HomePage() {
  const session = await getAppSession();
  const properties = await getPublicAvailableProperties(6);

  return (
    <main className="min-h-screen bg-white">
      <DemoModeBanner />
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900">{brandConfig.name}</div>
              <div className="text-[11px] text-slate-500">Salem, Tamil Nadu</div>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-700 md:flex">
            {categories.map((c) => <Link key={c.href} href={c.href} className="hover:text-teal-700">{c.label}</Link>)}
            <Link href="/dashboard/properties/new" className="hover:text-teal-700">List Property</Link>
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <Link href="/dashboard"><Button size="sm">Dashboard</Button></Link>
            ) : (
              <>
                <Link href="/login" className="hidden sm:block"><Button variant="ghost" size="sm">Sign in</Button></Link>
                <Link href="/signup"><Button size="sm">List Property</Button></Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-slate-200 bg-[radial-gradient(ellipse_at_top,_#ecfeff_0%,_#ffffff_45%,_#f8fafc_100%)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              <BadgeCheck className="h-3.5 w-3.5" /> Availability-first real estate network
            </p>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Find Properties That Are <span className="text-teal-700">Actually Available.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
              Explore homes, lands, rentals and commercial properties with updated availability. No more chasing sold or rented listings from old Instagram reels.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/search"><Button size="lg">Browse available properties <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
              <Link href="/signup"><Button size="lg" variant="outline">List your property</Button></Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 max-w-lg text-sm">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="font-semibold text-slate-900">Verified status</div>
                <div className="mt-1 text-slate-500">Owners confirm availability</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="font-semibold text-slate-900">Instagram-first</div>
                <div className="mt-1 text-slate-500">Connect reels to listings</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="font-semibold text-slate-900">Salem focus</div>
                <div className="mt-1 text-slate-500">Built for local discovery</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Search properties</h2>
              <span className="text-xs text-slate-500">Live availability only</span>
            </div>
            <form action="/search" className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Location</span>
                <input name="q" placeholder="Salem, Fairlands, Hasthampatti..." className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Property category</span>
                <select name="propertyType" className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100">
                  <option value="">All categories</option>
                  <option value="apartment">Apartment</option>
                  <option value="independent_house">Independent House</option>
                  <option value="villa">Villa</option>
                  <option value="plot_residential">Residential Plot</option>
                  <option value="land_agricultural">Agricultural Land</option>
                  <option value="commercial_space">Commercial Space</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Looking to</span>
                <select name="listingType" className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100">
                  <option value="">Buy / Rent / Lease</option>
                  <option value="sale">Buy</option>
                  <option value="rent">Rent</option>
                  <option value="lease">Lease</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Max budget (₹)</span>
                <input name="maxPrice" type="number" placeholder="e.g. 5000000" className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" className="w-full">Search available properties</Button>
              </div>
            </form>
            <p className="mt-3 text-xs text-slate-500">Default search shows only listings marked <span className="font-medium text-teal-700">Available</span> and recently confirmed.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal-700">Available now</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Recently confirmed properties in Salem</h2>
            <p className="mt-2 text-slate-600">Listings that owners have marked as currently available.</p>
          </div>
          <Link href="/search" className="hidden text-sm font-medium text-teal-700 hover:underline sm:block">View all</Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <Link key={p.id} href={`/properties/${p.slug}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.media[0]?.thumbnailUrl || p.media[0]?.url || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&q=80&auto=format&fit=crop"} alt={p.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]" />
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Available</span>
                  <span className="text-xs text-slate-500 capitalize">{p.listingType}</span>
                </div>
                <h3 className="mt-3 font-semibold text-slate-900 line-clamp-1">{p.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{p.locality}, {p.city}</p>
                <div className="mt-3 flex items-center justify-between">
                  <div className="text-lg font-bold text-slate-900">{formatINR(p.price)}{p.pricePeriod ? <span className="text-sm font-normal text-slate-500">/{p.pricePeriod}</span> : null}</div>
                  <div className="text-xs text-slate-500">{p.areaValue ? `${p.areaValue} ${p.areaUnit || "sqft"}` : ""}</div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                  <Clock3 className="h-3.5 w-3.5" /> Confirmed recently
                  {p.isVerified && <span className="ml-auto inline-flex items-center gap-1 text-teal-700"><ShieldCheck className="h-3.5 w-3.5" />Verified</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 border border-slate-200">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Instagram className="h-5 w-5" /></div>
            <h3 className="mt-4 font-semibold text-slate-900">Instagram-first workflow</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Connect your professional Instagram account, import eligible media, and link reels to property listings. Manual uploads always work too.</p>
          </div>
          <div className="rounded-2xl bg-white p-6 border border-slate-200">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ShieldCheck className="h-5 w-5" /></div>
            <h3 className="mt-4 font-semibold text-slate-900">Availability intelligence</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Every property has an independent status. Sold/rented/leased listings are hidden from active search automatically.</p>
          </div>
          <div className="rounded-2xl bg-white p-6 border border-slate-200">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Building2 className="h-5 w-5" /></div>
            <h3 className="mt-4 font-semibold text-slate-900">Built for owners & agencies</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">Individual owners, brokers, and agencies can manage listings, leads, and team access from one dashboard.</p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="font-semibold text-slate-900">{brandConfig.name}</div>
            <p className="text-sm text-slate-500">Real estate availability network for Salem, Tamil Nadu. Built for trust and freshness.</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
            <Link href="/search" className="hover:text-teal-700">Search</Link>
            <Link href="/signup" className="hover:text-teal-700">List property</Link>
            <Link href="/login" className="hover:text-teal-700">Login</Link>
            <Link href="/dashboard" className="hover:text-teal-700">Dashboard</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
