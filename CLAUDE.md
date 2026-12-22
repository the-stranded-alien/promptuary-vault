# Promptuary AI Vault

Promptuary root rules apply (`../CLAUDE.md`, `../brand/BRAND.md`, `../docs/ENGINEERING.md`). Facet: **violet**.

- **Content** lives in `config/resources.json` + `resources/`. `lib/schema.ts` validates it; `lib/content.ts` loads it at build time (server only).
- **Routes:** `/`, `/favourites/`, `/[section]/`, `/[section]/[category]/`, `/[section]/[category]/[item]/` (all static). `/search-index.json` holds the full text for search, fetched on first use.
- **User data** (favourites, notes, variable values, recent, prefs) is in localStorage via `lib/store.ts` (`ai-vault-data`, `ai-vault-prefs`). Change its shape only with a `DATA_VERSION` bump and a tested `migrate()`.
- **Styles:** tokens only, in `app/globals.css` (`v-*` classes). `styles/promptuary.css` and `styles/tailwind-theme.css` are copies of `../brand/tokens/`; re-copy deliberately.
- **Icons:** import from `@/icons` only. Config icons render through `<NamedIcon name=… />`.
- **No native dialogs:** use `toast()` (with Undo) and `confirm()` from `useVault()`.
- **Releases:** bump `package.json` and `APP_VERSION` in `lib/releases.ts`, add a `RELEASES` entry (≤ 4 points) and a `CHANGELOG.md` entry. Update the shortcuts dialog for new shortcuts.
- **Verify:** `npm run check && npm run build && npm run test:browser` (axe in light, dark and both high contrast modes, 390px).
