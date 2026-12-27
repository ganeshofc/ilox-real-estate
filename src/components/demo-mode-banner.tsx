import { liveIntegrationsStatus } from "@/lib/config/env";

/** Shown whenever the live Supabase database is not connected, so seeded
 *  demo listings are never mistaken for real listings. */
export function DemoModeBanner() {
  if (liveIntegrationsStatus().liveDatabase) return null;
  return (
    <div className="bg-amber-400 px-4 py-2 text-center text-sm font-medium text-amber-950">
      Demo mode — live database not connected yet. Listings shown are sample demo data, not real properties.
    </div>
  );
}
