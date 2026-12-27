import { z } from "zod";
import { propertyTypes, listingTypes, availabilityStatuses } from "@/lib/domain/real-estate";

export const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(8, "Mobile number is required").max(20),
  city: z.string().min(2, "City is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  terms: z.literal("on", { errorMap: () => ({ message: "You must accept the terms" }) }),
});

export const resetPasswordSchema = z.object({
  email: z.string().email("Valid email is required"),
});

export const organizationSchema = z.object({
  name: z.string().min(2, "Organization name is required"),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens"),
  type: z.enum(["agency","builder","developer","other"]).default("agency"),
});

export const propertySchema = z.object({
  title: z.string().min(5, "Title is required"),
  description: z.string().min(10, "Description is required").max(5000),
  propertyType: z.enum(propertyTypes),
  listingType: z.enum(listingTypes),
  status: z.enum(availabilityStatuses).default("available"),
  price: z.coerce.number().positive("Price must be positive"),
  pricePeriod: z.string().optional().default(""),
  bedrooms: z.coerce.number().int().min(0).optional(),
  bathrooms: z.coerce.number().int().min(0).optional(),
  areaValue: z.coerce.number().positive().optional(),
  areaUnit: z.string().optional().default("sqft"),
  locality: z.string().min(2, "Locality is required"),
  city: z.string().min(2, "City is required"),
  district: z.string().min(2, "District is required"),
  state: z.string().min(2, "State is required"),
  address: z.string().min(5, "Address is required"),
  pincode: z.string().optional().default(""),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  contactName: z.string().optional().default(""),
  contactPhone: z.string().optional().default(""),
  contactWhatsapp: z.string().optional().default(""),
  isPublished: z.coerce.boolean().optional().default(true),
});

export const propertyStatusSchema = z.object({
  propertyId: z.string().min(1),
  status: z.enum(availabilityStatuses),
  note: z.string().max(500).optional().default(""),
});

export const leadSchema = z.object({
  propertyId: z.string().min(1),
  customerName: z.string().min(2, "Name is required"),
  customerPhone: z.string().min(8, "Phone is required").max(20),
  customerEmail: z.string().email().optional().or(z.literal("")),
  message: z.string().max(1000).optional().default(""),
});

// Backward-compatible aliases for older scaffold tests
export const tenantOnboardingSchema = organizationSchema;
export const inviteMemberSchema = z.object({
  email: z.string().email("Valid email is required"),
  role: z.enum(["admin", "sales_manager", "team_leader", "sales_executive", "marketing_executive", "support_executive"]),
});
export const taskSchema = z.object({
  title: z.string().min(2, "Title is required"),
  dueDate: z.string().min(1, "Due date is required"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  assignee: z.string().optional().default(""),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type PropertyInput = z.infer<typeof propertySchema>;
export type LeadInput = z.infer<typeof leadSchema>;
