# Changelog

## 2.0.0 (2026-12-24)

- A tour with five stops, offered once on Home to new visitors, and always in Help and the command palette. `ai-vault-tour` remembers the answer.
- The library index is one shared file (`lib/index.generated.json`, made by `scripts/index.mjs`) instead of a copy in every page. The site went from 85 MB to 24 MB, and Home from 158 KB to 72 KB.
- Esc and Tab keep working in a dialog after the button just pressed is disabled or goes away, such as Sync now.
- Checked: data saved by a real 1.1.1 opens unchanged in this version, and new pages open offline.

## 1.10.0 (2026-12-24)

- Bundles (`/bundles/`): ten sets of entries for a job, in order. Shared blanks are filled in once. Copy all, copy one step, Add to Yours (a collection, with Undo), or download a ZIP laid out for Claude Code, Codex, GitHub Copilot, Kiro, Antigravity or Grok Build. They are on Home, in the sidebar and in search.
- 63 new entries, 171 in all: 33 prompts (including a new Research category), 24 skills (new Writing, Data and From Promptuary categories), 4 workflows and 2 evals. Each one was run on a small sample project, and the ones that were unclear were reworded and run again.
- An entry says which bundles it is part of.

## 1.9.0 (2026-12-24)

- New guides for Kiro, Grok Build (called Cursor until 30 November 2026), GitHub Copilot, and Gemini with Antigravity (which replaced Gemini CLI for personal accounts). Search still finds them by their old names.
- Compare Tools: "Which tool for what", and "Where each tool keeps your files".
- The tests warn when a guide was last checked more than 90 days ago, and fail at 180 days.

## 1.8.0 (2026-12-23)

- The Commands section is now called Tools. Its address (`/commands/`) and every entry's address are unchanged, so favourites, notes and links still work.
- New guides for Claude, Claude Duet, Claude Code, ChatGPT and Codex, written from the official pages, with sources and the day they were checked. ChatGPT keyboard shortcuts too.
- Reference pages can have numbered steps, tables of plain words, and `related` entries (the build checks that they exist).
- Make it mine on a guide or technique now makes a prompt, not a slash command.

## 1.7.0 (2026-12-23)

- Sync to a folder, both ways: `prompts/`, `skills/<name>/SKILL.md`, `commands/`, `workflows/`, `evals/` and `vault.json`. Favourites too. Chrome and Edge on a computer.
- When both sides changed: Keep mine, Use the other or Keep both. When something is gone on one side, it asks. A file that changed after it was read is never written over.
- Front matter that AI Vault doesn't use is kept word for word, also in commands and prompts.

## 1.6.0 (2026-12-23)

- Import: pasted text, Markdown files, skill folders and ZIP files, also by dropping them. A preview shows duplicates and scripts before anything is saved. Undo takes an import back.
- Export: one entry, a collection or everything, as Markdown files in a ZIP with a `vault.json` that keeps titles, tags and collections.
- A skill's other files can be seen, added, downloaded and removed.

## 1.5.0 (2026-12-23)

- Your own entries: an editor with live preview, blanks, tags, collections and front matter for skills and commands. It saves as you type.
- Make it mine, Duplicate, version history with a comparison, and delete with Undo.
- They appear in search, the sidebar, Home, favourites and ⌘K, marked Yours.
- The same entry edited in two tabs: Keep mine, Use the other or Keep both. Unsaved text survives a closed page (`ai-vault-draft-<id>`).

## 1.4.0 (2026-12-23)

- Storage for your own entries, skill files and version history, in IndexedDB `ai-vault`. Existing `ai-vault-*` data is untouched.
- Backups (format 2) include them. Every older backup still restores.

## 1.3.0 (2026-12-23)

- Home is a workspace: search and filters, recent, favourites, then the library. The tall welcome panel is gone.
- Sidebar: filter entries, fold sections, hide it on wide screens. All remembered.
- Cards or list, and filters for favourites, notes, blanks and tags, kept in the address.
- Entry page: the actions stay at the top, and at the bottom on phones. New Split view.
- New values in `ai-vault-prefs`: `layout`, `sidebar`, `navOpen`, and `view: "split"`. Favourites, notes and blanks are stored as before.

## 1.2.0 (2026-12-23)

- All 21 Claude Code and Codex guides rewritten from the official docs, with sources and the day they were checked. Skills and prompting techniques corrected too.
- Tests: data and backups from 1.1.1 open with nothing lost; retired options can't come back; JSON examples must be valid.

## 1.1.1 (2026-12-23)

- Shared links show a picture (`share.png`, drawn by `brand/share/build.mjs` in the hub's repo). Added `sitemap.xml` and `robots.txt`.

## 1.1.0 (2026-12-23)

- The whole vault opens offline after one visit; install from Settings → App; a message when a new version is ready.
- Restore shows what is inside a backup, then adds to what is here or replaces it. Delete everything, with Undo. A backup reminder once a month.
- Help with search and shortcuts, What's new after an update, and the family's Settings and header. On phones the theme is under More.
- Own logo and home screen icons. The tab says AI Vault.
- Fixed: two tabs could overwrite each other's changes; saved data that couldn't be read was replaced by an empty list.

## 1.0.0 (2026-12-22)

AI Vault joins Promptuary.

- New design on the Promptuary brand: violet facet, light, dark and high contrast themes, IconPark icons, Inter and JetBrains Mono served from this site.
- Search everything with ⌘K, including full text; filter sections by category and tag.
- Favourites, personal notes and filled-in variables saved on your device, with backup, restore and undo.
- A page and link for every entry; copy as Markdown, SKILL.md or slash command; open in Claude or ChatGPT; works offline.
- Content is validated in tests and at build time; browser tests check accessibility in every theme.
