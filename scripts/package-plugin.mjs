import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: node scripts/package-plugin.mjs <plugin-slug>");
  process.exit(1);
}

const pluginDir = path.join(repoRoot, "plugins", slug);
const distDir = path.join(pluginDir, "dist");
const manifestPath = path.join(distDir, "plugin.json");
const pkgPath = path.join(pluginDir, "package.json");

if (!fs.existsSync(manifestPath)) {
  console.error(`Missing built manifest: ${manifestPath}. Run build first.`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

if (manifest.version !== pkg.version) {
  console.error(
    `Version mismatch: plugin.json (${manifest.version}) != package.json (${pkg.version})`
  );
  process.exit(1);
}

const expectedTagVersion = process.env.EXPECTED_TAG_VERSION;
if (expectedTagVersion && manifest.version !== expectedTagVersion) {
  console.error(
    `Version mismatch: plugin.json (${manifest.version}) != tag version (${expectedTagVersion})`
  );
  process.exit(1);
}

function collectFiles(dir, base = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, base));
    } else if (entry.isFile()) {
      const rel = path.relative(base, full).replace(/\\/g, "/");
      results.push({ full, rel });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

const files = collectFiles(distDir);
const zip = new JSZip();
let rawBytes = 0;

for (const file of files) {
  const data = fs.readFileSync(file.full);
  rawBytes += data.byteLength;
  zip.file(`${manifest.id}/${file.rel}`, data);
}

const releaseDir = path.join(repoRoot, "release-dist");
fs.mkdirSync(releaseDir, { recursive: true });

const zipName = `rfm-plugin-${slug}_${manifest.version}.zip`;
const zipPath = path.join(releaseDir, zipName);
const zipBuffer = await zip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
  compressionOptions: { level: 9 },
});

fs.writeFileSync(zipPath, zipBuffer);

const sha256 = crypto.createHash("sha256").update(zipBuffer).digest("hex");
const sumsPath = path.join(releaseDir, "SHA256SUMS.txt");
fs.writeFileSync(sumsPath, `${sha256}  ${zipName}\n`, "utf8");

const fmtKb = (b) => `${(b / 1024).toFixed(1)} KiB`;
console.log(
  `Packaged ${zipName}: unpacked=${fmtKb(rawBytes)}, zip=${fmtKb(zipBuffer.byteLength)}, sha256=${sha256}`
);
