// Writes lib/index.generated.json: titles, tags, blanks and bundles, without the texts. Every page needs
// it, so it is one file the browser keeps instead of a copy inside each page. Runs before dev, build and tests.
import { existsSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

// lib/content.ts is written for Next.js: no file endings, and a marker that keeps it out of the browser
registerHooks({
  resolve(name, context, next) {
    if (name === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (name.startsWith("./") && !/\.\w+$/.test(name)) {
      const url = new URL(`${name}.ts`, context.parentURL);
      if (existsSync(url)) return next(url.href, context);
    }
    return next(name, context);
  },
});
const { getIndex } = await import("../lib/content.ts");
const text = JSON.stringify(getIndex());
writeFileSync(new URL("../lib/index.generated.json", import.meta.url), text);
console.log(`Index: ${Math.round(text.length / 1024)} KB`);
