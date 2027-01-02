import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { validateBuildSha } from "./preview-metadata.js";

export default defineConfig({
  plugins: [react()],
  define: {
    __SYLZEI_BUILD_SHA__: JSON.stringify(validateBuildSha(process.env.VERCEL ? process.env.VERCEL_GIT_COMMIT_SHA : process.env.SYLZEI_BUILD_SHA)),
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: [".vercel.run"],
  },
  build: {
    sourcemap: false,
    target: "es2022",
  },
});
