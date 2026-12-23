/** Ways to take an entry out of the vault. */
import type { ItemMeta } from "./types";

export const SITE_URL = "https://vault.promptuary.in";
/** For link previews. A page that sets its own openGraph replaces all of it, so it spreads this first. */
export const OG = { siteName: "Promptuary AI Vault", type: "website" as const, images: [{ url: "/share.png", width: 1200, height: 630, alt: "Promptuary AI Vault: logo and address" }] };

export function itemPath(item: Pick<ItemMeta, "key">): string {
  return `/${item.key}/`;
}

/** A YAML string on one line. JSON strings are valid YAML. */
const quote = (s: string) => JSON.stringify(s.replace(/\s+/g, " ").trim());
const lines = (extra: string) => (extra.trim() ? `${extra.trim()}\n` : "");

/** A Claude Code / Agent Skills SKILL.md: YAML front matter plus the body. */
export function toSkillMd(item: Pick<ItemMeta, "id" | "description">, body: string, extra = ""): string {
  return `---\nname: ${item.id}\ndescription: ${quote(item.description)}\n${lines(extra)}---\n\n${body.trim()}\n`;
}

/** A Claude Code custom slash command (.claude/commands/<id>.md). */
export function toSlashCommand(item: Pick<ItemMeta, "description">, body: string, extra = ""): string {
  return `---\ndescription: ${quote(item.description)}\n${lines(extra)}---\n\n${body.trim()}\n`;
}

/** Chat apps accept a starting message in the address. Long prompts are cut to stay within URL limits. */
const MAX_URL_TEXT = 6000;

export function chatUrl(app: "claude" | "chatgpt", text: string): { url: string; truncated: boolean } {
  const truncated = text.length > MAX_URL_TEXT;
  const q = encodeURIComponent(truncated ? text.slice(0, MAX_URL_TEXT) : text);
  const base = app === "claude" ? "https://claude.ai/new?q=" : "https://chatgpt.com/?q=";
  return { url: base + q, truncated };
}

export const downloadText = (filename: string, text: string, type = "text/markdown") => downloadBlob(filename, new Blob([text], { type: `${type};charset=utf-8` }));

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and some embedded views: fall back to a hidden textarea.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function readingTime(words: number): string {
  const min = Math.max(1, Math.round(words / 220));
  return `${min} min read`;
}
