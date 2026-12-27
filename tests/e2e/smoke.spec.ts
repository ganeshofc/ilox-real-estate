import { test, expect } from "@playwright/test";

test("health endpoint reports an un-escalated integration state", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();

  const body = (await response.json()) as {
    ok: boolean;
    integrations: { liveAuth: boolean; liveDatabase: boolean };
  };
  expect(body.ok).toBe(true);
  expect(body.integrations.liveAuth).toBe(false);
  expect(body.integrations.liveDatabase).toBe(false);
});

test("expiry cron rejects unauthenticated calls", async ({ request }) => {
  const response = await request.post("/api/jobs/availability-expiry");
  expect(response.status()).toBe(401);
  // Vercel Cron uses GET; it must be authenticated too, not 405/200.
  const getResponse = await request.get("/api/jobs/availability-expiry");
  expect(getResponse.status()).toBe(401);
});

test("public home and search pages render", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Actually Available/i })).toBeVisible();

  await page.goto("/search");
  await expect(page.getByRole("heading", { name: "Available Properties", exact: true })).toBeVisible();
});

test("signup does not expose privileged role selection", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByLabel("I am a")).toHaveCount(0);
});
