## Steps

1. Ask for one real example: what they typed, what they wanted, and what had to be corrected.
2. Name it after the job: a verb and a thing, in lowercase with hyphens. `check-links`, not `helper`.
3. Write the description. It decides when the skill starts, so say what it does **and** when to use it, with the words that people really type.
4. Write the steps. Say what the agent can't work out alone, and leave out what it already knows.
5. Put long reference material in separate files beside it, and say when to read each one.
6. Try it on the example, in a new session. Then try a request that should **not** start it.

## Layout

```markdown
---
name: check-links
description: Finds broken links in Markdown files. Use when someone asks to check links or before publishing docs.
---

## Steps
1. …

## Rules
- …

## What to give back
…
```

## Check

- Under 500 lines. One job.
- Each step can be done and checked.
- It says what to do when something is missing or fails.
- No passwords, names of people or paths from one computer.
- Actions that are hard to undo ask first.
