/**
 * Bundles: a few entries for one job, in order, with blanks that are filled in once.
 * config/bundles.json lists them. Pure, so the build, the page and the tests share it.
 */
import type { Found, RawFile } from "./files";
import { toSkillMd } from "./formats";
import { kindOfSection } from "./mine";
import type { OwnData } from "./own";
import type { BundleBlank, BundleMeta, ItemMeta } from "./types";
import { extractVars, fillVars, varLabel } from "./vars";

export const BUNDLES = "bundles";
export const bundleHref = (id: string) => `/${BUNDLES}/${id}/`;
/** Where the answers are saved, beside the blanks of ordinary entries. */
export const bundleKey = (id: string) => `${BUNDLES}/${id}/blanks`;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Problems with config/bundles.json. Empty means it is valid. */
export function validateBundles(raw: unknown, items: Map<string, ItemMeta>, icons: readonly string[]): string[] {
  if (!isObj(raw) || !Array.isArray(raw.bundles)) return ["bundles: expected { \"bundles\": [...] }"];
  const errors: string[] = [], ids = new Set<string>();
  raw.bundles.forEach((b: unknown, n) => {
    const at = `bundles[${n}]${isObj(b) && isStr(b.id) ? ` (${b.id})` : ""}`;
    if (!isObj(b)) { errors.push(`${at}: expected an object`); return; }
    if (!isStr(b.id) || !SLUG.test(b.id) || ids.has(b.id)) errors.push(`${at}: "id" must be a lowercase slug used once`);
    ids.add(String(b.id));
    for (const k of ["title", "description"]) if (!isStr(b[k])) errors.push(`${at}: "${k}" is required`);
    if (!icons.includes(b.icon as string)) errors.push(`${at}: unknown icon "${String(b.icon)}"`);
    const steps = Array.isArray(b.steps) ? b.steps : [];
    if (steps.length < 2) errors.push(`${at}: needs at least two steps`);
    const names = new Set<string>(), used = new Set<string>();
    for (const s of steps) {
      const item = isObj(s) && isStr(s.key) ? items.get(s.key) : undefined;
      if (!item || !isStr(s.when)) { errors.push(`${at}: a step needs "when" and the key of an entry that exists (${isObj(s) ? String(s.key) : "?"})`); continue; }
      if (item.kind !== "markdown") errors.push(`${at}: ${item.key} is a reference page. List it under "guides"`);
      if (names.has(item.id)) errors.push(`${at}: two steps are called ${item.id}`);
      names.add(item.id);
      item.vars.forEach((v) => used.add(v));
    }
    if (!Array.isArray(b.blanks)) errors.push(`${at}: "blanks" must be a list`);
    const taken = new Set<string>();
    for (const x of Array.isArray(b.blanks) ? b.blanks : []) {
      if (!isObj(x) || !isStr(x.name) || !isStr(x.label) || !isStr(x.hint) || !Array.isArray(x.fills) || !x.fills.length) { errors.push(`${at}: a blank needs "name", "label", "hint" and "fills"`); continue; }
      for (const f of x.fills as string[]) {
        if (!used.has(f)) errors.push(`${at}: no step has the blank ${f}`);
        if (taken.has(f)) errors.push(`${at}: two blanks fill ${f}`);
        taken.add(f);
      }
    }
    for (const g of Array.isArray(b.guides) ? b.guides : []) if (!items.has(g as string)) errors.push(`${at}: "guides" names an entry that doesn't exist (${String(g)})`);
  });
  return errors;
}

/** The answers, under the names each entry uses. */
export function spread(blanks: BundleBlank[], values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(blanks.flatMap((b) => (values[b.name]?.trim() ? b.fills.map((f) => [f, values[b.name]]) : [])));
}

/** The blanks of one entry that the bundle doesn't ask for: things you only have when you get there. */
export const leftFor = (blanks: BundleBlank[], vars: string[]) => vars.filter((v) => !blanks.some((b) => b.fills.includes(v)));

export interface Step { item: ItemMeta; when: string; text: string }
const kindWord = (s: Step) => kindOfSection(s.item.sectionId);
const ASK = "Any name in capitals between double curly braces is a blank. Ask me for it before you start.";

