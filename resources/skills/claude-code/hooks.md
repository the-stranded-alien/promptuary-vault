# Hooks Configuration Skill (Claude Code)

Configure hooks to automate tasks that run before or after Claude Code's tool calls.

## What Hooks Do

Hooks are shell commands that fire automatically at specific lifecycle events. They run outside Claude — in your shell — so they execute even when the agent is in the middle of a task.

## Hook Events

| Event | Fires When | Common Use |
|-------|-----------|-----------|
| `PreToolUse` | Before any tool call. Can block it | Block risky commands |
| `PostToolUse` | After a tool call succeeds | Run a linter or formatter |
| `Stop` | When Claude finishes. Can send it back to work | Make sure checks pass |
| `Notification` | When Claude Code notifies you | Desktop alert, sound |

## Configuration

Add to `.claude/settings.json` (project) or `~/.claude/settings.json` (global):

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "npm run lint --silent"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "osascript -e 'display notification \"Claude finished\" with title \"Claude Code\"'"
          }
        ]
      }
    ]
  }
}
```

## How a Hook Gets Its Data

Details arrive as JSON on standard input, not in environment variables. Read them with `jq`:

```json
{ "tool_name": "Edit", "tool_input": { "file_path": "/work/app/src/users.ts" } }
```

`${CLAUDE_PROJECT_DIR}` is available for paths to your own scripts.

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Fine, carry on |
| `2` | Block. What you print to stderr is given to Claude as the reason |
| Other | An error, but the action still goes ahead |

## Recipes

Each one is a full `hooks` block for `settings.json`.

### Lint each file Claude edits
```json
{
  "hooks": {
    "PostToolUse": [{
      "matcher": "Edit|Write",
      "hooks": [{ "type": "command", "command": "jq -r '.tool_input.file_path' | xargs -I{} npx eslint --fix {}" }]
    }]
  }
}
```

### Don't finish while types are broken
```json
{
  "hooks": {
    "Stop": [{
      "hooks": [{ "type": "command", "command": "npx tsc --noEmit 1>&2 || exit 2" }]
    }]
  }
}
```

### Block `rm -rf`
```json
{
  "hooks": {
    "PreToolUse": [{
      "matcher": "Bash",
      "hooks": [{ "type": "command", "command": "jq -r '.tool_input.command' | grep -q 'rm -rf' && { echo 'rm -rf is not allowed' >&2; exit 2; } || exit 0" }]
    }]
  }
}
```

### Keep a log of tool calls
```json
{
  "hooks": {
    "PostToolUse": [{
      "hooks": [{ "type": "command", "command": "jq -r '.tool_name' >> ~/.claude/tool-log.txt" }]
    }]
  }
}
```

## Before You Rely on One

- Hooks run with your permissions. Read a hook before you copy it.
- Run `/hooks` to see which ones are in use.

Reference: https://code.claude.com/docs/en/hooks
