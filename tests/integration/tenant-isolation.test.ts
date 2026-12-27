import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("prepared executable DB RLS verification artifacts", () => {
  it("includes an executable pgTAP test using real JWT/role contexts and DB operations", () => {
    const sql = readFileSync(resolve("supabase/tests/0004_phase1_1_rls_executable_verification.sql"), "utf8");
    expect(sql).toContain("create extension if not exists pgtap");
    expect(sql).toContain("request.jwt.claims");
    expect(sql).toContain("set_config('role', 'authenticated'");
    expect(sql).toContain("insert into public.leads");
    expect(sql).toContain("update public.leads");
    expect(sql).toContain("delete from public.leads");
    expect(sql).toContain("cannot read Tenant B leads");
    expect(sql).toContain("NOT EXECUTED");
  });

  it("includes Phase 1.1 hardening migration for reviewable security fixes", () => {
    const hardening = readFileSync(resolve("supabase/migrations/0003_phase1_1_rls_hardening.sql"), "utf8");
    expect(hardening).toContain("revoke all on function public.is_tenant_member");
    expect(hardening).toContain("enforce_membership_role_rules");
    expect(hardening).toContain("prevent_audit_log_mutation");
  });
});
