// Runs after `next build`: writes out/sw.js with the list of files and pages to keep offline.
// The cache names hold a hash of every file, so each deploy gets new caches.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const all = readdirSync("out", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replace(/^out\//, "/")).sort();
const files = all.filter((f) => /^\/(index\.html|manifest\.webmanifest|favicon\.svg|icon-192\.png|search-index\.json|_next\/static\/.+)$/.test(f));
const pages = all.filter((f) => f.endsWith("/index.html") && f !== "/index.html" && !/^\/(404|_not-found)\//.test(f));
if (!files.includes("/index.html") || !pages.length) throw new Error("out/ is incomplete. Run next build first.");
const hash = createHash("sha256");
for (const f of [...files, ...pages]) hash.update(f).update(readFileSync(`out${f}`));
const id = hash.digest("hex").slice(0, 12);
const url = (f) => f.replace(/index\.html$/, "");
const worker = readFileSync("worker/sw.js", "utf8").replace("__BUILD_ID__", id)
  .replace('["__FILES__"]', JSON.stringify(files.map(url))).replace('["__PAGES__"]', JSON.stringify(pages.map(url)));
if (/__BUILD_ID__|__FILES__|__PAGES__/.test(worker)) throw new Error("worker/sw.js has changed: its placeholders weren't filled in.");
writeFileSync("out/sw.js", worker);
// For scripts/keep-previous-assets.mjs, on the next deploy
writeFileSync("out/asset-manifest.json", JSON.stringify({ build: id, assets: files.filter((f) => f.startsWith("/_next/")).map((f) => f.slice(1)) }));
console.log(`Offline copy ${id}: ${files.length} files, then ${pages.length} pages`);
