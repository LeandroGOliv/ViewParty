import { expect, type Page, test } from "@playwright/test";
import { createRoom, enter, newPerson, people } from "./app.ts";

const title = (page: Page) => page.getByRole("heading", { level: 1 });

test("a new room is entered by its link, without asking for devices", async ({
  browser,
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("Senha do grupo")
    .fill(process.env.GROUP_PASSWORD ?? "");
  await page.getByRole("button", { name: "Criar sala" }).click();
  await page.getByRole("button", { name: "Entrar na sala" }).click();
  await page.getByLabel("Seu apelido").fill("Ana");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(people(page)).not.toHaveCount(0);

  const friend = await newPerson(browser);
  await friend.addInitScript(() => {
    const asked: string[] = [];
    Object.assign(window, { asked });
    for (const method of ["getUserMedia", "getDisplayMedia"] as const) {
      navigator.mediaDevices[method] = async () => {
        asked.push(method);
        throw new DOMException("denied", "NotAllowedError");
      };
    }
  });
  // The same nickname does not get in the way.
  await enter(friend, new URL(page.url()).pathname.slice(3), "Ana");
  await expect(people(friend)).not.toHaveCount(0);
  expect(await friend.evaluate(() => Reflect.get(window, "asked"))).toEqual([]);
  await expect(people(page)).not.toHaveCount(0);

  await friend.getByRole("button", { name: "Sair" }).click();
  await friend.goto(`/s/${await createRoom()}`);
  await expect(friend.getByLabel("Seu apelido")).toHaveValue("Ana");
});

test("a full room says so", async ({ browser, page }) => {
  const code = await createRoom({ maxParticipants: 1 });
  await enter(page, code, "Ana");
  await expect(people(page)).not.toHaveCount(0);

  const late = await newPerson(browser);
  await late.goto(`/s/${code}`);
  await expect(title(late)).toHaveText("Sala cheia");
});

test("only one person takes the last seat", async ({ browser }) => {
  const code = await createRoom({ maxParticipants: 1 });
  const rivals = await Promise.all([newPerson(browser), newPerson(browser)]);
  for (const person of rivals) {
    await person.goto(`/s/${code}`);
    await person.getByLabel("Seu apelido").fill("Ana");
  }

  // Both get a token before either of them connects, so that LiveKit decides.
  let waiting = 0;
  let release = () => {};
  const bothAllowed = new Promise<void>((resolve) => {
    release = resolve;
  });
  for (const person of rivals) {
    await person.route("**/participants", async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      if (++waiting === rivals.length) release();
      await bothAllowed;
      await route.fulfill({ response });
    });
  }
  await Promise.all(
    rivals.map((person) =>
      person.getByRole("button", { name: "Entrar" }).click(),
    ),
  );

  await expect
    .poll(async () =>
      (await Promise.all(rivals.map((p) => title(p).textContent()))).sort(),
    )
    .toEqual(["Sala cheia", "Só você por aqui"]);
});

test("a link that does not exist offers another room", async ({ page }) => {
  await page.goto("/s/does-not-exist");

  await expect(title(page)).toHaveText("Esta sala não existe mais");
  await page.getByRole("button", { name: "Criar outra sala" }).click();
  await expect(page.getByLabel("Senha do grupo")).toBeVisible();
});
