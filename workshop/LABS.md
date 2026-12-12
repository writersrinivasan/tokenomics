# Tokenomics: Token Efficiency for Coding Agents — hands-on guide

Two sessions of 1.5 hours, seven modules. Every exercise ends with a ✅ you can check on your own screen.
You'll use **GitHub Copilot** (VS Code agent mode or Copilot CLI) on the practice code in `exercises/`, and the **Tokenomics Lab** app to see what's happening.

## The one idea to keep all day: two token bills

| | 🛠️ **Build-time tokens** | ⚙️ **Run-time tokens** |
|---|---|---|
| Who spends them | Your coding agent (Copilot) while you develop | The AI agent you built, on every request it processes |
| Who pays | Your Copilot plan (GitHub AI Credits) | Your API bill: OpenAI, Anthropic, Groq — per token |
| How often | Every prompt, file read, test run, tool call | Every user request, in production, multiplied by traffic |
| Main levers | Targeted prompts, small context, right model, compaction/handoffs, lean tools & skills, Graphify | Routing, caching, compression, TOON, short outputs, budgets |
| In the app | 🔬 X-ray · 🤝 Handoff | ⚙️ Run-time agent · 🧭 Tool advisor |

Every exercise below is tagged 🛠️, ⚙️ or 🔁 (both).

## Before you start (10 min, ideally before the session)

```bash
git clone https://github.com/writersrinivasan/tokenomics.git && cd tokenomics
npm install
npm run exercises      # 4 tests should FAIL — that's the point
npm run dev            # open http://localhost:3000
```

- Node.js 22.18+ (or 24), Git, and GitHub Copilot signed in.
- For the app's ⚙️ Run-time agent and 🤝 Handoff pages: **at least one** API key — Groq (free, console.groq.com, `gsk_…`), OpenAI (`sk-…`) or Anthropic (`sk-ant-…`). Add two to mix providers. Keys stay in your browser. Never paste a key into chat, slides or a commit.
- Open `exercises/m7-measure/measurement-sheet.csv`. You'll fill in one row per run all day.

### Where to see your numbers
| | VS Code | Copilot CLI |
|---|---|---|
| Context used right now | context window control in the chat input (hover it) | `/context` |
| Session usage and cost | hover the context window control; hover a response for that turn's cost | `/usage` (credits and per-model tokens) |
| Exactly what was sent | **Chat Debug view** (`Developer: Show Chat Debug View`) | `/env` (loaded instructions, MCP servers, skills) |
| Compact | `/compact [focus]` | `/compact [focus]` |
| Fresh start | New chat session (⌘N / Ctrl+N) | `/clear` or `/new` |

---

# Session 1

## Module 1 — Tokens and where they go 🛠️

**1a. Tokenizer (app → 🔬 X-ray).** Click each sample and read off its **chars per token**.

✅ You can say why a lockfile or a log costs about 2× more per character than English prose.

**1b. What goes out every turn.** In X-ray, look at "Turn 1, before you type anything". Then check your real agent:
- Copilot CLI: start `copilot` in this repo and run `/context` **before typing anything**. Note System Prompt, Custom Instructions, System Tools, MCP Tools.
- VS Code: send "hi" in agent mode, then open the Chat Debug view and scroll the system prompt.

✅ You've written down how many tokens your agent spends before you've asked anything.

**1c. Before and after a test run.** Ask your agent: *"Run `npm run exercises` and tell me what failed."* Check `/context` (or the context window control) before and after.

✅ You've seen how much one unfiltered test run adds to **every following turn**.

## Module 2 — Automatic model routing 🔁

Routing chooses **which model** runs. It doesn't change **how much context** you send.

**Exercise.** For **Task M** and **Task L** in `exercises/tasks/cart.ts`, run the same targeted prompt three times, each in a **new chat**:
1. Model picker = **Auto**
2. A **strong** model you pick
3. A **small / cheap** model you pick

Between runs: `git checkout -- exercises/tasks/cart.ts`

Prompt for Task L:
> In `exercises/tasks/cart.ts`, `priceCart` runs one `db.price()` query per item (N+1). Change it to one `db.prices()` call. Don't cache prices. Proof: `npm run exercises` → "TASK L" passes.

Record in the CSV: the model that ran, tokens, credits, and whether the tests passed first time.
How to see which model ran: VS Code shows it on the response (hover for cost). Copilot CLI's `/usage` shows a per-model breakdown.

**Now the run-time side (app → ⚙️ Run-time agent).** Your own agent needs routing too — and here *you* pay per token.
1. Step 1: add a key. Step 2: pick a small and a strong model (they can be from different providers).
2. Step 3: turn on only **🔀 Auto routing**.
3. Step 4: run **🪶 Simple task**, then **🧠 Complex task**. Read *Model that answered* in step 6.

