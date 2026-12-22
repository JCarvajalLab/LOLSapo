import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { pluginCsp } from "./scripts/csp.mjs";

/** Genera 404.html y tft/index.html para soportar rutas limpias en GitHub Pages sin 404. */
function pluginRutasSpa() {
  let outDir = "dist";
  return {
    name: "lolsapo-rutas-spa",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = resolve(outDir, "index.html");
      copyFileSync(index, resolve(outDir, "404.html"));
      const dirTft = resolve(outDir, "tft");
      mkdirSync(dirTft, { recursive: true });
      copyFileSync(index, resolve(dirTft, "index.html"));
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/LOLSapo/" : "/",
  // pluginCsp agrega la Content Security Policy solo en el build.
  plugins: [react(), tailwindcss(), pluginCsp(), pluginRutasSpa()],
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["./src/test/setup.js"],
    css: false,
  },
}));
