# The token-saving toolbox

Grouped by the layer they work on. Course modules in brackets.

## 0. GitHub Copilot — official docs (start here)
| Link | Module |
|---|---|
| [Managing context for Copilot](https://docs.github.com/en/copilot/concepts/prompting-and-context/context-management) — `/context`, auto-compaction, `/compact` | 1, 4 |
| [Optimize AI credit usage in VS Code](https://code.visualstudio.com/docs/copilot/guides/optimize-usage) | 1, 2, 3, 7 |
| [Debug chat interactions (Chat Debug view)](https://code.visualstudio.com/docs/copilot/chat/chat-debug-view) | 1, 5 |
| [Use tools with agents (Configure Tools, 128-tool limit)](https://code.visualstudio.com/docs/copilot/chat/chat-tools) | 5 |
| [Copilot CLI](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/use-copilot-cli) — `/usage`, `/context`, `/compact`, `/env` | 1, 4, 5, 7 |
| [Copilot billing](https://docs.github.com/en/copilot/concepts/billing) | 7 |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) — community instructions, skills, agents | 3, 5 |

> Savings figures below are each project's **own** claims — independent tests often find smaller gains, so measure on your own work.

## 1. Context — send less of the codebase [3, 6]
| Repo | What it does | Claim |
|---|---|---|
| [Graphify](https://github.com/Graphify-Labs/graphify) | Turns a codebase or docs folder into a knowledge graph the agent queries instead of grepping files. `uv tool install graphifyy && graphify install --platform copilot` | 0 LLM credits to build the code graph; 82% key-fact coverage vs 70.8% grep/read (project benchmark) |
| [Serena](https://github.com/oraios/serena) | MCP server: symbol-level code navigation through language servers. Read a function, not a file. | fewer whole-file reads |
| [Claude Context](https://github.com/zilliztech/claude-context) | Semantic code search MCP — retrieve only relevant chunks. | retrieval over full context |
| [Repomix](https://github.com/yamadashy/repomix) | Packs a repo into one AI-friendly file, with token counts per file. `npx repomix` | shows what to cut |

## 2. Memory — stop re-explaining your project (Obsidian) [3, 4]
| Repo | What it does |
|---|---|
| [claude-code-memory-setup](https://github.com/lucasrosati/claude-code-memory-setup) | Obsidian vault as permanent memory + Graphify for code structure. |
| [Claudesidian](https://github.com/heyitsnoah/claudesidian) | Starter kit that turns an Obsidian vault into an AI second brain. |
| [claude-obsidian](https://github.com/AgriciDaniel/claude-obsidian) | Self-organising Obsidian wiki maintained by the agent (Karpathy's LLM-wiki pattern). |
| [Obsidian](https://obsidian.md) | The note app itself (closed source; plugins and releases at [obsidianmd](https://github.com/obsidianmd)). |

## 3. Input — compress what you send [3, 6]
| Repo | What it does | Claim |
|---|---|---|
| [RTK](https://github.com/rtk-ai/rtk) | CLI proxy that trims noisy shell output before the model sees it. | 60–90% on common commands |
| [Headroom](https://github.com/headroomlabs-ai/headroom) | Compresses JSON, code, logs; keeps originals retrievable. `pip install headroom-ai` (apps) · `headroom wrap copilot` (agents) | Log dump 10,144 → 1,260 tokens (project demo) |
| [TOON](https://github.com/toon-format/toon) | Token-Oriented Object Notation — compact lossless JSON replacement. | 30–60% vs JSON on uniform arrays |
| [LLMLingua](https://github.com/microsoft/LLMLingua) | Microsoft Research prompt compression with a small model. | up to 20x |

## 4. Output — make the model say less [5]
| Repo | What it does | Claim |
|---|---|---|
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Skill: "laziest senior dev in the room" — writes only the code needed. | -45% tokens, -53% code |
| [Caveman](https://github.com/JuliusBrussee/caveman) | Skill: terse caveman-speak; also compresses CLAUDE.md. `npx -y github:JuliusBrussee/caveman -- --only copilot --with-init` | /caveman ~3%, /ultracave ~35% shorter than "be concise" (project benchmark) |

## 5. Cache — the cheapest token is the one you never send [1, 7]
| Repo | What it does |
|---|---|
| [GPTCache](https://github.com/zilliztech/GPTCache) | Semantic cache for LLM responses. |

## 6. Measure — you can't optimise what you don't count [7]
| Repo | What it does |
|---|---|
| [ccusage](https://github.com/ryoppippi/ccusage) | Token and cost reports from Claude Code / Codex logs. `npx ccusage@latest` |
| [tiktoken](https://github.com/openai/tiktoken) | Fast tokenizer for exact counts. |
| [TokLess](https://github.com/HoangP8/tokless) | One installer for several token-saving plugins (RTK and others). |

## Used to build the companion app
- [LangGraph.js](https://github.com/langchain-ai/langgraphjs) · [Groq console](https://console.groq.com) · [Next.js](https://github.com/vercel/next.js) · [js-tiktoken](https://github.com/dqbd/tiktoken)
