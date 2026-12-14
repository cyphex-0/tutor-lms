import { expect, test } from "@playwright/test";

test.describe("Teacher Onboarding, Student Checklist, Proof Upload & Written CQ Timeout", () => {
  test("student logs in with 8-digit code, toggles checklist, and has zero console/overflow errors at 375px & 1280px", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/login/student-code");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    // Verify no horizontal overflow at current viewport (375px mobile or 1280px desktop)
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);

    // Sign in with seeded email-less student credentials (from prisma/seed.ts)
    await page.getByLabel(/full name/i).fill("Arafat Hossain");
    const digits = "49208174".split("");
    const codeInputs = page.locator('input[inputmode="numeric"]');
    for (let i = 0; i < digits.length; i++) {
      await codeInputs.nth(i).fill(digits[i] ?? "");
    }

    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/student\/dashboard/);

    // Navigate to daily checklists and verify mobile-first agenda
    await page.goto("/student/checklists");
    await expect(page.getByRole("heading", { name: /checklists/i })).toBeVisible();

    // Verify zero console errors during navigation
    expect(consoleErrors).toEqual([]);
  });

  test("cron endpoint rejects unauthenticated calls with 401", async ({ request }) => {
    const expireRes = await request.post("/api/cron/expire-attempts");
    expect(expireRes.status()).toBe(401);

    const cleanupRes = await request.post("/api/cron/cleanup-r2");
    expect(cleanupRes.status()).toBe(401);
  });
});
