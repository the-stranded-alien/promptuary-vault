/** Shapes shared by the server loader and the client app. */

export type ItemKind = "markdown" | "reference";

export interface ItemMeta {
  /** `section/category/item`: the stable key for favourites, notes and links. */
  key: string;
  id: string;
  sectionId: string;
  categoryId: string;
  title: string;
  description: string;
  tags: string[];
  /** Only on the user's own entries. */
  collections?: string[];
  /** Path under resources/<section>/. */
  file: string;
  kind: ItemKind;
  /** `{{VARIABLE}}` names found in the content, in order of first use. */
  vars: string[];
  /** Approximate words in the content (for the "n min read" hint). */
  words: number;
  /** Date the entry was added (YYYY-MM-DD), when the config gives one. */
  added?: string;
}

export interface CategoryMeta {
  id: string;
  name: string;
  icon: string;
  items: ItemMeta[];
}

export interface SectionMeta {
  id: string;
  name: string;
  icon: string;
  description: string;
  primary: boolean;
  categories: CategoryMeta[];
}

/** One answer that fills the same gap in several entries. */
export interface BundleBlank { name: string; label: string; hint: string; long?: boolean; /** The blanks it fills. */ fills: string[] }
export interface BundleMeta {
  id: string;
  title: string;
  icon: string;
  description: string;
  blanks: BundleBlank[];
  steps: { key: string; when: string }[];
  /** Reference pages worth reading with it. */
  guides: string[];
}

export interface VaultIndex {
  sections: SectionMeta[];
  bundles: BundleMeta[];
}

/** One searchable record per item, served at /search-index.json. */
export interface SearchDoc {
  key: string;
  text: string;
}

/* ── Reference pages (resources/commands/**.json with "type": "reference") ── */

export interface CmdItem { cmd: string; desc: string; example?: string; badge?: string }
export interface ShortcutItem { keys: string[]; action: string; note?: string }
export interface TipItem { title: string; body: string; type?: "info" | "warning" | "good" | "bad" }
export interface StepItem { title: string; body: string }
export interface CardItem { title: string; subtitle?: string; body: string; badge?: string; badgeColor?: string }

export type RefSection =
  | { variant: "commands"; title: string; description?: string; items: CmdItem[] }
  | { variant: "shortcuts"; title: string; description?: string; items: ShortcutItem[] }
  | { variant: "code"; title: string; description?: string; language: string; code: string; note?: string }
  | { variant: "table"; title: string; description?: string; columns: string[]; rows: string[][]; /** The first column is words, not code. */ plain?: boolean }
  | { variant: "steps"; title: string; description?: string; items: StepItem[] }
  | { variant: "tips"; title: string; description?: string; items: TipItem[] }
  | { variant: "cards"; title: string; description?: string; items: CardItem[] }
  | { variant: "text"; title?: string; content: string };

export interface ReferenceData {
  type: "reference";
  intro?: string;
  /** The day someone last compared this page with its sources (YYYY-MM-DD). */
  checked?: string;
  sources?: { title: string; url: string }[];
  /** Keys of built-in entries that go well with this page. */
  related?: string[];
  sections: RefSection[];
}

export interface ItemContent {
  /** The raw file: Markdown, or the reference JSON rendered back to Markdown. */
  markdown: string;
  reference: ReferenceData | null;
}
