## Steps

1. Read the project: `package.json` scripts, the Makefile, the build and test commands, and any `.claude/settings.json` that's there.
2. Sort the commands:
   - **allow:** only read, or can be repeated safely. Test, lint, type check, build, `git status`, `git diff`, `git log`.
   - **ask:** change something shared or hard to undo. `git push`, installing packages, database migrations, deploying.
   - **deny:** reading secrets such as `.env` files and keys, and deleting outside the project.
3. Write it as JSON for `.claude/settings.json`:

```json
{
  "permissions": {
    "allow": ["Bash(npm run test *)", "Bash(npm run lint)", "Bash(git diff *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)"]
  }
}
```

## Rules

- Use the project's real commands, not the ones in this example.
- Never allow a pattern that can run anything, such as `Bash(*)`, `Bash(npx *)` or `Bash(python *)`.
- Check that each script does only what its name says before you allow it.
- Rules compare the text of a command, so a deny rule is a safety net, not a wall. Say so when you explain it.
- Shared rules go in `.claude/settings.json`. Personal ones go in `.claude/settings.local.json`, which stays out of git.
- Keep the settings that are already there.

Explain each line in a few words, and wait for a yes before you write the file.
