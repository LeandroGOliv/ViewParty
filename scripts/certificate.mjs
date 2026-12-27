import { X509Certificate } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generate } from "selfsigned";

const DAYS = 90;

/**
 * An HTTPS certificate for one address of the local network. It is made again only
 * when the address changes or it expires, because phones have to trust it by hand.
 */
export async function prepareCertificate(folder, address) {
  const saved = read(folder);
  if (saved && isValid(saved.cert, address)) return saved;

  const period = {
    keyType: "ec",
    algorithm: "sha256",
    notBeforeDate: new Date(),
    notAfterDate: new Date(Date.now() + DAYS * 86_400_000),
  };
  const authority = await generate(
    [{ name: "commonName", value: "ViewParty development" }],
    {
      ...period,
      extensions: [
        { name: "basicConstraints", cA: true, critical: true },
        { name: "keyUsage", keyCertSign: true, critical: true },
      ],
    },
  );
  const site = await generate([{ name: "commonName", value: address }], {
    ...period,
    // Its key is not saved, so nobody can use the trust of the phone for other sites.
    ca: { key: authority.private, cert: authority.cert },
    extensions: [
      { name: "basicConstraints", cA: false, critical: true },
      { name: "keyUsage", digitalSignature: true, critical: true },
      { name: "extKeyUsage", serverAuth: true },
      { name: "subjectAltName", altNames: [{ type: 7, ip: address }] },
    ],
  });

  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "authority.crt"), authority.cert);
  writeFileSync(join(folder, "site.crt"), site.cert);
  writeFileSync(join(folder, "site.key"), site.private, { mode: 0o600 });
  return read(folder);
}

function read(folder) {
  try {
    const text = (name) => readFileSync(join(folder, name), "utf8");
    return {
      authority: text("authority.crt"),
      cert: text("site.crt"),
      key: text("site.key"),
    };
  } catch {
    return undefined;
  }
}

function isValid(cert, address) {
  const site = new X509Certificate(cert);
  return Boolean(site.checkIP(address)) && site.validToDate > new Date();
}
