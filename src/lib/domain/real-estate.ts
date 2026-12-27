

export const brandConfig = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "RealEstate Availability",
  appName: process.env.NEXT_PUBLIC_APP_NAME || "Real Estate Availability Platform",
  defaultCity: process.env.NEXT_PUBLIC_DEFAULT_CITY || "Salem",
  defaultState: process.env.NEXT_PUBLIC_DEFAULT_STATE || "Tamil Nadu",
  defaultCountry: "India",
  currency: "INR",
  currencySymbol: "₹",
  locale: "en-IN",
  supportEmail: "support@example.com",
} as const;

export const propertyTypes = [
  "apartment","independent_house","villa","plot_residential","plot_commercial",
  "land_agricultural","commercial_space","office","shop","warehouse","builder_project"
] as const;
export type PropertyType = typeof propertyTypes[number];

export const listingTypes = ["sale","rent","lease"] as const;
export type ListingType = typeof listingTypes[number];

export const availabilityStatuses = [
  "available","sold","rented","leased","on_hold","expired","withdrawn"
] as const;
export type AvailabilityStatus = typeof availabilityStatuses[number];

export const propertyTypeLabels: Record<PropertyType, string> = {
  apartment: "Apartment",
  independent_house: "Independent House",
  villa: "Villa",
  plot_residential: "Residential Plot",
  plot_commercial: "Commercial Land",
  land_agricultural: "Agricultural Land",
  commercial_space: "Commercial Space",
  office: "Office",
  shop: "Shop",
  warehouse: "Warehouse",
  builder_project: "Builder Project",
};

export const listingTypeLabels: Record<ListingType, string> = {
  sale: "Buy",
  rent: "Rent",
  lease: "Lease",
};

export const statusLabels: Record<AvailabilityStatus, string> = {
  available: "Available",
  sold: "Sold",
  rented: "Rented",
  leased: "Leased",
  on_hold: "On Hold",
  expired: "Expired",
  withdrawn: "Withdrawn",
};

export const userRoles = ["customer","owner","broker","agency_admin","agency_staff","super_admin"] as const;
export type UserRole = typeof userRoles[number];

export const orgRoles = ["owner","admin","manager","agent"] as const;
export type OrgRole = typeof orgRoles[number];

export function canStatusBePubliclyAvailable(input: {
  isPublished: boolean;
  status: AvailabilityStatus;
  expiresAt?: string | null;
}) {
  if (!input.isPublished) return false;
  if (input.status !== "available") return false;
  if (input.expiresAt) {
    const exp = new Date(input.expiresAt).getTime();
    if (!Number.isNaN(exp) && exp <= Date.now()) return false;
  }
  return true;
}

