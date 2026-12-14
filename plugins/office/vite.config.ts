import { defineConfig } from "vite";
import fs from "node:fs";
import path from "node:path";

function copyManifestPlugin() {
  return {
    name: "copy-plugin-manifest",
    closeBundle() {
      const src = path.resolve(__dirname, "plugin.json");
      const dst = path.resolve(__dirname, "dist", "plugin.json");
      fs.copyFileSync(src, dst);
    },
  };
}

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  plugins: [copyManifestPlugin()],
});
