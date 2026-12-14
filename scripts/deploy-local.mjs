import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: node scripts/deploy-local.mjs <plugin-slug> [target-plugins-dir]");
  process.exit(1);
}

function resolveDefaultPluginsDir() {
  if (process.env.RFM_PLUGINS_DIR?.trim()) {
    return process.env.RFM_PLUGINS_DIR.trim();
  }
  const platform = os.platform();
  if (platform === "win32") {
    const base = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(base, "rust-file-manager", "plugins");
  }
  if (platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "rust-file-manager", "plugins");
  }
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  return path.join(xdg, "rust-file-manager", "plugins");
}

const distDir = path.join(repoRoot, "plugins", slug, "dist");
const manifestPath = path.join(distDir, "plugin.json");
if (!fs.existsSync(manifestPath)) {
  console.error(`Missing built plugin at ${distDir}. Run npm run build:${slug} first.`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const pluginsRoot = process.argv[3] || resolveDefaultPluginsDir();
const targetDir = path.join(pluginsRoot, manifest.id);

fs.mkdirSync(pluginsRoot, { recursive: true });
fs.rmSync(targetDir, { recursive: true, force: true });
fs.cpSync(distDir, targetDir, { recursive: true });

console.log(`Deployed ${manifest.id} v${manifest.version} -> ${targetDir}`);
