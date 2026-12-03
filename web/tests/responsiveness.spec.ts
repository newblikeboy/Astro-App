import { test, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";
import type { Report } from "../src/types";
import { createCustomer } from "./customer-auth";

/** holdResponse creates a releasable network response so pending screens can be checked without wall-clock sleeps. */
function holdResponse() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

/** fillBirth enters valid known-time details and selects the trusted birthplace. */
async function fillBirth(page: Page) {
  await page.locator("#name").fill("Pending Kundli");
  await page.locator("#birth-date").fill("1995-08-15");
  await page.locator("#birth-time").fill("10:30");
  await page.locator("#birthplace").fill("Varanasi");
  await page.locator("#place-options button").filter({ hasText: "Varanasi, Uttar Pradesh" }).first().click();
}

/** fulfillUnlessCancelled releases a held response while allowing a timeout to have cancelled the request. */
async function fulfillUnlessCancelled(route: Route, body: unknown) {
  try { await route.fulfill({ json: body }); } catch { /* The client may already have cancelled this test response. */ }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("m4y-language", "en");
    localStorage.setItem("m4y-analytics", "no");
  });
});

test("login announces both phases and loads dashboard metadata only when requested", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const credentials = holdResponse(), summary = holdResponse(), dashboard = holdResponse();
  let signedIn = false, logins = 0, dashboardReads = 0, privacyWrites = 0;
  const user = { id: "latency-fixture", email: "latency@example.test", phone: "", marketing: false, analytics: false };
  const account = { user, csrf: "latency-csrf", reports: [], orders: [], bookings: [], pdf_jobs: [] };
  await page.route("**/api/me*", async route => {
    if (!signedIn) return route.fulfill({ status: 401, json: { error: "Login required" } });
    if (new URL(route.request().url()).searchParams.get("dashboard") === "1") {
      dashboardReads++;
      await dashboard.promise;
      return fulfillUnlessCancelled(route, { ...account, details_loaded: true });
    }
    await summary.promise;
    return fulfillUnlessCancelled(route, { ...account, details_loaded: false });
  });
  await page.route("**/api/auth/login", async route => {
    logins++;
    await credentials.promise;
    signedIn = true;
    await fulfillUnlessCancelled(route, { user_id: user.id, csrf: account.csrf });
  });
  await page.route("**/api/privacy", route => { privacyWrites++; return route.fulfill({ json: { ok: true } }); });
  try {
    await page.goto("/login");
    await page.locator("#customer-email").fill(user.email);
    await page.locator("#customer-password").fill("Fixture!123");
    await page.locator('.auth-card button[type="submit"]').click();
    await expect(page.locator(".pending-notice")).toContainText("Logging you in");
    await expect(page.locator("#customer-password")).toBeDisabled();
    for (const language of ["hi", "en"]) {
      await page.locator(".language-selector select").selectOption(language);
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.auth-card button[type="submit"]').evaluate(node => (node as HTMLButtonElement).click());
    expect(logins).toBe(1);
    credentials.release();
    await expect(page.locator(".pending-notice")).toContainText("Opening your account");
    summary.release();
    await expect(page).toHaveURL(/\/$/);
    expect(dashboardReads).toBe(0);
    expect(privacyWrites).toBe(0);
    await page.locator(".site-menu-toggle").click();
    await page.locator("button.site-drawer-account").click();
    await page.locator('.profile-inline a[href="/account"]').click();
    await expect(page.locator(".pending-notice")).toContainText("Opening your account");
    expect(dashboardReads).toBe(1);
    expect(await page.locator(".saved-reports,.workspace-heading").count()).toBe(0);
    dashboard.release();
    await expect(page.locator(".account-page h1")).toBeVisible();
  } finally { credentials.release(); summary.release(); dashboard.release(); }
});

