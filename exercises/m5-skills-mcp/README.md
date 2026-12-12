# Skills, plugins and MCP servers (Module 5)

These examples live here so they **don't** load into your agent. To try one for real, copy it to
`.github/skills/<name>/SKILL.md` in the repo root.

## How skills load
| When | What goes into context |
|---|---|
| Every turn | the skill's `name` + `description` (roughly 100 tokens per skill) |
| When the task matches | the full `SKILL.md` body |
| When the skill references them | its extra files and scripts |

So **40 installed skills ≈ 4,000 tokens on every turn**, even when you use none of them.

Compare `skills/bad-everything-helper` and `skills/fix-failing-test`:
- **Description:** a specific trigger ("when the user names a failing test") beats "use for anything".
- **Scope:** one job.
- **Size:** short steps. The model already knows general advice.

## MCP servers and plugins
Every enabled MCP server sends **all of its tool definitions on every turn**, whether you use them or not. VS Code allows at most 128 tools per request.

- VS Code: open Chat in agent mode → **Configure Tools** → untick servers and tools this project doesn't need. Per-project servers go in `.vscode/mcp.json`.
- Copilot CLI: `/env` lists loaded instructions, MCP servers and skills. `/context` shows how many tokens **MCP Tools** take up.
- Plugins bundle agents, skills, MCP servers and hooks — so installing one plugin can add several of these at once.

## Live demo recipe
1. Copilot CLI: start a session in this repo, run `/context`, and note **System Tools** and **MCP Tools**.
2. Add two or three MCP servers you don't need for this repo, start a new session, and run `/context` again.
3. VS Code: open the **Chat Debug view** (`Developer: Show Chat Debug View`) and scroll the system prompt to see every tool definition.
