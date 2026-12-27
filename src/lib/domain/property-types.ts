import type { AvailabilityStatus, ListingType, PropertyType } from "@/lib/domain/real-estate";

export type PropertyRecord = {
  id: string;
  ownerId: string;
  organizationId?: string | null;
  title: string;
  slug: string;
  description: string;
  propertyType: PropertyType | string;
  listingType: ListingType;
  status: AvailabilityStatus;
  price: number;
  pricePeriod?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  balconies?: number | null;
  furnishingStatus?: string | null;
  areaValue?: number | null;
  areaUnit?: string | null;
  plotArea?: number | null;
  builtUpArea?: number | null;
  address: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isPublished: boolean;
  isVerified: boolean;
  lastConfirmedAt?: string | null;
  expiresAt?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactWhatsapp?: string | null;
  source?: string | null;
  createdAt: string;
  updatedAt: string;
  media: PropertyMediaRecord[];
};

export type PropertyMediaRecord = {
  id: string;
  propertyId: string;
  kind: "image" | "video" | "instagram_reel" | "instagram_post" | "external_embed";
  storagePath?: string | null;
  url: string;
  thumbnailUrl?: string | null;
  title?: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

export type StatusHistoryRecord = {
  id: string;
  propertyId: string;
  oldStatus?: string | null;
  newStatus: string;
  changedBy?: string | null;
  note?: string | null;
  createdAt: string;
};

export type LeadRecord = {
  id: string;
  propertyId: string;
  ownerId: string;
  organizationId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  message?: string | null;
  source: string;
  status: string;
  createdAt: string;
};

export type PropertySearchFilters = {
  q?: string;
  city?: string;
  district?: string;
  locality?: string;
  propertyType?: string;
  listingType?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  minArea?: number;
  maxArea?: number;
  status?: string;
  verifiedOnly?: boolean;
  sort?: "recent" | "price_asc" | "price_desc" | "confirmed";
  page?: number;
  pageSize?: number;
};

export type PaginatedResult<T> = { items: T[]; total: number; page: number; pageSize: number; hasMore: boolean };
