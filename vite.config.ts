import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => ({
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 3000,
  },
  // Keep the framework cacheable across site updates. Bundle the small
  // components commonly used together without pulling them into every page.
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                {
                  name: "framework",
                  test: /[\\/]node_modules[\\/](react|react-dom|scheduler|@tanstack[\\/](react-router|router-core|history))[\\/]/,
                  priority: 2,
                },
                { name: "site", test: /[\\/]src[\\/]routeTree\.gen\.ts$/, priority: 1 },
                { name: "creator-logo", test: /[\\/]components[\\/]creator-name\.tsx$/ },
                { name: "catalog-controls", test: /[\\/]components[\\/](info-tip|source-link|search-field)\.tsx$/ },
              ],
            },
          },
        },
      },
    },
  },
  // Names this build, so the render cache never serves a page of the previous one.
  define: {
    __BENCHSIFT_BUILD__: JSON.stringify(Date.now().toString(36)),
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      preset: "node-server",
      compressPublicAssets: command === "build" ? { gzip: true, brotli: true } : false,
      plugins: ["./server/plugins/logging.ts", "./server/plugins/warm-benchmarks.ts"],
      handlers: [{ route: "/mascot/play/:file", handler: "./server/mascot-audio.ts" }],
      routeRules: {
        "/**": { headers: {
          "Strict-Transport-Security": "max-age=15552000; includeSubDomains",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        } },
        "/logos/**": { headers: { "Cache-Control": "public, max-age=86400" } },
        "/fonts/**": { headers: { "Cache-Control": "public, max-age=86400" } },
      },
    }),
    // React's Vite plugin must come after TanStack Start's plugin.
    viteReact(),
  ],
}));
