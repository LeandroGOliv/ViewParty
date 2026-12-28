import { expect } from "@playwright/test";
import { newPerson, people, test } from "./app.ts";

test("a locked room is entered only with its password, and a reload keeps it", async ({
  browser,
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Seu apelido").fill("Ana");
  await page
    .getByLabel("Senha do grupo")
    .fill(process.env.GROUP_PASSWORD ?? "");
  await page.getByLabel("Senha da sala (opcional)").fill("sofá");
  await page.getByRole("button", { name: "Criar sala" }).click();
  await expect(people(page)).toHaveText(["AAna (você)"]);
  await expect(page.getByText(/^Esta sala tem senha/)).toBeVisible();
  expect(page.url()).not.toContain("sof");

  const friend = await newPerson(browser);
  await friend.goto(new URL(page.url()).pathname);
  await friend.getByLabel("Seu apelido").fill("Bia");
  await friend.getByLabel("Senha da sala").fill("errada");
  await friend.getByRole("button", { name: "Entrar" }).click();
  await expect(friend.getByText(/^Senha incorreta/)).toBeVisible();
  await expect(people(page)).toHaveCount(1);

  await friend.getByLabel("Senha da sala").fill("sofá");
  await friend.getByRole("button", { name: "Entrar" }).click();
  await expect(people(page)).toHaveCount(2);

  await friend.reload();
  await expect(people(friend)).toHaveCount(2);
});
