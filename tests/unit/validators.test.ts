import { describe, it, expect } from "vitest";
import { loginSchema, signupSchema, organizationSchema, leadSchema, propertySchema } from "@/lib/validators";

describe("validators", () => {
  it("accepts valid login", () => {
    const r = loginSchema.safeParse({ email: "a@b.com", password: "password123" });
    expect(r.success).toBe(true);
  });

  it("rejects invalid signup", () => {
    const r = signupSchema.safeParse({ fullName: "A", email: "bad", password: "short", phone: "1", city: "", role: "owner" });
    expect(r.success).toBe(false);
  });

  it("ignores client-supplied signup roles", () => {
    const r = signupSchema.safeParse({
      fullName: "Normal User",
      email: "user@example.com",
      phone: "9999999999",
      city: "Salem",
      role: "super_admin",
      password: "password123",
      terms: "on",
    });
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect("role" in r.data).toBe(false);
  });

  it("accepts valid org/tenant onboarding", () => {
    const r = organizationSchema.safeParse({ name: "Acme Realty", slug: "acme-realty", type: "agency" });
    expect(r.success).toBe(true);
  });

  it("rejects invalid slug", () => {
    const r = organizationSchema.safeParse({ name: "Acme", slug: "Acme Realty", type: "agency" });
    expect(r.success).toBe(false);
  });

  it("accepts valid property", () => {
    const r = propertySchema.safeParse({
      title: "2 BHK Apartment in Fairlands",
      description: "Nice property near main road with parking.",
      propertyType: "apartment",
      listingType: "sale",
      status: "available",
      price: 4500000,
      locality: "Fairlands",
      city: "Salem",
      district: "Salem",
      state: "Tamil Nadu",
      address: "Fairlands, Salem",
    });
    expect(r.success).toBe(true);
  });

  it("rejects invalid lead", () => {
    const r = leadSchema.safeParse({ propertyId: "p1", customerName: "A", customerPhone: "123" });
    expect(r.success).toBe(false);
  });
});
