import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

const root = path.resolve(__dirname, "..");
const shim = (f: string) => path.resolve(__dirname, "shims", f);

export default defineConfig({
  root: __dirname,
  plugins: [react(), viteSingleFile()],
  resolve: {
    alias: [
      { find: /^next\/link$/, replacement: shim("next-link.tsx") },
      { find: /^next\/navigation$/, replacement: shim("next-navigation.ts") },
      { find: /^next\/server$/, replacement: shim("next-server.ts") },
      { find: /^node:crypto$/, replacement: shim("node-crypto.ts") },
      { find: /^@\//, replacement: `${root}/` },
    ],
  },
  define: {
    "process.env": JSON.stringify({ NODE_ENV: "production", NEXT_PUBLIC_ZC_STATIC: "1" }),
  },
  css: { postcss: root },
  build: { outDir: path.resolve(root, "dist-static"), emptyOutDir: true, chunkSizeWarningLimit: 5000 },
});
