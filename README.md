# Promptuary AI Vault

Prompts, skills, commands, workflows and evals for Claude Code, Codex and any LLM. Search, fill in the blanks, copy.
Part of [Promptuary](https://promptuary.in), the unified hub for AI skills, knowledge, and dev tools.

Runs in your browser. Favourites, notes and filled-in variables are saved on your device; nothing is uploaded.

## What it does

- **Search everything** with ⌘K / Ctrl+K: titles, tags, categories and the full text of every entry.
- **Browse and filter** each section by category and tag.
- **Fill in the blanks:** `{{VARIABLES}}` in a prompt become fields; values are remembered per entry.
- **Copy** as filled-in Markdown, as a `SKILL.md`, or as a Claude Code slash command; download `.md`; open in Claude or ChatGPT.
- **Favourites and personal notes**, kept in this browser, with backup and restore in Settings → Storage.
- Light, dark and high contrast themes, keyboard shortcuts (`?`), a link for every entry, a Help dialog, and the whole vault offline after the first visit.

## Adding content

1. Put the file in `resources/<section>/<category>/<id>.md` (or a `.json` reference page, see `lib/types.ts` → `ReferenceData`).
2. Add an entry to `config/resources.json`: `id` (lowercase slug), `title`, `description`, `file`, `tags`, and optionally `added` (`YYYY-MM-DD`).
3. Use `{{UPPER_SNAKE_CASE}}` for blanks the reader fills in.
4. Run `npm test`. It validates the config, checks every file exists and every reference file parses. The build fails with the same messages.

Category and section `icon` values come from `ICON_NAMES` in `lib/schema.ts`.

## Develop

```bash
npm install
npm run dev            # http://localhost:3000
npm run check          # lint, types, unit tests (incl. content validation)
npm run build          # static export to out/
npm run test:browser   # Playwright in real Chrome + axe, against out/ (build first)
npm run preview        # serve out/ on http://127.0.0.1:4320
```

Stack: Next.js (App Router, static export), Tailwind v4 with the Promptuary tokens (`styles/`), IconPark icons via `icons.tsx`, Inter and JetBrains Mono self-hosted by `next/font`.

Deploys to GitHub Pages from `main` after lint, tests, build and browser tests pass. Domain: `public/CNAME`.
