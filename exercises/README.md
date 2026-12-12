# Exercises for GitHub Copilot

Open this repo in VS Code (Copilot agent mode) or run `copilot` (Copilot CLI) in the repo root.

| Folder | Module | What's in it |
|---|---|---|
| `tasks/` | 2, 3, 4, 7 | `cart.ts` with 3 deliberate bugs (Task S, M, L) and failing tests. Run `npm run exercises`. |
| `m1-where-tokens-go/` | 1, 3 | `test-output.log`: a 713-line noisy test log with **one** failure in it. |
| `m3-context/` | 3 | Vague vs targeted prompts, plus a bloated and a lean `AGENTS.md`. |
| `m4-handoff/` | 4 | Handoff note template. |
| `m5-skills-mcp/` | 5 | A bad skill, a good skill, and a demo recipe for MCP overhead. |
| `m6-graphify/` | 6 | Graphify demo and comparison table. |
| `m7-measure/` | 7 | `measurement-sheet.csv`: fill in one row per run. |

Step-by-step instructions: [../workshop/LABS.md](../workshop/LABS.md).

Reset the tasks between runs:
```bash
git checkout -- exercises/tasks/cart.ts
```
