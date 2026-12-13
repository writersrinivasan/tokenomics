# 🌈 Tokenomics Lab

Companion app and hands-on exercises for **Tokenomics: Token Efficiency for Coding Agents** (GitHub Copilot, 3 hours, 7 modules).

AI work has **two token bills**, and this app keeps them apart:

| | 🛠️ Build-time tokens | ⚙️ Run-time tokens |
|---|---|---|
| Spent by | Your coding agent (GitHub Copilot) while you develop | The AI agent you built, on every request |
| Paid by | Your Copilot plan (GitHub AI Credits) | Your API bill — OpenAI, Anthropic, Groq |
| In this app | 🔬 X-ray · 🤝 Handoff | ⚙️ Run-time agent · 🧭 Tool advisor |

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run exercises    # Copilot practice tasks: 4 tests fail until you fix them
```

Needs Node.js 22.18+ (or 24).

**Bring your own keys (BYOK):** Groq, OpenAI and/or Anthropic. Add any one; add two to mix providers (for example a Groq model routes, Claude answers). Keys stay in your browser's localStorage, are sent only in request headers to this app's own API routes, and are never stored or logged on the server.

## Pages

| Page | Bill | Modules | What it does |
|---|---|---|---|
| 🗓️ **Overview** `/` | both | all | The two token bills, the 3-hour agenda, and how to use the app |
| 🧠 **How LLMs think** `/how-llms-think` | both | 1 | Next-token prediction, 5 cost facts, 12 NLP building blocks with live token-saving demos |
| 📡 **Live prompt journey** `/journey` | both | 1 | Animated backend view of one prompt (cache, tokenizer, GPU, tool calls) with live meters and the unoptimised-vs-optimised bill |
| 🔬 **X-ray** `/xray` | 🛠️ | 1, 3, 5 | Real tokenizer, plus a per-turn context simulator: system prompt, tools, MCP servers, skills, AGENTS.md, history, auto-compaction, caching, AI credits. No key needed. |
| 🤝 **Handoff** `/handoff` | 🛠️ | 4, 6 | Long session → handoff note (goal, state, decisions, next step) through a bounded draft → check loop |
| ⚙️ **Run-time agent** `/routing` | ⚙️ | 2, 6, 7 | LangGraph pipeline: cache (GPTCache) → route (LangGraph) → measure (tiktoken) → TOON → compress (LLMLingua/Headroom) → respond (Caveman/Ponytail) → audit. Toggle each technique, then compare runs. Includes the 🧭 **Tool advisor**. |
| 🧰 **Toolbox** `/resources` | both | 6 | Situation finder + 19 repos with "best for / skip when" |
| 🧪 **Use-case labs** `/usecases` | both | all | 12 guided labs: before → apply one technique → after → compare, with a results board |
| 📘 **Repo manuals** `/manuals` | both | all | Step-by-step manual per repo: install, check, measure, watch-outs |

## Workshop material
- Hands-on guide: [workshop/LABS.md](workshop/LABS.md)
- Practice code and materials: [exercises/](exercises/README.md)
- Token-saving repos: [workshop/TOKEN_REPOS.md](workshop/TOKEN_REPOS.md)

## Code map
| File | What it is |
|---|---|
| `src/lib/graph.ts` | Run-time agent graph (7 nodes, conditional edges, per-key cache) |
| `src/lib/advisor.ts` | Tool advisor graph: classify → shortlist → recommend → audit |
| `src/lib/handoff.ts` | Handoff graph (bounded loop) |
| `src/lib/providers.ts` | `provider:model` specs → ChatGroq / ChatOpenAI / ChatAnthropic |
| `src/lib/repos.ts` | Repo catalog and situation → tool mapping |
| `src/lib/stream.ts` | Streams node updates as NDJSON; friendly errors; key redaction |
| `src/app/api/*` | `agent`, `advisor`, `handoff`, `models` (checks a key), `hello` (smallest one-node graph) |

Notes: the response cache lives in server memory, is keyed per set of API keys, and resets on restart. Token sizes in X-ray are examples; measure your own with `/context` (Copilot CLI) or the Chat Debug view (VS Code). Prices shown are list prices; Groq and OpenAI figures are examples.
