import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin, type ServerOptions } from "vite";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig(({ mode }) => {
  // Same variable and default as the server, so both sides agree on the port.
  const port = loadEnv(mode, rootDir, "PORT").PORT || "3000";

  const proxy = { "/api": `http://localhost:${port}` };
  // Set by scripts/phone.mjs.
  const phoneFolder = process.env.PHONE_FOLDER;

  return {
    plugins: [react(), ...(phoneFolder ? [offerAuthority(phoneFolder)] : [])],
    server: phoneFolder ? openToPhones(phoneFolder, proxy) : { proxy },
    test: {
      environment: "jsdom",
    },
  };
});

function openToPhones(
  folder: string,
  proxy: Record<string, string>,
): ServerOptions {
  return {
    host: true,
    strictPort: true,
    https: {
      cert: readFileSync(join(folder, "site.crt")),
      key: readFileSync(join(folder, "site.key")),
    },
    proxy: {
      ...proxy,
      // Only what browsers need. The administration of LiveKit stays out.
      "/livekit/rtc": {
        target: "ws://localhost:7880",
        ws: true,
        rewrite: (path) => path.replace("/livekit", ""),
      },
    },
  };
}

/** Lets a phone download what it has to trust. */
function offerAuthority(folder: string): Plugin {
  return {
    name: "offer-authority",
    configureServer({ middlewares }) {
      middlewares.use("/authority.crt", (_request, response) => {
        response.setHeader("Content-Type", "application/x-x509-ca-cert");
        response.end(readFileSync(join(folder, "authority.crt")));
      });
    },
  };
}
