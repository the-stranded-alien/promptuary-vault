/** Reading and writing ZIP files. The library loads only when it is needed. */
import { MAX_BYTES, MAX_FILES, type RawFile } from "./files";

export const TOO_BIG = "That’s more than AI Vault can take at once: up to 2,000 files and 50 MB. Import a smaller folder.";

export async function readZip(bytes: Uint8Array): Promise<RawFile[]> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(bytes).catch(() => { throw new Error("This ZIP file can’t be opened. It may be damaged or have a password."); });
  const files = Object.values(zip.files).filter((f) => !f.dir);
  // The size a ZIP says it unpacks to, checked before unpacking it
  const said = files.reduce((n, f) => n + ((f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0);
  if (files.length > MAX_FILES || said > MAX_BYTES) throw new Error(TOO_BIG);
  const out: RawFile[] = [];
  let total = 0;
  for (const f of files) {
    const data = await f.async("uint8array");
    total += data.length;
    if (total > MAX_BYTES) throw new Error(TOO_BIG);
    out.push({ path: f.name, bytes: data });
  }
  return out;
}

export async function makeZip(files: RawFile[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const f of files) zip.file(f.path, f.bytes);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
