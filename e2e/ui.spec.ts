import { expect } from "@playwright/test";
import { test } from "./app.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/ui-test.html");
});

test("every control is reached by keyboard with a visible focus", async ({
  page,
}) => {
  const controls = [
    page.getByLabel("Seu apelido"),
    page.getByLabel("Senha do grupo"),
    page.getByRole("button", { name: "Criar sala" }),
    page.getByRole("button", { name: "Copiar link" }),
    page.getByRole("button", { name: "Mostrar tela" }),
  ];

  for (const control of controls) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS("outline-style", "solid");
    await expect(control).toHaveCSS("outline-width", "3px");
  }
});

test("Enter and Space press a button, but not a blocked one", async ({
  page,
}) => {
  const presses = page.getByTestId("presses");

  await page.getByRole("button", { name: "Copiar link" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(presses).toHaveText("2");

  await page.getByRole("button", { name: "Mostrar tela" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(presses).toHaveText("2");
});

test("the fonts are served by the app itself", async ({ page }) => {
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((font) => font.status === "loaded")
      .map((font) => font.family.replaceAll('"', ""));
  });

  expect(loaded).toContain("Baloo 2 Variable");
  expect(loaded).toContain("Nunito Sans Variable");
});

test("nothing overflows a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const button = await page
    .getByRole("button", { name: "Criar sala" })
    .boundingBox();
  expect(button?.height).toBeGreaterThanOrEqual(44);
});
