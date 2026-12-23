## Steps

1. Read `git diff --staged`. If nothing is staged, show `git status` and ask what to include.
2. Read the last ten messages with `git log --oneline -10` and follow the same style.
3. If the changes do two unrelated things, suggest two commits.
4. Look for things that shouldn't be there: keys, passwords, `.env` files, debug output, large files. Stop and say so if you find any.

## The message

```
Verb first, what changes, under 70 characters

Why it was needed, if the first line doesn't make it clear.
Anything a reader must know: a new setting, a step to run.
```

- “Fix the total when a discount is empty”, not “Fixed bug” or “Update cart.ts”.
- Say why, not how. The changes show how.

Show the message and wait for a yes before you commit. Never push unless you're asked.
