import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the built display works from any server path.
  base: "./",
  // The display reads the catalog, examples and alert logic from the repo root.
  server: { port: 5173, fs: { allow: [".."] } },
});