/** One text to paste into a chat. */
export function copyAll(b: BundleMeta, steps: Step[], values: Record<string, string>): string {
  const filled = steps.map((s) => fillVars(s.text, values).trim());
  const open = filled.some((t) => extractVars(t).length);
  return [
    `# ${b.title}`,
    `Below are ${steps.length} sets of instructions for one job. Use one at a time, starting with step 1. After each step, show me the result and wait until I ask for the next one. Skip a step if I say so.${open ? ` ${ASK}` : ""}`,
    ...filled.map((t, i) => `<step number="${i + 1}" name="${steps[i].item.title}">\nWhen: ${steps[i].when}\n\n${t}\n</step>`),
  ].join("\n\n") + "\n";
}

/** Where each tool looks for skills inside a project. Checked against Tools → Compare Tools. */
export const LAYOUTS = [
  { id: "claude-code", name: "Claude Code", dir: ".claude/skills/", call: "/" },
  { id: "codex", name: "Codex", dir: ".agents/skills/", call: "$" },
  { id: "github-copilot", name: "GitHub Copilot", dir: ".agents/skills/", call: "/" },
  { id: "kiro", name: "Kiro", dir: ".kiro/skills/", call: "/" },
  { id: "antigravity", name: "Antigravity", dir: ".agents/skills/", call: "" },
  { id: "grok-editor", name: "Grok Build, editor", dir: ".agents/skills/", call: "/" },
  { id: "grok-terminal", name: "Grok Build, terminal", dir: ".grok/skills/", call: "/" },
  { id: "files", name: "Plain Markdown files", dir: "", call: "" },
] as const;
export type LayoutId = (typeof LAYOUTS)[number]["id"];

/** The files of a bundle, laid out for one tool. */
export function bundleFiles(b: BundleMeta, steps: Step[], values: Record<string, string>, tool: LayoutId): RawFile[] {
  const at = LAYOUTS.find((l) => l.id === tool)!;
  const enc = new TextEncoder();
  const files = steps.map((s, i) => {
    const text = fillVars(s.text, values).trim();
    const body = extractVars(text).length ? `${ASK}\n\n${text}` : text;
    if (!at.dir) return { path: `${b.id}/${String(i + 1).padStart(2, "0")}-${s.item.id}.md`, text: `${body}\n` };
    // A prompt is something you ask for. Claude Code can be told not to start it by itself
    const extra = tool === "claude-code" && kindWord(s) !== "skill" ? "disable-model-invocation: true" : "";
    return { path: `${at.dir}${s.item.id}/SKILL.md`, text: toSkillMd(s.item, body, extra) };
  });
  const how = at.dir
    ? `Unpack this ZIP in your project's folder. The skills go into \`${at.dir}\`, where ${at.name} looks for them. That folder may be hidden: on a Mac, press ⌘ Shift . in Finder to see it. If you already have a skill with the same name, compare them first.`
    : "Open a file, copy the text and paste it into your assistant.";
  const readme = [`# ${b.title}`, b.description + ".", how, "## Steps", steps.map((s, i) => `${i + 1}. **${s.item.title}**${at.dir ? ` (\`${at.call}${s.item.id}\`)` : ""}: ${s.when}`).join("\n"), `From Promptuary AI Vault: https://vault.promptuary.in${bundleHref(b.id)}`].join("\n\n");
  return [{ path: at.dir ? `how-to-use-${b.id}.md` : `${b.id}/00-how-to-use.md`, text: `${readme}\n` }, ...files].map((f) => ({ path: f.path, bytes: enc.encode(f.text) }));
}

/** The steps that aren't in the user's own entries yet, as copies for a collection with the bundle's name. */
export function missingFrom(b: BundleMeta, steps: Step[], own: Pick<OwnData, "entries">): Found[] {
  return steps.filter((s) => !own.entries.some((e) => e.from === s.item.key && e.collections.includes(b.title))).map((s) => ({
    source: s.item.key, kind: kindWord(s), title: s.item.title, description: s.item.description, body: s.text, tags: s.item.tags, collections: [b.title], extra: "", files: [], from: s.item.key,
  }));
}

export const blankLabels = (vars: string[]) => vars.map((v) => varLabel(v).toLowerCase()).join(", ");

/** Bundles that match every word of a search. */
export function searchBundles(bundles: BundleMeta[], query: string): BundleMeta[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? bundles.filter((b) => words.every((w) => `${b.title} ${b.description} bundle`.toLowerCase().includes(w))) : [];
}
