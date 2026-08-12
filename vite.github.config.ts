import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/liar-game/",
  plugins: [react()],
  build: { outDir: "gh-dist", emptyOutDir: true },
});
