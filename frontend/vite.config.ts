import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const apiBaseUrl = env["VITE_API_BASE_URL"];

  if (mode === "production" && (!apiBaseUrl || !apiBaseUrl.startsWith("https://"))) {
    throw new Error("Production builds require VITE_API_BASE_URL to be an HTTPS URL.");
  }

  return {
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      tanstackStart({
        server: { entry: "server" },
        spa: {
          enabled: true,
          maskPath: "/",
          prerender: {
            outputPath: "/index",
          },
        },
      }),
      react(),
      tailwindcss(),
    ],
  };
});
