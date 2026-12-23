# Promptuary AI Vault

Promptuary root rules apply (`../CLAUDE.md`, `../brand/BRAND.md`, `../docs/ENGINEERING.md`). Facet: **violet**.

- **Content** lives in `config/resources.json` + `resources/`. `lib/schema.ts` validates it; `lib/content.ts` loads it at build time (server only).
- **Index:** `scripts/index.mjs` runs `lib/content.ts` before dev, build and tests, and writes `lib/index.generated.json` (not in git). `VaultProvider` imports it, so never pass the index as a prop: that puts a copy in every page. After changing content while `npm run dev` runs, use `npm run index`.
- **Tour:** stops are in `components/Tour.tsx` and point at `data-tour="…"` on Home and in the header.
- **Routes:** `/`, `/bundles/`, `/bundles/[bundle]/`, `/favourites/`, `/mine/`, `/mine/entry/?id=…` (`&edit=1`, `&new=<kind>`), `/[section]/`, `/[section]/[category]/`, `/[section]/[category]/[item]/` (all static). `/search-index.json` holds the full text for search, fetched on first use.
- **Browsing:** `components/Browser.tsx` holds search, filters and the card or list view for Home and every section.
- **Bundles** are in `config/bundles.json`: steps (entry keys, in order), blanks that fill several entries at once (`fills`), and guides. `lib/bundles.ts` checks them at build time and makes the copy, the ZIP for each tool (`LAYOUTS`) and the copies for Yours. Answers are saved under `bundles/<id>/blanks`, so a bundle's id never changes.
- **New entries** are tried in a real assistant before they go in, and hold no paths or names from our own projects. `added` is the day they arrived.
- **Tools** is the section with id `commands` (the id is in saved favourites and links, so it stays). Each tool is a category whose first item is `guide`, with the same parts in the same order (`tests/content.test.ts` checks them). `related` lists entries to use with it.
- **Tool guides** (`resources/commands/*/`) need `sources` and a `checked` date. Check facts against those sources, not from memory.
- **User data** (favourites, notes, variable values, recent, prefs) is in localStorage via `lib/store.ts` (`ai-vault-data`, `ai-vault-prefs`, and small values `ai-vault-last-version`, `ai-vault-last-backup`, `ai-vault-backup-asked`, `ai-vault-tour`; what can't be read is set aside in `ai-vault-data-unreadable`). These names never change. Every write starts from what is stored now, so two tabs don't overwrite each other. Change its shape only with a `DATA_VERSION` bump and a tested `migrate()`.
- **The user's own entries** are in IndexedDB `ai-vault` (stores `entries`, `files`, `versions`; permanent names). `lib/own.ts` has the shapes, checks and merging; `lib/ownDb.ts` is the only file that touches the database. Save with `saveEntry(next, base)`, which refuses when another tab saved first. Favourites and notes point at them as `mine/entry/<id>`. The backup file has its own `BACKUP_VERSION`; every older one must still open.
- **Showing them:** `lib/mine.ts` turns them into a section like the built-in ones. Link to any entry with `hrefOf(key)`, never by hand. The editor saves through `lib/saver.ts`, which also keeps `ai-vault-draft-<id>` for text the database hasn't confirmed.
- **As files:** `lib/files.ts` is the only place that turns entries into files and back (import, export and the synced folder). Front matter it doesn't know stays in `extra`, word for word. Scripts are shown, never run.
- **Folder sync:** `lib/sync.ts` decides (no browser code, tested with a folder in memory), `lib/folder.ts` touches files, `lib/folderStore.ts` says when. IndexedDB `ai-vault-folder` (store `kv`: `handle`, `base`) remembers both sides after each sync. It never deletes by itself, and every write and delete first checks that the file still holds what was read.
- **Styles:** tokens only, in `app/globals.css` (`v-*` classes). `styles/promptuary.css` and `styles/tailwind-theme.css` are copies of `../brand/tokens/`; re-copy deliberately.
- **Icons:** import from `@/icons` only. Config icons render through `<NamedIcon name=… />`.
- **No native dialogs:** use `toast()` (with Undo) and `confirm()` from `useVault()`.
- **Releases:** bump `package.json` and `APP_VERSION` in `lib/releases.ts`, add a `RELEASES` entry (≤ 4 points) and a `CHANGELOG.md` entry. Update `components/HelpDialog.tsx` in the same commit when a feature or shortcut changes.
- **Shell:** `Notices.tsx` (update, backup reminder, unreadable data), `WhatsNew.tsx`, `SettingsDialog.tsx`, `HelpDialog.tsx`. Messages are drawn inside the top open dialog (`useTopDialog` in `ui.tsx`).
- **Offline:** `worker/sw.js` is the source; `scripts/offline.mjs` fills in the file lists after `next build`. The shell is kept at once, every page in the background. `scripts/keep-previous-assets.mjs` keeps the last build's files on each deploy.
- **Logo:** `public/favicon.svg` and the PNG icons are copies from `../brand/logos`. Never edit them here.
- **Verify:** `npm run check && npm run build && npm run test:browser` (axe in light, dark and both high contrast modes, 390px).
