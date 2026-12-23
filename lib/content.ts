/**
 * Build-time loader: reads config/resources.json and resources/**, validates
 * them, and produces the index (no content) plus per-item content.
 * Server only: it uses the file system.
 */
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import { validateBundles } from "./bundles";
import { ICON_NAMES, isReference, validateConfig, validateReference, type RawConfig } from "./schema";
import { referenceToMarkdown } from "./reference";
import { extractVars } from "./vars";
import type { BundleMeta, ItemContent, ItemMeta, SearchDoc, VaultIndex } from "./types";

const ROOT = process.cwd();

function readItemFile(sectionId: string, file: string): string {
  return fs.readFileSync(path.join(ROOT, "resources", sectionId, file), "utf-8");
}

interface Loaded {
  index: VaultIndex;
  content: Map<string, ItemContent>;
}

const load = cache((): Loaded => {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "resources.json"), "utf-8"));
  const errors = validateConfig(raw);
  const config = raw as RawConfig;
  const content = new Map<string, ItemContent>();

  const sections = errors.length ? [] : config.sections.map((s) => ({
    id: s.id,
    name: s.name,
    icon: s.icon,
    description: s.description,
    primary: Boolean(s.primary),
    categories: s.categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      items: c.items.map((it): ItemMeta => {
        const key = `${s.id}/${c.id}/${it.id}`;
        let text = "";
        try {
          text = readItemFile(s.id, it.file);
        } catch {
          errors.push(`${key}: file not found at resources/${s.id}/${it.file}`);
        }
        let reference = null;
        if (it.file.endsWith(".json") && text) {
          try {
            const parsed = JSON.parse(text);
            errors.push(...validateReference(parsed, key));
            if (isReference(parsed)) reference = parsed;
          } catch (e) {
            errors.push(`${key}: invalid JSON (${(e as Error).message})`);
          }
        }
        const markdown = reference ? referenceToMarkdown(it.title, reference) : text;
        content.set(key, { markdown, reference });
        return {
          key,
          id: it.id,
          sectionId: s.id,
          categoryId: c.id,
          title: it.title,
          description: it.description,
          tags: it.tags,
          file: it.file,
          kind: reference ? "reference" : "markdown",
          vars: reference ? [] : extractVars(markdown),
          words: markdown.split(/\s+/).filter(Boolean).length,
          ...(it.added ? { added: it.added } : {}),
        };
      }),
    })),
  }));

  for (const [key, c] of content) for (const r of c.reference?.related ?? []) if (!content.has(r)) errors.push(`${key}: "related" names an entry that doesn't exist (${r})`);

  const items = new Map(sections.flatMap((s) => s.categories.flatMap((c) => c.items.map((i) => [i.key, i] as const))));
  const packs = JSON.parse(fs.readFileSync(path.join(ROOT, "config", "bundles.json"), "utf-8"));
  if (!errors.length) errors.push(...validateBundles(packs, items, ICON_NAMES));

  if (errors.length) {
    throw new Error(`AI Vault content has ${errors.length} problem(s):\n  - ${errors.join("\n  - ")}`);
  }
  return { index: { sections, bundles: (packs as { bundles: BundleMeta[] }).bundles }, content };
});

export function getIndex(): VaultIndex {
  return load().index;
}

export function getItemContent(key: string): ItemContent | undefined {
  return load().content.get(key);
}

export function findItem(sectionId: string, categoryId: string, itemId: string) {
  const section = getIndex().sections.find((s) => s.id === sectionId);
  const category = section?.categories.find((c) => c.id === categoryId);
  const item = category?.items.find((i) => i.id === itemId);
  return section && category && item ? { section, category, item } : null;
}

/** Full text for the search box, lower-cased and squashed. */
export function getSearchDocs(): SearchDoc[] {
  const { index, content } = load();
  return index.sections.flatMap((s) =>
    s.categories.flatMap((c) =>
      c.items.map((i) => ({
        key: i.key,
        text: (content.get(i.key)?.markdown ?? "").toLowerCase().replace(/\s+/g, " ").slice(0, 20000),
      })),
    ),
  );
}
