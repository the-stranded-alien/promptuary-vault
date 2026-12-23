// GitHub Pages replaces the whole site on every deploy, so a tab opened before it can't load code
// it hasn't needed yet (exports, layouts, icon packs). Before uploading, copy the live build's files
// into out/. Only one build back is kept: asset-manifest.json lists just the new build's files.
// Usage: node scripts/keep-previous-assets.mjs [siteUrl]   (after `npm run build`)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const site = (process.argv[2] ?? `https://${readFileSync("out/CNAME", "utf8").trim()}`).replace(/\/$/, "");
const get = async (url) => {
  const response = await fetch(url, { headers: { "Cache-Control": "no-cache" } });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return Buffer.from(await response.arrayBuffer());
};

// Builds from before asset-manifest.json: follow the references from the page through the JavaScript.
async function crawl() {
  const find = (text) => (text.match(/static\/[\w./~-]+\.(?:js|css|woff2)/g) ?? []).map((file) => `_next/${file}`);
  const seen = new Set();
  let queue = [...new Set(find(String(await get(`${site}/`))))];
  while (queue.length) {
    const batch = queue.splice(0, 8);
    batch.forEach((file) => seen.add(file));
    const found = await Promise.all(batch.filter((file) => file.endsWith(".js")).map((file) => get(`${site}/${file}`).then((body) => find(String(body))).catch(() => [])));
    queue = [...new Set([...queue, ...found.flat()])].filter((file) => !seen.has(file));
  }
  return { build: "crawled", assets: [...seen] };
}

let previous;
try { previous = JSON.parse(String(await get(`${site}/asset-manifest.json`))); }
catch {
  try { previous = await crawl(); }
  catch (error) { console.log(`Could not read the live site (${error.message}): nothing to keep.`); process.exit(0); }
}
const missing = (previous.assets ?? []).filter((file) => /^_next\/static\/[\w./~-]+$/.test(file) && !file.includes("..") && !existsSync(join("out", file)));
let kept = 0;
const queue = [...missing];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let file = queue.shift(); file; file = queue.shift()) {
    try {
      const body = await get(`${site}/${file}`);
      mkdirSync(dirname(join("out", file)), { recursive: true });
      writeFileSync(join("out", file), body);
      kept += 1;
    } catch (error) { console.warn(`Skipped ${file}: ${error.message}`); }
  }
}));
console.log(`Kept ${kept} of ${missing.length} files from the previous build (${previous.build ?? "unknown"}).`);
