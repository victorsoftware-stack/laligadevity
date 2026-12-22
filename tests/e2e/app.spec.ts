import { expect, test } from "@playwright/test";

test("renders home, switches language and theme, checks navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Laligadevity")).toBeVisible();

  // Verify security headers on API health endpoint
  const res = await page.request.get("/api/health");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");

  // Toggle ES -> EN
  const langBtn = page.getByRole("button", { name: /Idioma|Language/i });
  await langBtn.click();
  await expect(page.getByText("Predict La Liga with real data, zero betting")).toBeVisible();

  // Toggle theme
  const themeBtn = page.getByRole("button", { name: /Cambiar tema|Toggle theme/i });
  await themeBtn.click();

  // Check standings & leaderboard pages load cleanly
  await page.goto("/standings");
  await expect(page.getByRole("heading", { name: /Official La Liga Standings|Tabla Oficial/i })).toBeVisible();

  await page.goto("/leaderboard");
  await expect(page.getByRole("heading", { name: /Leaderboard|Ranking/i })).toBeVisible();
});
