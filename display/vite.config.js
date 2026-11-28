import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The display reads the catalog, examples and alert logic from the repo root.
  server: { port: 5173, fs: { allow: [".."] } },
});