✅ You can name one task where a small model was enough and one where Auto or a strong model was worth it.

## Module 3 — Prompting and context engineering 🛠️

**3a. Vague vs targeted.** Run the pairs in `exercises/m3-context/PROMPTS.md`, each in a new chat. Compare tokens and first-time success.

**3b. Filter before you paste.**
```bash
wc -c exercises/m1-where-tokens-go/test-output.log
grep -nE "FAIL|Expected|Received|Tests:" exercises/m1-where-tokens-go/test-output.log
```
✅ 71 KB of log becomes about 180 characters, and it holds the same answer.

**3c. Short memory file.** Compare `AGENTS.bloated.md` and `AGENTS.lean.md` in X-ray: paste each into the tokenizer, then set the "Custom instructions" slider to that size. This repo's real `AGENTS.md` is in the repo root. Read it: what would you cut?

**3d. Plan first.** For Task L, ask: *"Plan the change in 5 bullets. Don't edit yet."* Approve the plan, then let it edit.

✅ You have a targeted prompt you'd reuse at work: files + error + proof + fence.

---

# Session 2

## Module 4 — Context compaction and session handoffs 🛠️

**Exercise: continue a long session three ways.**
Build a long session first: in one chat, do Task S, then Task M, then ask the agent to explain the codebase, and run the full test suite twice. Then continue with Task L **three ways**:

| Way | How |
|---|---|
| A. Keep going | Just ask for Task L in the same chat (auto-compaction may kick in) |
| B. Manual compaction | `/compact focus on the pricing functions and the decisions made`, then ask for Task L |
| C. Handoff | Ask for a handoff note (`exercises/m4-handoff/HANDOFF_TEMPLATE.md`), start a **new chat**, paste the note, then ask for Task L |

Record tokens and success for each.

**In the app (🤝 Handoff page):** paste a transcript and watch the agent write the note through a *bounded loop*: draft → check → redraft at most twice. Compare session tokens with note tokens.

✅ You can explain why automatic compaction is convenient but lossy, and when you'd hand off instead.

## Module 5 — Skills, plugins and MCP servers 🛠️

1. Read `exercises/m5-skills-mcp/README.md`. Compare the **bad** and **good** skills.
2. In X-ray, add MCP servers one at a time and watch "fixed overhead" grow. Set skills to 40.
3. On your own agent: VS Code → **Configure Tools** → untick what this repo doesn't use. Copilot CLI → `/env` and `/context`.
4. Optional: copy `fix-failing-test` to `.github/skills/fix-failing-test/SKILL.md` and ask "TASK S is failing, fix it".

✅ You've removed at least one tool, MCP server or skill you don't need, and measured the difference.

## Module 6 — Graphify and agent workflows 🔁

Follow `exercises/m6-graphify/README.md`. Ask the same question with raw file search and with the Graphify graph, then fill in the comparison table.

Also try:
- A **subagent** for exploration ("use a subagent to find every place discounts are applied and report file:line only").
- A **bounded loop** ("fix TASK M; stop after 3 attempts and report").
- **Short tool output** (`npm run exercises 2>&1 | tail -15`).

**Which tool for which situation? (app → 🧰 Toolbox and ⚙️ Run-time agent)**
- 🧰 Toolbox → **Situation finder**: click your problem, get the ranked tools with "best for / skip when".
- ⚙️ Run-time agent → **Baseline vs Optimised**: run **📦 JSON data** with *Baseline (all off)*, then *Optimised (all on)*. TOON alone takes that data from about 1,264 to 415 tokens.
- ⚙️ Run-time agent → **🧭 Tool advisor**: describe a real problem from your team; a LangGraph agent routes it to the best-fit repos.

✅ You know when a graph beats grep, and you can name the right tool for one build-time and one run-time problem.

## Module 7 — Measuring token usage 🔁

Open your CSV. For each task, work out:
- **Credits (or tokens) per *successful* task.** A cheap failure costs more than an expensive success.
- **Cache hits**: did a stable prefix (same instructions and tools) make later turns cheaper?
- **Model mix**: what did Auto actually pick?

For the ⚙️ run-time bill, the Run-time agent's **step 7 · Compare runs** table does this per request: tokens, $ cost, model that answered, cache hits and tokens per successful task. Click 👍/👎 after each answer.

Measure both bills separately: build-time with `/usage` and the CSV, run-time with the provider's usage dashboard and per-request logs.

✅ You leave with three habits you'll keep and one number you'll track at work.

---

## Take-home
1. Add a lean `AGENTS.md` to one real repo at work. Measure turn-1 context before and after.
2. Audit your MCP servers and skills: keep only what that project uses.
3. Use a handoff note instead of one 60-turn session for a week.
4. Try Graphify on your largest repo.
5. More tools: [TOKEN_REPOS.md](TOKEN_REPOS.md) or the 🧰 Repos page.
