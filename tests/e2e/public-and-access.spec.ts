import { expect, test } from "@playwright/test";

test("renders the RTL public landing page and protects dashboard access", async ({ page }) => {
  await page.goto("/landing");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/api/v1/patients");
  await expect(page.locator("body")).toContainText("AUTHENTICATION_REQUIRED");
});

test("shows the registration form validation contract", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByRole("heading")).toBeVisible();
  await expect(page.locator("form")).toBeVisible();
  await expect(page.locator('input[name="password"]')).toHaveAttribute("autocomplete", "new-password");
});

test("public pages explain the product and show an honest blog empty state", async ({ page }) => {
  await page.goto("/features");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "راه‌اندازی کلینیک" }).first()).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(6);

  await page.goto("/blog");
  await expect(page.getByRole("heading", { name: "هنوز مقاله‌ای منتشر نشده است" })).toBeVisible();
  await expect(page.getByRole("link", { name: /مشاهدهٔ قابلیت‌ها/ })).toBeVisible();

  await page.goto("/contact");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByLabel("نام و نام خانوادگی")).toBeVisible();
  await expect(page.getByLabel("ایمیل برای پاسخ")).toBeVisible();
  await expect(page.getByLabel("پیام شما")).toBeVisible();
});

test("mobile public navigation opens accessibly and closes after route selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/landing");
  const trigger = page.getByRole("button", { name: "باز کردن منوی سایت" });
  await trigger.click();
  const navigation = page.getByRole("navigation", { name: "ناوبری عمومی موبایل" });
  await expect(navigation).toBeVisible();
  await navigation.getByRole("link", { name: "قابلیت‌ها" }).click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(page.getByRole("navigation", { name: "ناوبری عمومی موبایل" })).toHaveCount(0);
});

test("keeps registration secrets out of the URL when validation fails", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/register", { waitUntil: "networkidle" });
  const csp = response?.headers()["content-security-policy"] || "";
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  const scriptPolicy = csp.split(";").find((directive) => directive.trim().startsWith("script-src")) || "";
  expect(nonce).toBeTruthy();
  expect(scriptPolicy).not.toContain("'unsafe-inline'");
  const scriptNonce = await page.locator("script[src]").first().evaluate((script) => (script as HTMLScriptElement).nonce);
  expect(scriptNonce).toBe(nonce);

  const name = page.locator('input[name="name"]');
  const email = page.locator('input[name="email"]');
  const phone = page.locator('input[name="phone"]');
  const tenantSlug = page.locator('input[name="tenantSlug"]');
  const password = page.locator('input[name="password"]');
  const confirmation = page.locator('input[name="confirmPassword"]');
  await name.fill("آزمایش کاربر");
  await email.fill("e2e@example.test");
  await phone.fill("09120000000");
  await tenantSlug.fill("e2e-clinic");
  await password.fill("secret-password-1");
  await confirmation.fill("different-password-2");
  await expect(name).toHaveValue("آزمایش کاربر");
  await page.locator('button[type="submit"]').click();

  await expect(page.locator('form p[role="alert"]')).toBeVisible();
  await expect(confirmation).toHaveAttribute("aria-invalid", "true");
  await expect(confirmation).toHaveAttribute("aria-describedby", /confirmPassword-field-error/);
  await expect(page).toHaveURL(/\/register$/);
  await expect(page).not.toHaveURL(/secret-password|e2e@example\.test|09120000000/);
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
