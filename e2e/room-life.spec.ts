import { expect, type Page, type WebSocketRoute } from "@playwright/test";
import { readLiveKitConfig } from "@viewparty/server/config";
import { createRoom, enter, newPerson, people, test } from "./app.ts";

const title = (page: Page) => page.getByRole("heading", { level: 1 });

test("everyone sees who comes and goes", async ({ browser, page }) => {
  const code = await createRoom();
  await enter(page, code, "Ana");
  await expect(people(page)).toContainText(["Ana (você)"]);

  const friend = await newPerson(browser);
  await enter(friend, code, "<img src=x>");
  await expect(people(page)).toHaveCount(2);
  await expect(people(page).getByText("Ana (você)")).toBeVisible();
  await expect(people(page).getByText("<img src=x>")).toBeVisible();
  await expect(people(friend).getByText("<img src=x> (você)")).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);

  await friend.getByRole("button", { name: "Sair" }).click();
  await expect(title(friend)).toHaveText("Você saiu da sala");
  await expect(people(page)).toHaveCount(1);

  await friend.getByRole("button", { name: "Entrar de novo" }).click();
  await expect(people(page)).toHaveCount(2);
});

test("reloading keeps the nickname and the only seat", async ({
  browser,
  page,
}) => {
  const code = await createRoom({ maxParticipants: 2 });
  await enter(page, code, "Ana");
  const friend = await newPerson(browser);
  await enter(friend, code, "Bia");
  await expect(people(friend)).toHaveCount(2);

  for (let round = 0; round < 4; round++) {
    await friend.reload();
    await expect(people(friend).getByText("Bia (você)")).toBeVisible();
    await expect(people(friend)).toHaveCount(2);
  }
  await expect(people(page)).toHaveCount(2);
  await expect(people(page).getByText("Bia")).toBeVisible();
});

test("a copy of the tab is another person", async ({ page }) => {
  const code = await createRoom();
  await enter(page, code, "Ana");
  await expect(people(page)).toHaveCount(1);

  // Like duplicating a tab, this copies its session.
  const opened = page.waitForEvent("popup");
  await page.evaluate(() => {
    window.open(location.href);
  });
  const copy = await opened;
  await copy.getByRole("button", { name: "Entrar" }).click();

  await expect(people(copy)).toHaveCount(2);
  await expect(people(page)).toHaveCount(2);
});

test("a short network failure recovers by itself", async ({
  browser,
  page,
}) => {
  const open: WebSocketRoute[] = [];
  let online = true;
  await page.routeWebSocket(/\/rtc/, (socket) => {
    if (online) {
      socket.connectToServer();
      open.push(socket);
    } else {
      socket.close();
    }
  });
  const code = await createRoom();
  await enter(page, code, "Ana");
  await expect(people(page)).toHaveCount(1);

  online = false;
  for (const socket of open) await socket.close();
  await expect(page.getByText("Reconectando…")).toBeVisible();

  online = true;
  await expect(page.getByText("Reconectando…")).toBeHidden({ timeout: 20_000 });
  await enter(await newPerson(browser), code, "Bia");
  await expect(people(page)).toHaveCount(2);
});

const EXPIRY_SECONDS = 4;

test("an empty room expires, and an old token does not bring it back", async ({
  page,
}) => {
  const code = await createRoom({ expirySeconds: EXPIRY_SECONDS });
  const answer = page.waitForResponse("**/participants");
  await enter(page, code, "Ana");
  const { url, token } = await (await answer).json();
  await expect(people(page)).toHaveCount(1);

  // Coming back in time keeps the room, even longer than the first deadline.
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForTimeout(EXPIRY_SECONDS * 500);
  await page.getByRole("button", { name: "Entrar de novo" }).click();
  await expect(people(page)).toHaveCount(1);
  await page.waitForTimeout(EXPIRY_SECONDS * 1500);
  expect((await page.request.get(`/api/rooms/${code}`)).status()).toBe(200);

  await page.getByRole("button", { name: "Sair" }).click();
  await expectToExpire(page, code);

  expect(url).toBe(readLiveKitConfig(process.env).url);
  const attempt = new URL("/rtc/validate", url.replace(/^ws/, "http"));
  attempt.searchParams.set("access_token", token);
  expect((await page.request.get(attempt.href)).status()).toBe(404);
  await page.goto(`/s/${code}`);
  await expect(title(page)).toHaveText("Esta sala não existe mais");
});

test("a room where nobody entered expires", async ({ page }) => {
  await expectToExpire(page, await createRoom({ expirySeconds: 2 }));
});

test("a room closes when its time is over, even with someone inside", async ({
  page,
}) => {
  const code = await createRoom({ maxSeconds: 6 });
  await enter(page, code, "Ana");
  await expect(people(page)).toHaveCount(1);
  await expect(page.getByText(/^Esta sala fecha às/)).toBeVisible();

  await expect(title(page)).toHaveText("O tempo desta sala acabou", {
    timeout: 30_000,
  });
  await page.goto(`/s/${code}`);
  await expect(title(page)).toHaveText("Esta sala não existe mais");
});

async function expectToExpire(page: Page, code: string) {
  await expect
    .poll(async () => (await page.request.get(`/api/rooms/${code}`)).status(), {
      timeout: 20_000,
    })
    .toBe(404);
}
