# Graphify and agent workflows (Module 6)

Graphify turns a folder of code and docs into a knowledge graph that an agent can query, instead of grepping and reading raw files.
Repo: https://github.com/Graphify-Labs/graphify (requires Python 3.10+).

## Demo
```bash
uv tool install graphifyy            # or: pipx install graphifyy
graphify install --platform copilot  # Copilot CLI  (VS Code Copilot Chat: graphify vscode install)
# then, inside your agent, from the repo root:
/graphify .
# build the graph for this repo, then ask the same question two ways (see README for exact commands)
```

Question to ask both ways:
> "Which functions decide the final price of a cart, and in what order are discounts applied?"

| | Raw file search | Graphify graph |
|---|---|---|
| Tool calls | | |
| Files read | | |
| Tokens (`/usage` or the context window control) | | |
| Answer correct? | | |

Notes:
- Graphify parses code without LLM calls. Docs, PDFs and images use LLM extraction, which **costs tokens once** when the graph is built.
- Its README benchmark: 0 LLM credits to build the code graph, 82% key-fact coverage vs 70.8% for grep/read. Those are the project's own numbers — measure it on your repo.

## Subagents, bounded loops, short tool output
- **Subagents** (Copilot CLI's built-in Explore and Task agents; custom agents in VS Code) work in **their own context window** and return a summary. Use them for broad searches so the main chat stays small.
- **Bounded loops:** give every agent loop a stop condition (max attempts, "stop after the test passes"). The app's 🤝 Handoff page is a working example: draft → check → redraft at most twice.
- **Short tool output:** `--silent`, `--reporter=dot`, `| tail -20` and `grep` before the agent reads output. Copilot CLI writes tool output over 20 KiB to a temp file instead of the context.
