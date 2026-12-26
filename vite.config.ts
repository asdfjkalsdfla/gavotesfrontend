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
          includeDependenciesRecursively: false,
          groups: [
            {
              // Isolate MapLibre so app edits never bust its ~1.1 MB browser cache
              name: "vendor-maplibre",
              test: (id) => {
                const pkgPath = id.slice(id.lastIndexOf("node_modules/") + "node_modules/".length);
                return /^(?:maplibre-gl|@vis\.gl\/react-maplibre|react-map-gl)\//.test(pkgPath);
              },
              priority: 20,
            },
            {
              // Isolate core deck.gl runtime while keeping dynamic Arrow/SQL/GPU-device chunks lazy
              name: "vendor-deckgl",
              test: (id) => {
                const idx = id.lastIndexOf("node_modules/");
                if (idx === -1) return false;
                const pkgPath = id.slice(idx + "node_modules/".length);
                const isDeckFamily =
                  /^(?:@deck\.gl|@luma\.gl|@math\.gl|@loaders\.gl|mjolnir\.js|@vis\.gl\/react-fiber|react-reconciler|its-fine|probe\.gl)\//.test(pkgPath);
                if (!isDeckFamily) return false;
                // Keep deck.gl v10's dynamically imported GPU device & SQL/Arrow chunks separate and lazy
                return !/^(?:@math\.gl\/sql\/|@luma\.gl\/core\/dist\/(?:webgpu|webgl)\/|@deck\.gl\/core\/dist\/arrow\/)/.test(pkgPath);
              },
              priority: 10,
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
