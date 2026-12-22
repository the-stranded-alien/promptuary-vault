/** Release notes shown in Settings → Versions. Newest first; at most 4 points each. */
export const APP_VERSION = "1.0.0";

export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const RELEASES: Release[] = [
  {
    version: "1.0.0",
    date: "2026-12-22",
    notes: [
      "AI Vault is now part of Promptuary: new look, light, dark and high contrast themes, and IconPark icons.",
      "Search everything with ⌘K, including the full text of every entry, and filter any section by category and tag.",
      "Favourites, personal notes and filled-in variables are saved on your device. Back them up from Settings → Storage.",
      "Every entry has its own link, and you can copy it as Markdown, as a SKILL.md or slash command, or open it in Claude or ChatGPT.",
    ],
  },
];
