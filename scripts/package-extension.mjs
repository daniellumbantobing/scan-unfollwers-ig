import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const JSZip = require("../web/node_modules/jszip");

const rawOrigin = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
let parsedOrigin;
try {
  parsedOrigin = new URL(rawOrigin);
} catch {
  console.error("URL dashboard tidak valid. Contoh: node scripts/package-extension.mjs https://ig-tracer.vercel.app");
  process.exit(1);
}

const origin = parsedOrigin.origin;
const dashboardImportUrl = `${origin}/import?from=extension`;
const originPattern = `${origin}/*`;

const rootDir = process.cwd();
const extDir = path.join(rootDir, "extension");
const distDir = path.join(rootDir, "dist");
const outPath = path.join(distDir, "ig-unfollower-tracer-extension.zip");

const INSTALL_GUIDE = `IG Unfollower & Relationship Tracer — Panduan Instalasi (30 Detik)
==================================================================

1. Ekstrak file ZIP ini ke folder permanen di komputer Anda (misal: Documents\\ig-tracer-extension).
2. Buka Google Chrome atau Microsoft Edge, ketik di address bar:
   - Chrome: chrome://extensions
   - Edge:   edge://extensions
3. Aktifkan "Developer mode" (Mode pengembang) di pojok kanan atas.
4. Klik tombol "Load unpacked" (Muat yang belum dibuka paketnya), lalu pilih folder hasil ekstrak tadi.
5. Buka https://www.instagram.com (dalam keadaan login), klik ikon extension, pilih mode "Safe", lalu klik "Mulai Scan".
6. Setelah selesai, klik "Buka Dashboard" untuk langsung membuka laporan di:
   ${origin}

Catatan:
- Extension ini 100% read-only dan tidak pernah meminta password Instagram Anda.
- Semua data diproses dan disimpan lokal di browser Anda.
`;

function collectFiles(dir, base = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files = [];
  for (const entry of entries) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(collectFiles(full, rel));
    } else {
      files.push({ rel, full });
    }
  }
  return files;
}

async function main() {
  const zip = new JSZip();
  const files = collectFiles(extDir);

  for (const { rel, full } of files) {
    if (rel === "manifest.json") {
      const manifest = JSON.parse(fs.readFileSync(full, "utf8"));
      if (!manifest.host_permissions.includes(originPattern)) {
        manifest.host_permissions.push(originPattern);
      }
      const bridgeScript = manifest.content_scripts.find((cs) =>
        cs.js?.includes("dashboard-bridge.js")
      );
      if (bridgeScript && !bridgeScript.matches.includes(originPattern)) {
        bridgeScript.matches.push(originPattern);
      }
      zip.file(rel, JSON.stringify(manifest, null, 2));
    } else if (rel === "background.js") {
      let content = fs.readFileSync(full, "utf8");
      content = content.replace(
        /const DEFAULT_DASHBOARD_URL = "[^"]+";/,
        `const DEFAULT_DASHBOARD_URL = "${dashboardImportUrl}";`
      );
      zip.file(rel, content);
    } else {
      zip.file(rel, fs.readFileSync(full));
    }
  }

  zip.file("CARA-INSTALL.txt", INSTALL_GUIDE);

  fs.mkdirSync(distDir, { recursive: true });
  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  fs.writeFileSync(outPath, buffer);
  console.log(`Packed extension -> ${outPath}`);
  console.log(`Dashboard URL    -> ${dashboardImportUrl}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
