/// <reference types="vitest/config" />
import path from "path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
// import { visualizer } from "rollup-plugin-visualizer";

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react({ compiler: true }),
    tailwindcss(),
    basicSsl(),
    // visualizer({
    //   template: "treemap", // or sunburst
    //   open: true,
    //   gzipSize: true,
    //   brotliSize: true,
    //   filename: "buildAnalysis.html", // will be saved in project's root
    // }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  optimizeDeps: {
    // maplibre-gl resolves its worker via `import.meta.url` relative to its own dist
    // folder at runtime; pre-bundling it moves that URL into .vite/deps and the
    // sibling maplibre-gl-worker.mjs never gets copied there, causing a 404.
    // exclude: ["maplibre-gl"],
  },
  server: {
    open: "/",
    port: 3000,
    cors: { origin: ["https://localhost", "https://basemaps.cartocdn.com"] },
  },
  build: {
    outDir: "build",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              // Isolate React core runtime (including scheduler) so it stays cached across all routes
              // and never creates a circular chunk dependency with react-reconciler
              name: "vendor-react",
              test: (id) => {
                const idx = id.lastIndexOf("node_modules/");
                return idx !== -1 && /^(?:react|react-dom|scheduler)\//.test(id.slice(idx + "node_modules/".length));
              },
              priority: 30,
            },
            {
              // Isolate MapLibre (self-contained leaf bundle) so app edits never bust its ~1.1 MB cache
              name: "vendor-maplibre",
              test: (id) => {
                const idx = id.lastIndexOf("node_modules/");
                return idx !== -1 && /^(?:maplibre-gl|@vis\.gl\/react-maplibre|react-map-gl)\//.test(id.slice(idx + "node_modules/".length));
              },
              priority: 20,
            },
          ],
        },
      },
    },
  },
  test: {
    // pool: "vmForks",
    base: "https://georgiavotesvisual.com/",
    globals: true,
    exclude: ["**/node_modules/**", "**/dist/**"],
    setupFiles: ["./src/setupTests.js"],
    testTimeout: 20000,
    // alias: [{ find: /^@deck.gl\/layers$/, replacement: "@deck.gl/layers/dist/esm" }],
  },
});
