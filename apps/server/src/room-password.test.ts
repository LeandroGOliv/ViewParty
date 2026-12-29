import { expect, it } from "vitest";
import { hashPassword, isPassword } from "./room-password.ts";

it("recognizes the password from its hash", async () => {
  const hash = await hashPassword("sofá");

  expect(await isPassword("sofá", hash)).toBe(true);
  expect(await isPassword("sofa", hash)).toBe(false);
  expect(await isPassword("", hash)).toBe(false);
});

it("never gives the same hash twice, so equal passwords do not show", async () => {
  expect(await hashPassword("sofá")).not.toBe(await hashPassword("sofá"));
});

it("refuses everything when the hash cannot be read", async () => {
  for (const hash of ["", "abc", "1.zz.zz"]) {
    expect(await isPassword("sofá", hash)).toBe(false);
  }
});
