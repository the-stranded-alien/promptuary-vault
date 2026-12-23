/** Turns what someone chose, dropped or picked as a folder into plain files. */
import { MAX_BYTES, MAX_FILES, type RawFile } from "./files";
import { TOO_BIG, readZip } from "./zip";

export async function readChosen(list: { path: string; file: File }[]): Promise<RawFile[]> {
  if (list.length > MAX_FILES || list.reduce((n, f) => n + f.file.size, 0) > MAX_BYTES) throw new Error(TOO_BIG);
  const out: RawFile[] = [];
  for (const { path, file } of list) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.(zip|skill)$/i.test(file.name)) out.push(...(await readZip(bytes)));
    else out.push({ path, bytes });
  }
  if (out.length > MAX_FILES || out.reduce((n, f) => n + f.bytes.length, 0) > MAX_BYTES) throw new Error(TOO_BIG);
  return out;
}

export const fromInput = (files: FileList) => [...files].map((file) => ({ path: file.webkitRelativePath || file.name, file }));

/** Call it right in the drop event: the browser empties the list afterwards. */
export function fromDrop(data: DataTransfer): Promise<{ path: string; file: File }[]> {
  const entries = [...data.items].filter((i) => i.kind === "file").map((i) => i.webkitGetAsEntry?.() ?? null);
  const plain = [...data.files].map((file) => ({ path: file.name, file }));
  if (!entries.some((e) => e?.isDirectory)) return Promise.resolve(plain);
  const out: { path: string; file: File }[] = [];
  const walk = async (e: FileSystemEntry): Promise<void> => {
    if (out.length > MAX_FILES || /^(\.git|node_modules)$/.test(e.name)) return;
    if (e.isFile) { out.push({ path: e.fullPath.replace(/^\//, ""), file: await new Promise<File>((ok, no) => (e as FileSystemFileEntry).file(ok, no)) }); return; }
    const reader = (e as FileSystemDirectoryEntry).createReader();
    for (;;) { // it hands over at most 100 at a time
      const some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
      if (!some.length) return;
      for (const x of some) await walk(x);
    }
  };
  return Promise.all(entries.map((e) => (e ? walk(e) : undefined))).then(() => out);
}
