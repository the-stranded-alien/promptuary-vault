/** Release notes shown in Settings → Versions. Newest first; at most 4 points each. */
export const APP_VERSION = "1.1.1";

export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const RELEASES: Release[] = [
  {
    version: "1.1.1",
    date: "2026-12-23",
    notes: ["A link to AI Vault or to one of its entries now shows a picture when you share it."],
  },
  {
    version: "1.1.0",
    date: "2026-12-23",
    notes: [
      "The whole vault opens without a connection after your first visit, and you can install it.",
      "Restoring a backup shows what’s inside first. Add it to what’s here, or replace it.",
      "Help, on the button at the top or with ?, answers questions and lists the shortcuts.",
      "AI Vault has its own logo, and tells you when a new version is ready.",
    ],
  },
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
