# MCP Server Patterns (Claude Code)

Connect Model Context Protocol (MCP) servers to give Claude Code access to external tools and data.

## What MCP Does

MCP lets Claude Code call tools served by external processes — databases, APIs, file systems, and custom services. Claude discovers available tools at startup and can call them during any task.

## Adding an MCP Server

From the command line:

```bash
# A remote server
claude mcp add --transport http notion https://mcp.notion.com/mcp

# A program on your machine: options first, then the name, then the command after --
claude mcp add --env API_KEY=your-key --transport stdio my-server -- npx -y some-mcp-package
```

To share servers with your team, commit a `.mcp.json` at the root of the project:

```json
{
  "mcpServers": {
    "api-server": {
      "type": "http",
      "url": "https://api.example.com/mcp",
      "headers": { "Authorization": "Bearer ${API_KEY}" }
    }
  }
}
```

`${API_KEY}` is read from each person's environment, so the key is never committed. Servers are not read from `settings.json`.

## Examples

### GitHub
```bash
claude mcp add --transport http github https://api.githubcopilot.com/mcp/ \
  --header "Authorization: Bearer YOUR_GITHUB_PAT"
```

### A database, with a read-only user
```bash
claude mcp add --transport stdio db -- npx -y @bytebase/dbhub \
  --dsn "postgresql://readonly:pass@localhost:5432/app"
```

Only add servers you trust: what a server returns can try to steer Claude.

## Scope Control

Restrict which MCP tools Claude can use without asking:
```json
{
  "permissions": {
    "allow": ["mcp__github__list_pull_requests"],
    "deny": ["mcp__db__execute_sql"]
  }
}
```

## Debugging MCP

```bash
claude mcp list          # show all configured servers
claude mcp get my-server # show server config and status
/mcp                     # in-session: list all MCP tools available
```
