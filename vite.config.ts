/// <reference types="vitest/config" />
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
// import { visualizer } from "rollup-plugin-visualizer";

const countiesBB = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "./src/data/VotesMapCountiesBB.json"), "utf8")) as Record<string, number[]>;
const countyNames = Object.keys(countiesBB)
  .filter((name) => name !== "STATE")
  .sort();

const prerenderPages = [
  { path: "/", sitemap: { priority: 1.0, changefreq: "weekly" as const } },
  { path: "/maps", sitemap: { exclude: true } },
  { path: "/table", sitemap: { priority: 0.9, changefreq: "weekly" as const } },
  { path: "/scatter", sitemap: { priority: 0.8, changefreq: "weekly" as const } },
  { path: "/counties", sitemap: { priority: 0.9, changefreq: "weekly" as const } },
  ...countyNames.flatMap((county) => {
    const encoded = encodeURIComponent(county);
    return [
      { path: `/counties/${encoded}/maps`, sitemap: { priority: 0.7, changefreq: "monthly" as const } },
      { path: `/counties/${encoded}/table`, sitemap: { priority: 0.6, changefreq: "monthly" as const } },
      { path: `/counties/${encoded}/scatter`, sitemap: { priority: 0.5, changefreq: "monthly" as const } },
    ];
  }),
  { path: "/precincts/match", sitemap: { exclude: true } },
  {
    path: "/maps?shell=1",
    prerender: {
      outputPath: "/_shell.html",
      headers: { "X-TSS_SHELL": "true" },
    },
    sitemap: { exclude: true },
  },
];

export default defineConfig(({ command, isPreview }) => ({
  plugins: [
    tanstackStart({
      pages: prerenderPages,
      prerender: {
        enabled: true,
        autoSubfolderIndex: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        concurrency: 16,
        failOnError: true,
        onSuccess: ({ page }) => {
          // Prerender decodes paths for disk filenames (matching S3 keys), but sitemap XML
          // <loc> entries must be RFC 3986 percent-encoded (e.g. BEN HILL -> BEN%20HILL).
          const encodedPath = page.path
            .split("/")
            .map((segment) => encodeURIComponent(segment))
            .join("/");
          if (encodedPath !== page.path) {
            return { ...page, path: encodedPath };
          }
          return undefined;
        },
      },
      sitemap: {
        enabled: true,
        host: "https://georgiavotesvisual.com",
      },
    }),
    react({ compiler: true }),
    tailwindcss(),
    ...(command === "serve" && !isPreview ? [basicSsl()] : []),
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
}));
