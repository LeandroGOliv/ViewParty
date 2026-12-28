import { expect } from "@playwright/test";
import { newPerson, test } from "./app.ts";

test.describe("the people of a test", () => {
  // The second one needs the browser of the first.
  test.describe.configure({ mode: "serial" });

  test("come in", async ({ browser }) => {
    await newPerson(browser);
    expect(browser.contexts()).toHaveLength(1);
  });

  test("are gone in the next one", async ({ browser }) => {
    expect(browser.contexts()).toHaveLength(0);
  });
});
