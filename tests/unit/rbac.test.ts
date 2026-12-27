import { describe, it, expect } from "vitest";
import { canAccessTenant, hasPermission, ROLE_PERMISSIONS, canAccessAdmin } from "@/lib/rbac/permissions";

describe("RBAC permission mapping", () => {
  it("owner has property and lead permissions", () => {
    expect(hasPermission("owner", "property.create")).toBe(true);
    expect(hasPermission("owner", "property.edit")).toBe(true);
    expect(hasPermission("owner", "lead.manage")).toBe(true);
  });

  it("agency_staff cannot delete properties or manage org", () => {
    expect(hasPermission("agency_staff", "property.create")).toBe(true);
    expect(hasPermission("agency_staff", "property.edit")).toBe(true);
    expect(hasPermission("agency_staff", "property.delete")).toBe(false);
    expect(hasPermission("agency_staff", "org.manage")).toBe(false);
  });

  it("customer has no management permissions", () => {
    expect(ROLE_PERMISSIONS.customer.length).toBe(0);
    expect(hasPermission("customer", "property.create")).toBe(false);
  });

  it("super admin can access admin", () => {
    expect(canAccessAdmin("super_admin")).toBe(true);
    expect(hasPermission("super_admin", "admin.access")).toBe(true);
    expect(canAccessAdmin("owner")).toBe(false);
  });

  it("tenant isolation helper blocks cross-tenant access", () => {
    expect(canAccessTenant("org-a", "org-a")).toBe(true);
    expect(canAccessTenant("org-a", "org-b")).toBe(false);
  });
});