test("Kundli creation shows pending feedback and prevents edits and duplicate submits", async ({ page, context }) => {
  const fixtureResponse = await context.request.post("/api/kundli", { data: { name: "Pending Kundli", date: "1995-08-15", time: "10:30", place_id: "varanasi", unknown_time: false } });
  expect(fixtureResponse.ok()).toBe(true);
  const report: Report = await fixtureResponse.json();
  const calculation = holdResponse();
  let requests = 0;
  await page.route("**/api/kundli", async route => { requests++; await calculation.promise; await fulfillUnlessCancelled(route, report); });
  try {
    await page.goto("/");
    await fillBirth(page);
    await page.locator('.birth-form button[type="submit"]').click();
    await expect(page.locator(".pending-notice")).toContainText("Preparing your Kundli");
    await expect(page.locator("#birth-time")).toBeDisabled();
    await expect(page.locator('.birth-form button[type="submit"]')).toBeDisabled();
    expect(await page.getByRole("dialog").count()).toBe(0);
    await page.locator('.birth-form button[type="submit"]').evaluate(node => (node as HTMLButtonElement).click());
    expect(requests).toBe(1);
    calculation.release();
    await expect(page).toHaveURL(/\/kundli$/);
    await expect(page.locator(".kundli-summary")).toBeVisible();
  } finally { calculation.release(); }
});

test("saved report lists stay lightweight and fetch the owned body when opened", async ({ page, context }) => {
  await page.goto("/login");
  await createCustomer(page);
  await expect(page).toHaveURL(/\/$/);
  const session = await (await context.request.get("/api/me?summary=1")).json();
  const response = await context.request.post("/api/reports", {
    headers: { "X-CSRF-Token": session.csrf },
    data: { name: "Lazy saved report", date: "1995-08-15", time: "10:30", place_id: "varanasi", unknown_time: false },
  });
  expect(response.ok()).toBe(true);
  const saved = await response.json();
  const dashboard = page.waitForResponse(response => new URL(response.url()).pathname === "/api/me" && new URL(response.url()).searchParams.get("dashboard") === "1");
  await page.goto("/account");
  const listing = await (await dashboard).json();
  expect(listing.reports).toHaveLength(1);
  expect(listing.reports[0].source_readings).toBeUndefined();
  expect(listing.reports[0].chart).toBeNull();
  await expect(page.locator(".saved-report")).toContainText("Lazy saved report");
  let bodyReads = 0;
  page.on("request", request => { if (new URL(request.url()).pathname === `/api/reports/${saved.id}`) bodyReads++; });
  await page.locator(".saved-report .text-button").first().click();
  await expect(page).toHaveURL(new RegExp(`/account/reports/${saved.id}$`));
  await expect(page.locator(".kundli-summary")).toBeVisible();
  expect(bodyReads).toBe(1);
});

test("login request timeout restores the form and presents a retryable error", async ({ page }) => {
  const credentials = holdResponse();
  await page.route("**/api/auth/login", async route => { await credentials.promise; await fulfillUnlessCancelled(route, { ok: true }); });
  try {
    await page.goto("/login");
    await page.locator("#customer-email").fill("latency@example.test");
    await page.locator("#customer-password").fill("Fixture!123");
    await page.clock.install();
    await page.locator('.auth-card button[type="submit"]').click();
    await expect(page.locator(".pending-notice")).toBeVisible();
    await page.clock.fastForward(30001);
    await expect(page.locator('.auth-card [role="alert"]')).toContainText("taking too long");
    await expect(page.locator("#customer-password")).toBeEnabled();
    await expect(page.locator('.auth-card button[type="submit"]')).toBeEnabled();
    await expect(page.locator(".pending-notice")).toHaveCount(0);
  } finally { credentials.release(); }
});

test("Kundli timeout restores editable birth details without showing an incomplete report", async ({ page }) => {
  const calculation = holdResponse();
  await page.route("**/api/kundli", async route => { await calculation.promise; await fulfillUnlessCancelled(route, {}); });
  try {
    await page.goto("/");
    await fillBirth(page);
    await page.clock.install();
    await page.locator('.birth-form button[type="submit"]').click();
    await expect(page.locator(".pending-notice")).toBeVisible();
    await page.clock.fastForward(45001);
    await expect(page.locator('.birth-form [role="alert"]')).toContainText("taking too long");
    await expect(page.locator("#birth-time")).toBeEnabled();
    await expect(page.locator("#name")).toHaveValue("Pending Kundli");
    await expect(page.locator(".kundli-summary")).toHaveCount(0);
  } finally { calculation.release(); }
});
