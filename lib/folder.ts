/** A real folder, through the browser's File System Access API (Chrome and Edge on a computer). */
import { DIRS, MAX_BYTES, MAX_FILES, META_FILE, sameBytes, type RawFile } from "./files";
import type { Folder } from "./sync";

type Dir = FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemHandle]>; queryPermission?(o: object): Promise<PermissionState>; requestPermission?(o: object): Promise<PermissionState> };
type Picker = (o: object) => Promise<FileSystemDirectoryHandle>;

export const canSync = () => typeof window !== "undefined" && "showDirectoryPicker" in window && Boolean(navigator.locks);
export const pickFolder = () => (window as unknown as { showDirectoryPicker: Picker }).showDirectoryPicker({ id: "ai-vault", mode: "readwrite", startIn: "documents" });

export async function permission(handle: FileSystemDirectoryHandle, ask = false): Promise<boolean> {
  const dir = handle as Dir, how = { mode: "readwrite" };
  if (!dir.queryPermission || (await dir.queryPermission(how)) === "granted") return true;
  return ask && (await dir.requestPermission!(how)) === "granted";
}

const MAX_ONE = 10_000_000;
const missing = (e: unknown) => (e as Error).name === "NotFoundError";
const split = (path: string) => { const parts = path.split("/"); return { dirs: parts.slice(0, -1), name: parts.at(-1)! }; };

export function openFolder(root: FileSystemDirectoryHandle): Folder {
  const seen = new Map<string, { at: number; size: number; bytes: Uint8Array }>(); // unchanged files aren't read again

  async function parent(path: string, create: boolean) {
    let dir = root;
    for (const part of split(path).dirs) dir = await dir.getDirectoryHandle(part, { create });
    return dir;
  }
  async function bytesOf(path: string): Promise<Uint8Array | null> {
    try {
      const file = await (await (await parent(path, false)).getFileHandle(split(path).name)).getFile();
      return new Uint8Array(await file.arrayBuffer());
    } catch (e) { if (missing(e)) return null; throw e; }
  }

  return {
    async read() {
      const out: RawFile[] = [];
      let total = 0;
      const add = async (path: string, handle: FileSystemFileHandle) => {
        const file = await handle.getFile().catch((e) => { if (missing(e)) return null; throw e; }); // gone a moment ago
        if (!file || file.size > MAX_ONE) return;
        total += file.size;
        if (out.length >= MAX_FILES || total > MAX_BYTES) throw new Error("This folder is too big to sync: up to 2,000 files and 50 MB.");
        let known = seen.get(path);
        if (!known || known.at !== file.lastModified || known.size !== file.size) {
          known = { at: file.lastModified, size: file.size, bytes: new Uint8Array(await file.arrayBuffer()) };
          seen.set(path, known);
        }
        out.push({ path, bytes: known.bytes });
      };
      const walk = async (dir: FileSystemDirectoryHandle, prefix: string, depth: number): Promise<void> => {
        for await (const [name, handle] of (dir as Dir).entries()) {
          if (name.startsWith(".") || name === "node_modules" || name === "__pycache__" || name.endsWith(".crswap")) continue;
          if (handle.kind === "file") await add(prefix + name, handle as FileSystemFileHandle);
          else if (depth < 8) await walk(handle as FileSystemDirectoryHandle, `${prefix}${name}/`, depth + 1);
        }
      };
      // Only the five folders and vault.json: anything else in there is none of our business
      for await (const [name, handle] of (root as Dir).entries()) {
        if (name === META_FILE && handle.kind === "file") await add(name, handle as FileSystemFileHandle);
        else if (handle.kind === "directory" && Object.values(DIRS).includes(name)) await walk(handle as FileSystemDirectoryHandle, `${name}/`, 1);
      }
      return out;
    },
    async write(path, bytes, expected) {
      const now = await bytesOf(path);
      if (expected ? !now || !sameBytes(now, expected) : now) return false;
      const file = await (await parent(path, true)).getFileHandle(split(path).name, { create: true });
      const out = await file.createWritable(); // a copy: the file changes only when it closes
      try { await out.write(Uint8Array.from(bytes)); await out.close(); } catch (e) { await out.abort().catch(() => {}); throw e; }
      seen.delete(path);
      return true;
    },
    async remove(path, expected) {
      const now = await bytesOf(path);
      if (!now) return true;
      if (!sameBytes(now, expected)) return false;
      await (await parent(path, false)).removeEntry(split(path).name);
      seen.delete(path);
      // A skill's folder goes too once it's empty. Without `recursive` the browser refuses when it isn't.
      const { dirs } = split(path);
      for (let n = dirs.length; n > 1; n--) {
        const up = await parent(dirs.slice(0, n).join("/"), false).catch(() => null);
        if (!up || !(await up.removeEntry(dirs[n - 1]).then(() => true, () => false))) break;
      }
      return true;
    },
  };
}
