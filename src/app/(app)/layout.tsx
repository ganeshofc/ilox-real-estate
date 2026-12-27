import Link from "next/link";
import type { Route } from "next";
import { requireDashboardUser } from "@/lib/auth/guards";
import { signOutAction } from "@/app/actions/auth";
import { liveIntegrationsStatus } from "@/lib/config/env";
import { brandConfig } from "@/lib/domain/real-estate";
import { Building2, LayoutDashboard, PlusCircle, Image as ImageIcon, MessageSquare, Users, Settings, Shield, LogOut } from "lucide-react";

// Dashboard depends on session/env at request time; never prerender it
// (an unconfigured build would otherwise bake in the /login redirect).
export const dynamic = "force-dynamic";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/properties", label: "My Properties", icon: Building2 },
  { href: "/dashboard/properties/new", label: "Add Property", icon: PlusCircle },
  { href: "/dashboard/media", label: "Instagram Media", icon: ImageIcon },
  { href: "/dashboard/leads", label: "Leads & Enquiries", icon: MessageSquare },
  { href: "/dashboard/team", label: "Team", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireDashboardUser();
  const status = liveIntegrationsStatus();
  const isAdmin = session.user.role === "super_admin";

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="w-full border-b border-slate-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-72 md:flex-col md:border-b-0 md:border-r">
        <div className="border-b border-slate-200 p-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{brandConfig.name}</div>
              <div className="text-[11px] text-slate-500">Owner Dashboard</div>
            </div>
          </Link>
          <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs">
            <div className="font-medium text-slate-800 truncate">{session.user.fullName || session.user.email}</div>
            <div className="mt-0.5 capitalize text-slate-500">{session.user.role.replace("_", " ")} · {status.mode} mode</div>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-1 md:flex-col md:overflow-y-auto">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href as Route} className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link href={"/admin" as Route} className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-800">
              <Shield className="h-4 w-4" /> Admin Panel
            </Link>
          )}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <form action={signOutAction}>
            <button className="flex items-center gap-2 text-sm text-slate-600 hover:text-red-700" type="submit">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        {!status.liveAuth && status.localAuthAllowed && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <strong>Local development mode:</strong> Supabase not configured. Data is stored in-memory for this server session and resets on restart.
          </div>
        )}
        {!status.liveAuth && !status.localAuthAllowed && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-900">
            <strong>Authentication not configured:</strong> Live auth is not enabled and local fallback is disabled.
          </div>
        )}
        <div className="p-4 md:p-8">{children}</div>
      </main>
    </div>
  );
}
