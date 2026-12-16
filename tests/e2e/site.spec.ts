import { expect, test } from "@playwright/test";

const shot = (name: string, project: string) => ({ path: `test-results/screenshots/${project}-${name}.png`, fullPage: true });

const PAGES = [
  { path: "/", name: "home", heading: /Fresh Laundry/ },
  { path: "/services", name: "services", heading: /Laundry services/ },
  { path: "/about", name: "about", heading: /About/ },
  { path: "/contact", name: "contact", heading: /here to help/ },
  { path: "/book", name: "book", heading: /Book a laundry pickup/ },
  { path: "/track", name: "track", heading: /Track your laundry/ },
];

test.describe("public website", () => {
  for (const p of PAGES) {
    test(`${p.name} renders without horizontal overflow`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(p.path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(p.heading);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await expect(page.getByRole("link", { name: /call us/i })).toBeVisible();
      await expect(page.getByRole("link", { name: /messenger/i }).first()).toBeVisible();
      await page.screenshot(shot(p.name, info.project.name));
      expect(errors).toEqual([]);
    });
  }

  test("home has SEO essentials", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const business = ld.map((t) => JSON.parse(t)).find((d) => d["@type"] === "DryCleaningOrLaundry");
    expect(business.geo.latitude).toBeCloseTo(18.450295, 5);
    expect(business.geo.longitude).toBeCloseTo(122.140717, 5);
    expect(business.telephone).toBe("+639957728535");
  });

  test("booking → confirmation → tracking", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop" && info.project.name !== "mobile", "flow covered on two widths");
    await page.goto("/book");
    // Drop-off works even before any barangay is enabled.
    await page.getByRole("radio", { name: /Drop-off & claim/ }).check();
    const weight = page.locator("#estimatedWeightKg");
    if (await weight.count()) await weight.fill("5");
    const tomorrow = new Date(Date.now() + 8 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
    await page.locator("#preferredDate").fill(tomorrow);
    const time = page.locator("#preferredTime");
    if ((await time.evaluate((el) => el.tagName)) === "SELECT") {
      await time.selectOption({ index: 1 });
    } else {
      await time.fill("10:00");
    }
    await page.locator("#customerName").fill("E2E Test Customer");
    const mobile = `0917${String(Date.now()).slice(-7)}`;
    await page.locator("#mobile").fill(mobile);
    await page.locator('input[name="acceptTerms"]').check();
    await page.getByRole("button", { name: /Submit booking/ }).click();
    await expect(page.getByRole("heading", { name: /Booking received/ })).toBeVisible({ timeout: 15_000 });
    const reference = (await page.locator("span.font-mono").first().textContent())!.trim();
    expect(reference).toMatch(/^DK-\d{6}-/);
    await page.screenshot(shot("confirmation", info.project.name));

    await page.getByRole("link", { name: /Track this order/ }).click();
    await page.locator("#mobile").fill(mobile);
    await page.getByRole("button", { name: "Track" }).click();
    await expect(page.getByText("Pending Confirmation").first()).toBeVisible();
    await page.screenshot(shot("tracking", info.project.name));
  });
});

test.describe("admin", () => {
  test.skip(!process.env.E2E_ADMIN_EMAIL, "set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD");

  test("redirects to login when signed out", async ({ page }) => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("login, dashboard and main screens", async ({ page }, info) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(process.env.E2E_ADMIN_EMAIL!);
    await page.getByLabel("Password").fill(process.env.E2E_ADMIN_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.screenshot(shot("admin-dashboard", info.project.name));
    for (const path of ["/admin/orders", "/admin/schedule", "/admin/customers", "/admin/services", "/admin/areas", "/admin/content/business", "/admin/notifications"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(1);
    }
    await page.goto("/admin/orders");
    const first = page.locator("table a.font-mono").first();
    if (await first.count()) {
      await first.click();
      await expect(page.getByRole("heading", { name: "Order status" })).toBeVisible();
      await page.screenshot(shot("admin-order", info.project.name));
    }
  });
});
