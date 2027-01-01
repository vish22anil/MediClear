import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { devApi } from "./server/devApi.js";

export default defineConfig(({ mode }) => {
  // Lets the local server code read .env. Nothing here is put in the website.
  const { GEMINI_API_KEY, GEMINI_MODEL } = loadEnv(mode, process.cwd(), "GEMINI_");
  if (GEMINI_API_KEY) process.env.GEMINI_API_KEY ??= GEMINI_API_KEY;
  if (GEMINI_MODEL) process.env.GEMINI_MODEL ??= GEMINI_MODEL;

  return {
    plugins: [react(), devApi()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
