import { expect } from "@playwright/test";
import { test } from "./app.ts";

const PASSWORD = process.env.GROUP_PASSWORD ?? "";

test("a new room opens directly, and the next one asks for nothing", {
  tag: "@video",
}, async ({ baseURL, context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await page.getByLabel("Seu apelido").fill("Ana");
  await page.getByLabel("Senha do grupo").fill(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Só você por aqui",
  );

  await page.getByRole("button", { name: "Copiar link" }).click();
  await expect(page.getByText("Link copiado.")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link.replace(baseURL ?? "", "")).toMatch(/^\/s\/[\w-]{22}$/);

  await page.goto("/");
  await expect(page.getByLabel("Seu apelido")).toHaveValue("Ana");
  await expect(page.getByLabel("Senha do grupo")).toBeHidden();
  await page.getByRole("button", { name: "Criar sala" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Só você por aqui",
  );
});

test("a wrong password is refused", async ({ page }) => {
  await page.goto("/");

  await page.getByLabel("Seu apelido").fill("Ana");
  await page.getByLabel("Senha do grupo").fill("errada");
  await page.getByRole("button", { name: "Criar sala" }).click();

  await expect(page.getByText(/^Senha incorreta/)).toBeVisible();
});

test("the first screen fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
