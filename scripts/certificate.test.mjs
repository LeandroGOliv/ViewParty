import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { prepareCertificate } from "./certificate.mjs";

const folder = mkdtempSync(join(tmpdir(), "viewparty-certificate-"));
after(() => rmSync(folder, { recursive: true, force: true }));

test("the certificate is for one address, and a phone can trust who signed it", async () => {
  const { cert, authority } = await prepareCertificate(folder, [
    "192.168.0.10",
  ]);
  const site = new X509Certificate(cert);
  const signer = new X509Certificate(authority);

  assert.equal(site.checkIP("192.168.0.10"), "192.168.0.10");
  assert.equal(site.checkIP("192.168.0.11"), undefined);
  assert.equal(site.ca, false);
  assert.equal(signer.ca, true);
  assert.ok(site.verify(signer.publicKey));
  // Phones refuse the ones that last too long.
  const days = (site.validToDate - site.validFromDate) / 86_400_000;
  assert.ok(days <= 398);
  // Nobody can sign anything else with an authority that the phone trusts.
  assert.deepEqual(readdirSync(folder).sort(), [
    "authority.crt",
    "site.crt",
    "site.key",
  ]);
});

test("it is kept while the address is the same, so the phone trusts it once", async () => {
  const first = await prepareCertificate(folder, ["192.168.0.10"]);
  const second = await prepareCertificate(folder, ["192.168.0.10"]);
  const other = await prepareCertificate(folder, ["192.168.0.11"]);

  assert.deepEqual(second, first);
  assert.notEqual(other.authority, first.authority);
});

test("one certificate covers all the names of the production setup", async () => {
  const names = ["viewparty.localhost", "turn.viewparty.localhost"];
  const { cert } = await prepareCertificate(folder, names);
  const site = new X509Certificate(cert);

  for (const name of names) assert.equal(site.checkHost(name), name);
  assert.equal((await prepareCertificate(folder, names)).cert, cert);
});
