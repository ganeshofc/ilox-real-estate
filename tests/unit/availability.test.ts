import { describe, it, expect } from "vitest";
import { canStatusBePubliclyAvailable } from "@/lib/domain/real-estate";

describe("availability visibility rules", () => {
  it("shows only published available non-expired properties", () => {
    expect(canStatusBePubliclyAvailable({ isPublished: true, status: "available", expiresAt: new Date(Date.now()+86400000).toISOString() })).toBe(true);
  });
  it("hides sold/rented/leased", () => {
    expect(canStatusBePubliclyAvailable({ isPublished: true, status: "sold" })).toBe(false);
    expect(canStatusBePubliclyAvailable({ isPublished: true, status: "rented" })).toBe(false);
    expect(canStatusBePubliclyAvailable({ isPublished: true, status: "leased" })).toBe(false);
  });
  it("hides expired/unpublished", () => {
    expect(canStatusBePubliclyAvailable({ isPublished: true, status: "available", expiresAt: new Date(Date.now()-86400000).toISOString() })).toBe(false);
    expect(canStatusBePubliclyAvailable({ isPublished: false, status: "available" })).toBe(false);
  });
});
