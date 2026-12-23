/** Release notes shown in Settings → Versions. Newest first; at most 4 points each. */
export const APP_VERSION = "2.0.0";

export interface Release {
  version: string;
  date: string;
  notes: string[];
}

export const RELEASES: Release[] = [
  {
    version: "2.0.0",
    date: "2026-12-24",
    notes: [
      "Your own AI toolbox: a library of 171 entries, your own beside it, ready-made bundles and a guide for each major tool.",
      "A short tour of the main parts. Take it from Home or Help.",
      "Pages are less than half the size, so AI Vault opens faster and its offline copy takes much less space.",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-12-24",
    notes: [
      "Bundles: ten sets of entries for a job, such as Ship a feature, Research and write or Set up Claude Code.",
      "Fill in the blanks once for a whole bundle, then copy it all, add it to Yours, or download it for your tool.",
      "63 new entries. Writing, research and data have grown the most, and each one was tried before it went in.",
      "From Promptuary: the skills we use to build these apps, rewritten so they work in any project.",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-12-24",
    notes: [
      "New guides for Kiro, GitHub Copilot, Gemini and Grok Build, which is the new name for Cursor.",
      "Which tool for what: match a job to the assistant or coding tool that suits it.",
      "Where each tool keeps your files: instructions, skills, commands and hooks, side by side.",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-12-23",
    notes: [
      "Commands is now Tools, with a guide each for Claude, Claude Duet, Claude Code, ChatGPT and Codex.",
      "Every guide has first steps, set-up, daily habits, master tips, shortcuts and common mistakes.",
      "Each one links to its official sources and to entries here that go well with it.",
      "The Claude Code and Codex pages are in the same place, so your links, favourites and notes still work.",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-12-23",
    notes: [
      "Sync your entries to a folder on your computer, as Markdown files. Choose one in Settings, under Storage.",
      "Changes go both ways: edit in AI Vault or in your own editor.",
      "It asks when both sides changed, and before it deletes anything.",
      "Works in Chrome and Edge on a computer. Other browsers can export the same files as a ZIP.",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-12-23",
    notes: [
      "Import prompts, skills and commands: paste them, choose files, or drop a folder or a ZIP.",
      "See what was found before it’s saved, with what you already have and any scripts pointed out.",
      "Export one entry, a collection or everything as Markdown files.",
      "Skills keep their other files. Open a skill of yours to see, add or remove them.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-12-23",
    notes: [
      "Write your own prompts, skills, commands, workflows and evals. Choose New, or press N.",
      "Make it mine copies any built-in entry, so you can change it.",
      "Yours keeps them together, with tags and collections. Search finds them too.",
      "Version history keeps the last 30 versions, and deleting has Undo.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-23",
    notes: [
      "AI Vault can now store entries of your own on this device. The editor for writing them comes next.",
      "Backups will include them, and every backup you already have still restores.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-23",
    notes: [
      "Home starts with search, your recent entries and your favourites.",
      "The sidebar has a filter, folds each section, and can be hidden.",
      "See entries as cards or as a list, and filter by favourites, notes, blanks and tags.",
      "Copy is always in reach on an entry, and Split shows the source beside the preview.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-23",
    notes: [
      "The Claude Code and Codex guides are rewritten from the official docs. Several commands and settings were out of date.",
      "Each guide lists its sources and the day it was checked.",
    ],
  },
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
