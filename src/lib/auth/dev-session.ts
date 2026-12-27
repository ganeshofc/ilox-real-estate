import { cookies } from "next/headers";
import type { UserRole } from "@/lib/rbac/permissions";

export type DevUser = { id: string; email: string; fullName: string; role: UserRole; phone?: string; city?: string };
export type DevMembership = { organizationId: string; organizationName: string; slug: string; role: string };
export type DevSession = { user: DevUser; memberships: DevMembership[]; activeOrganizationId?: string };

export type DevProperty = {
  id: string;
  ownerId: string;
  organizationId?: string;
  title: string;
  slug: string;
  description: string;
  propertyType: string;
  listingType: "sale" | "rent" | "lease";
  status: "available" | "sold" | "rented" | "leased" | "on_hold" | "expired" | "withdrawn";
  price: number;
  pricePeriod?: string;
  bedrooms?: number;
  bathrooms?: number;
  areaValue?: number;
  areaUnit?: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  address: string;
  latitude?: number;
  longitude?: number;
  isPublished: boolean;
  isVerified: boolean;
  lastConfirmedAt?: string;
  expiresAt?: string;
  contactName?: string;
  contactPhone?: string;
  contactWhatsapp?: string;
  media: { id: string; kind: "image" | "video" | "instagram_reel"; url: string; thumbnailUrl?: string }[];
  createdAt: string;
  updatedAt: string;
};
export type DevLead = {
  id: string; propertyId: string; ownerId: string; organizationId?: string;
  customerName: string; customerPhone: string; customerEmail?: string; message?: string;
  source: string; status: "new"|"contacted"|"interested"|"visit_scheduled"|"converted"|"not_interested"|"closed";
  createdAt: string;
};
export type DevStatusHistory = { id: string; propertyId: string; oldStatus?: string; newStatus: string; changedBy: string; createdAt: string; note?: string };

type DevState = {
  users: DevUser[];
  organizations: { id: string; name: string; slug: string; type: string; ownerProfileId: string; createdAt: string }[];
  memberships: { organizationId: string; userId: string; role: string; status: string }[];
  properties: DevProperty[];
  leads: DevLead[];
  statusHistory: DevStatusHistory[];
  socialAccounts: { id: string; ownerId: string; platform: string; username: string; status: string; lastSyncAt?: string }[];
  socialMedia: { id: string; ownerId: string; socialAccountId?: string; platform: string; mediaType: string; permalink: string; caption?: string; thumbnailUrl?: string; postedAt?: string }[];
};

const g = globalThis as unknown as { __reDevStore?: DevState };

function seed(): DevState {
  const now = new Date().toISOString();
  return {
    users: [{ id: "dev-owner-1", email: "owner@demo.local", fullName: "Demo Owner", role: "owner", phone: "+919876543210", city: "Salem" }],
    organizations: [],
    memberships: [],
    properties: [
      {
        id: "prop-1", ownerId: "dev-owner-1", title: "2 BHK Apartment near Fairlands", slug: "2-bhk-apartment-fairlands-salem",
        description: "Well-ventilated 2 BHK apartment in Fairlands, Salem. Close to schools and hospitals. Genuine buyers only.",
        propertyType: "apartment", listingType: "sale", status: "available", price: 4500000, bedrooms: 2, bathrooms: 2, areaValue: 1050, areaUnit: "sqft",
        locality: "Fairlands", city: "Salem", district: "Salem", state: "Tamil Nadu", address: "Fairlands, Salem, Tamil Nadu",
        isPublished: true, isVerified: true, lastConfirmedAt: now, expiresAt: new Date(Date.now() + 14*86400000).toISOString(),
        contactName: "Demo Owner", contactPhone: "+919876543210", contactWhatsapp: "+919876543210",
        media: [{ id: "m1", kind: "image", url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&q=80&auto=format&fit=crop" }],
        createdAt: now, updatedAt: now,
      },
      {
        id: "prop-2", ownerId: "dev-owner-1", title: "Commercial Office Space in Hasthampatti", slug: "commercial-office-hasthampatti-salem",
        description: "Road-facing commercial office space suitable for clinic/office. Parking available.",
        propertyType: "office", listingType: "rent", status: "available", price: 25000, pricePeriod: "month", areaValue: 800, areaUnit: "sqft",
        locality: "Hasthampatti", city: "Salem", district: "Salem", state: "Tamil Nadu", address: "Hasthampatti, Salem, Tamil Nadu",
        isPublished: true, isVerified: false, lastConfirmedAt: now, expiresAt: new Date(Date.now() + 14*86400000).toISOString(),
        contactName: "Demo Owner", contactPhone: "+919876543210", contactWhatsapp: "+919876543210",
        media: [{ id: "m2", kind: "image", url: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&q=80&auto=format&fit=crop" }],
        createdAt: now, updatedAt: now,
      },
      {
        id: "prop-3", ownerId: "dev-owner-1", title: "Residential Plot in Omalur", slug: "residential-plot-omalur-salem",
        description: "DTCP-approved residential plot near Omalur. Good investment opportunity.",
        propertyType: "plot_residential", listingType: "sale", status: "available", price: 1800000, areaValue: 1200, areaUnit: "sqft",
        locality: "Omalur", city: "Salem", district: "Salem", state: "Tamil Nadu", address: "Omalur, Salem, Tamil Nadu",
        isPublished: true, isVerified: false, lastConfirmedAt: now, expiresAt: new Date(Date.now() + 14*86400000).toISOString(),
        contactName: "Demo Owner", contactPhone: "+919876543210", contactWhatsapp: "+919876543210",
        media: [{ id: "m3", kind: "image", url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1200&q=80&auto=format&fit=crop" }],
        createdAt: now, updatedAt: now,
      },
    ],
    leads: [],
    statusHistory: [],
    socialAccounts: [],
    socialMedia: [],
  };
}

function emptyState(): DevState {
  return { users: [], organizations: [], memberships: [], properties: [], leads: [], statusHistory: [], socialAccounts: [], socialMedia: [] };
}

export function getDevStore(): DevState {
  if (process.env.NODE_ENV === "production") return emptyState();
  if (!g.__reDevStore) g.__reDevStore = seed();
  return g.__reDevStore;
}

export function resetDevStore() {
  g.__reDevStore = process.env.NODE_ENV === "production" ? emptyState() : seed();
}

function localAuthAllowed() {
  return process.env.NODE_ENV !== "production";
}

export async function getDevSession(): Promise<DevSession | null> {
  if (!localAuthAllowed()) return null;
  const cookieStore = await cookies();
  const raw = cookieStore.get("re_dev_session")?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DevSession;
    if (!parsed?.user?.id || !parsed?.user?.email) return null;
    if (!Array.isArray(parsed.memberships)) return null;
    return parsed;
  } catch { return null; }
}

export async function setDevSession(session: DevSession) {
  if (!localAuthAllowed()) throw new Error("LOCAL_DEV_AUTH_DISABLED");
  const cookieStore = await cookies();
  cookieStore.set("re_dev_session", JSON.stringify(session), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
  });
}

export async function clearDevSession() {
  const cookieStore = await cookies();
  cookieStore.delete("re_dev_session");
}
