import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * The UI is built as static files the Worker serves under `/app` - hence `base`, and an output
 * folder ending in `app` so a file's path on disk is its path in the address.
 */
export default defineConfig({
  base: "/app/",
  build: {
    emptyOutDir: true,
    outDir: "../../dist/client/app",
    // React and Radix change far less often than the screens, so they go in chunks of their own
    // that a browser keeps across releases. Swagger UI is in no group: it stays its own chunk,
    // fetched only by the API page.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: "radix", test: /node_modules[\\/](radix-ui|@radix-ui|@floating-ui)[\\/]/ }
          ]
        }
      }
    }
  },
  plugins: [react(), tailwindcss()],
  // `@/` is `src/ui/`, the alias the shadcn components are written against.
  resolve: { alias: { "@": import.meta.dirname } },
  root: import.meta.dirname,
  // `pnpm dev:ui` beside `pnpm dev`: the pages come from Vite, the API from the local Worker.
  server: { proxy: { "/api": "http://127.0.0.1:8787" } }
});
