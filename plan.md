# AI Vault: from a small library to your own AI toolbox, in 10 phases

**Today (1.1.1):** 96 built-in entries that nobody can add to. Favourites, notes and filled-in blanks stay in the browser. The only guides are for Claude Code and Codex, and parts are wrong.
**At the end (2.0):** a richer built-in library, your own entries beside it, a real folder on your computer, and a guide for each major AI tool.
Each phase leaves the app working and is its own release. No accounts, no server, no uploads.

1. **Correct what's there, and add a safety net.** Check all 26 Commands entries and the Claude Code and Codex skills against official docs. Already found: Codex pages teach `--approval-mode` and `codex-1` (the docs now list `--ask-for-approval` and `--sandbox`), and a Claude Code page says `#file` loads a file (it's `@file`). Add tests that data saved by 1.1.1 always opens.
2. **UI: a workspace, not a landing page.** Replace the tall hero with a compact start: search, New, Import, recent, favourites. Take the filterable, folding sidebar from PDF and the toolbar and split view from Markdown. Add list and grid views, better filters, an entry page with its actions always in reach, and a proper phone layout.
3. **Storage for your own work.** A new IndexedDB database for entries, skill files and versions. Today's `ai-vault-*` keys stay as they are. Backups include the new data, and old backups still restore. Changes show in other open tabs.
4. **Create your own.** Prompts, skills, commands, workflows and evals, in an editor with live preview, `{{BLANKS}}`, tags and collections. "Make it mine" copies a built-in entry to edit. Version history, and Undo for deletes. Yours appear in search and ⌘K, marked "Yours".
5. **Bring and take.** Import by paste, `.md` file, skill folder (`SKILL.md` plus its files) or ZIP, with a preview and a duplicate check. Imported scripts are shown, never run. Export one entry, a collection or everything.
6. **Sync to a folder.** Choose a folder and your vault lives there as plain files: `prompts/`, `skills/<name>/SKILL.md`, `commands/`, and `vault.json` for favourites, notes and blanks. Built on Markdown's `folderSync.js`.
   - Works both ways: edits made in the folder come back. If both sides changed: Keep mine, Use the other, or Keep both. Sync never deletes a file just because it's missing in the app.
   - Limits: Chrome and Edge on a computer only, and only while AI Vault is open. Safari, Firefox and phones get ZIP instead.
7. **Tool guides, part 1: Claude (chat, Code, Duet) and ChatGPT and Codex.** A new Tools section, one home per tool: start here, set-up, daily habits, master tips, shortcuts and commands, common mistakes, official links, and matching Vault entries. Today's Claude Code and Codex pages move in, and their old links keep working.
8. **Tool guides, part 2: Kiro, Cursor, GitHub Copilot, Gemini.** Same layout, plus a "which tool for what" page and a table of where each tool keeps its instructions, skills and commands. Every page shows its sources and a "Checked on" date, and a test flags pages older than 90 days.
9. **Ready-made bundles.** About 10 packs for a job, such as Ship a feature, Review code, Research and write, Learn a codebase, and Set up Claude Code. Fill shared blanks once, then copy it all, add it to your vault, or download it laid out for your tool. Fill the thin areas (writing, data, research) and add our `promptuary-*` skills: about 60 new entries, each tried before it goes in.
10. **Finish and release 2.0.** First-run tour, Help, offline copy of the new pages, speed, and accessibility in every theme, including 320px wide. Test with real 1.1.1 data and a real folder, then update the hub page, `PLAN.md` and the family skill.

**Main risks:** losing data during sync (so phase 3 and its tests come first), and guides going stale (so sources and dates are required).
**Left out:** running prompts on models (that's the Prompt Lab idea), accounts, cloud sync, a public marketplace.

**Decided (2026-12-23, first choices, change any time):**
- The folder holds only your entries and favourites.
- Part 2 tools: Kiro, Cursor, GitHub Copilot, Gemini.
- Restyle now, within the current family look.
- Push each phase to main when its checks pass. Phases 8 to 10 started again on 2026-12-24.

## Progress

- [x] Phase 1 (1.2.0, live 2026-12-23)
- [x] Phase 2 (1.3.0, live 2026-12-23). New and Import buttons arrive with phases 4 and 5
- [x] Phase 3 (1.4.0, 2026-12-23)
- [x] Phase 4 (1.5.0, 2026-12-23)
- [x] Phase 5 (1.6.0, 2026-12-23)
- [x] Phase 6 (1.7.0, 2026-12-23)
- [x] Phase 7 (1.8.0, live 2026-12-23). The section keeps its old address, `/commands/`, so saved links and favourites still work
- [x] Phase 8 (1.9.0, 2026-12-24). Cursor is now called Grok Build, and Antigravity replaced Gemini CLI, so the guides use those names
- [x] Phase 9 (1.10.0, 2026-12-24). 10 bundles and 63 new entries, 171 in all
- [x] Phase 10 (2.0.0, 2026-12-24). Tour, smaller pages, upgrade from a real 1.1.1 checked

## Where to pick up

All ten phases are done.

**Still to check:**
- Folder sync with a real folder chosen in Chrome's own window. A script can't click Chrome's permission prompt, so a person has to try it once: Settings, Storage, Choose a folder. So far it's tested with a folder in memory and Chrome's private file system.
- On 2027-01-15 OpenAI ends support for Intel Macs, and ChatGPT's combined Chat and Work is still rolling out. Read those guides again when it has.
