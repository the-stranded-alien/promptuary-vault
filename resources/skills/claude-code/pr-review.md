# PR Review Skill (Claude Code)

Use `/code-review` to check a change for bugs before anyone else sees it. `/review` is another name for it.

## How It Works

Claude Code reviews the diff in a fresh context that hasn't seen your conversation, and reports what it finds.

## Trigger

```bash
/code-review                # the current diff
/code-review high           # look harder: low, medium, high, xhigh or max
/code-review 123            # a pull request
/code-review main           # a branch, or a path
/code-review --fix          # apply the fixes afterwards
/code-review --comment      # post the findings on the pull request
```

It looks for bugs. For clean-ups use `/simplify`, and for security use `/security-review`.

## Your Own Checklist

Want more than bugs? Ask Claude to review the diff against these layers:

### Layer 1 — Correctness
- Does the code do what the PR claims?
- Edge cases and boundary conditions covered?
- Are there logical errors or race conditions?

### Layer 2 — Security
- New attack surface introduced?
- Input validation present?
- Secrets or credentials exposed?
- Auth/authz implications checked?

### Layer 3 — Performance
- N+1 queries introduced?
- Inefficient algorithms in hot paths?
- Missing caching for expensive operations?

### Layer 4 — Tests
- New behaviour covered by tests?
- Meaningful assertions, not just coverage?

### Layer 5 — Style & Maintainability
- Follows project conventions?
- Readable names and structure?
- Unnecessary complexity?

## Output Format

```
### Summary
[2–3 sentence overall assessment]

### Must Fix
- [ ] [issue + location + suggested fix]

### Should Fix
- [ ] [non-blocking improvement]

### Nits
- [ ] [minor style suggestion]

### Praise
- [what was done well]
```

## Tips

- Run `/code-review` before you ask a person, and fix the obvious issues first
- Put lasting review rules in `CLAUDE.md`, so every review follows them
- Combine with `/security-review` for security-sensitive changes
