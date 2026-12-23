/** Takes the user's own entries out of the app as files. */
import { entryText, placeEntries, toFiles } from "./files";
import { downloadBlob, downloadText } from "./formats";
import { slug } from "./mine";
import { ownKey, type OwnEntry } from "./own";
import { readFiles, readOwn } from "./ownDb";
import { localDate } from "./store";
import { makeZip } from "./zip";

/** One entry: a Markdown file, or a ZIP for a skill that has other files. */
export async function exportOne(entry: OwnEntry): Promise<string> {
  const files = entry.kind === "skill" ? await readFiles(entry.id) : [];
  const name = slug(entry.title);
  if (!files.length) {
    const file = entry.kind === "skill" ? "SKILL.md" : `${name}.md`;
    downloadText(file, entryText(entry, name));
    return file;
  }
  const [placed] = placeEntries({ entries: [entry], files });
  const out = [{ path: placed.path, bytes: new TextEncoder().encode(placed.text) }, ...placed.files].map((f) => ({ ...f, path: f.path.slice("skills/".length) }));
  downloadBlob(`${name}.zip`, await makeZip(out));
  return `${name}.zip`;
}

/** All entries, or one collection. Returns how many. */
export async function exportMany(favourites: string[], collection?: string): Promise<number> {
  const own = await readOwn();
  const entries = collection ? own.entries.filter((e) => e.collections.includes(collection)) : own.entries;
  const ids = new Set(entries.map((e) => e.id)), keys = new Set(entries.map((e) => ownKey(e.id)));
  const files = toFiles({ entries, files: own.files.filter((f) => ids.has(f.entryId)) }, favourites.filter((k) => !collection || keys.has(k)));
  downloadBlob(`ai-vault-${collection ? slug(collection) : "entries"}-${localDate(new Date())}.zip`, await makeZip(files));
  return entries.length;
}
