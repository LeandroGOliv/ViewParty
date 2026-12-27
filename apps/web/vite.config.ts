import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const rootDir = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig(({ mode }) => {
  // Same variable and default as the server, so both sides agree on the port.
  const port = loadEnv(mode, rootDir, "PORT").PORT || "3000";

  return {
    plugins: [react()],
    server: {
      proxy: { "/api": `http://localhost:${port}` },
    },
    test: {
      environment: "jsdom",
    },
  };
});
