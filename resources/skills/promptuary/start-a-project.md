## Ask first

What it does in one sentence, who uses it, where data lives, and where it will run. Suggest a stack that the person already knows. Don't choose something new for its own sake.

## Set up, in this order

1. The smallest project that runs. Commit it.
2. Lint, types, one real test and a production build, each with its own command.
3. The same checks on every push, before anything is deployed.
4. Design tokens: colours, type, spacing, light and dark. Then the page frame.
5. The first useful thing, end to end, even if it's plain.
6. Deploy it. A live address on day one finds problems early.

## Decide now, because it's hard later

- How saved data can change shape: give it a version number.
- Backup and export, if people store anything.
- Undo for deleting.
- Keyboard use and labels, from the first component.
- What happens offline.

## Write down

A short README: what it is, how to run it, how to deploy it. And an `AGENTS.md` or `CLAUDE.md` with the commands, the rules that aren't obvious, and what not to touch.

Leave out accounts, analytics and settings until someone needs them. List what you left out.
