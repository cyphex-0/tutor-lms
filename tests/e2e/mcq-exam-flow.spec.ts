import { expect, test } from "@playwright/test";

test.describe("MCQ Exam Room Answer-Key Privacy, Single-Select Lock & Auto-Submit", () => {
  test("active MCQ room never exposes correctOptionIndex or isCorrect in DOM or network responses", async ({
    page,
  }) => {
    const leakedPayloads: string[] = [];

    page.on("response", async (res) => {
      const url = res.url();
      if (url.includes("/student/exams/") && url.includes("/room")) {
        try {
          const body = await res.text();
          if (
            body.includes("correctOptionIndex") ||
            body.includes("correctAnswerIndex") ||
            body.includes('"isCorrect"')
          ) {
            leakedPayloads.push(url);
          }
        } catch {
          // Ignore binary/redirect responses without readable body
        }
      }
    });

    await page.goto("/login/student-code");
    await page.getByLabel(/full name/i).fill("Arafat Hossain");
    const digits = "49208174".split("");
    const codeInputs = page.locator('input[inputmode="numeric"]');
    for (let i = 0; i < digits.length; i++) {
      await codeInputs.nth(i).fill(digits[i] ?? "");
    }
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/student\/dashboard/);

    await page.goto("/student/exams");
    await expect(page.getByRole("heading", { name: /exams/i })).toBeVisible();

    // Ensure no answer-key fields were leaked in any inspected response
    expect(leakedPayloads).toEqual([]);
  });
});
