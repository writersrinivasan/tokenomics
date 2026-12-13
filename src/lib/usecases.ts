import type { Lane } from "./lanes";

// Hands-on labs: one per situation. Each lab = measure BEFORE → apply ONE technique → measure AFTER → compare.
// Build-time labs use GitHub Copilot on this repo's exercises/. Run-time labs use the ⚙️ Run-time agent page.

export type LabStep = { t: string; d?: string; code?: string; link?: { href: string; label: string } };

export type Lab = {
  id: string;
  lane: Lane;
  emoji: string;
  title: string;
  problem: string; // the pain, in plain words
  technique: string; // the fix, in plain words
  repos: string[]; // repo ids, best first
  time: string;
  where: string; // where you do it
  metric: { name: string; unit: string; how: string };
  setup: LabStep[];
  before: LabStep[];
  apply: LabStep[];
  after: LabStep[];
  expect: string;
  discuss: string;
};

const AGENT = { href: "/routing", label: "Open ⚙️ Run-time agent" };
const XRAY = { href: "/xray", label: "Open 🔬 X-ray tokenizer" };
const HANDOFF = { href: "/handoff", label: "Open 🤝 Handoff" };

const CLONE: LabStep = {
  t: "Open this course repo",
  d: "All build-time labs use the same practice files.",
  code: "git clone https://github.com/writersrinivasan/tokenomics.git\ncd tokenomics && npm install",
};

export const LABS: Lab[] = [
  // ─────────────── 🛠️ BUILD-TIME (Copilot) ───────────────
  {
    id: "noisy-output",
    lane: "build",
    emoji: "🧪",
    title: "Test output floods the agent's context",
    problem: "You ask Copilot to run the tests. It reads hundreds of lines of passing tests to find 3 failures — and that text stays in the chat for every later message.",
    technique: "Filter command output before the agent reads it — by hand (grep, tail) or automatically (RTK, Headroom).",
    repos: ["rtk", "headroom", "tokless"],
    time: "15 min",
    where: "Copilot CLI (or VS Code agent mode) + terminal",
    metric: { name: "Tokens the test-run turn added to the chat", unit: "tokens", how: "Copilot CLI: run /context before and after the turn; subtract the Messages numbers. VS Code: hover the context window control before and after." },
    setup: [CLONE, { t: "Check the practice tests fail", d: "3 seeded bugs → failing tests. That's intended.", code: "npm run exercises" }],
    before: [
      { t: "Start a fresh Copilot session in the repo", code: "copilot" },
      { t: "Note the starting size", code: "/context" },
      { t: "Ask with no filtering", d: "Prompt: “Run npm run exercises and tell me which tests fail and why.”" },
      { t: "Note the size again", d: "Messages after − Messages before = BEFORE number.", code: "/context" },
      { t: "No Copilot handy?", d: "Paste exercises/m1-where-tokens-go/test-output.log (71 KB) into the X-ray tokenizer — that's the raw cost.", link: XRAY },
    ],
    apply: [
      { t: "Option A — by hand (free, now)", d: "Tell the agent exactly how to filter:", code: "npm run exercises 2>&1 | grep -nE \"not ok|Error|expected|actual\" | head -30" },
      { t: "Option B — automatic with RTK", d: "Every test/git/build command gets summarised from now on.", code: "brew install rtk\nrtk init -g --copilot\n# restart Copilot" },
    ],
    after: [
      { t: "New session, same starting point", code: "copilot\n/context" },
      { t: "Same question", d: "Option A: add “Use: npm run exercises 2>&1 | grep -nE \"not ok|Error\" | head -30”. Option B: ask exactly as before." },
      { t: "Measure the same way", d: "Messages after − before = AFTER number. With RTK also run:", code: "rtk gain" },
      { t: "Check correctness", d: "Did it still name the same 3 failing tests?" },
    ],
    expect: "A big drop — the full log is tens of thousands of tokens; the filtered lines are a few hundred. And it stays smaller for every later message, because history is re-sent.",
    discuss: "Where else does your team paste raw output? CI logs, stack traces, git log, npm install…",
  },
  {
    id: "bloated-config",
    lane: "build",
    emoji: "🐘",
    title: "Instructions, skills and MCP tools load on every message",
    problem: "A long AGENTS.md, 30 skills and 3 MCP servers are re-sent with every single message — before you type anything.",
    technique: "Short instructions, few focused skills, only the MCP servers this repo needs.",
    repos: ["caveman", "awesome-copilot"],
    time: "15 min",
    where: "Copilot CLI (/context) or VS Code (context window control)",
    metric: { name: "Fixed tokens per message (Custom Instructions + MCP Tools + skills)", unit: "tokens", how: "Copilot CLI /context in a fresh session: add the Custom Instructions and MCP Tools rows." },
    setup: [CLONE],
    before: [
      { t: "Use the bloated instructions", code: "cp exercises/m3-context/AGENTS.bloated.md AGENTS.md" },
      { t: "Optional: add 2–3 MCP servers you don't need here", d: "VS Code: .vscode/mcp.json. Copilot CLI: ~/.copilot/mcp-config.json." },
      { t: "Fresh session, measure", d: "Write down Custom Instructions + MCP Tools = BEFORE.", code: "copilot\n/context\n/env" },
    ],
    apply: [
      { t: "Swap to the lean instructions", code: "cp exercises/m3-context/AGENTS.lean.md AGENTS.md" },
      { t: "Remove unused MCP servers", d: "VS Code: Chat → Configure Tools → untick. Copilot CLI: remove them from ~/.copilot/mcp-config.json." },
      { t: "Optional: compress your real AGENTS.md with Caveman", code: "/caveman-compress AGENTS.md" },
    ],
    after: [
      { t: "Fresh session, measure again", code: "copilot\n/context" },
      { t: "Multiply it out", d: "Saving × messages per day × developers = the team-wide number. Try it in X-ray step 2.", link: XRAY },
      { t: "Clean up", code: "git checkout AGENTS.md 2>/dev/null || rm AGENTS.md" },
    ],
    expect: "Hundreds to thousands of tokens less on EVERY message. Small per message, big per month.",
    discuss: "Which rules in your real AGENTS.md does the model already follow without being told?",
  },
  {
    id: "measure-build",
    lane: "build",
    emoji: "🎯",
    title: "Vague prompts cost more turns — measure it",
    problem: "“It's broken, fix it” makes the agent search, guess and retry. Each retry re-sends the whole chat.",
    technique: "Targeted prompt: files + exact error + proof + fence. Measure with /usage and ccusage.",
    repos: ["ccusage", "tiktoken"],
    time: "20 min",
    where: "Copilot CLI (or VS Code) on exercises/tasks/cart.ts",
    metric: { name: "Tokens to fix Task S (until the test passes)", unit: "tokens", how: "Copilot CLI: /usage at the end of the chat. VS Code: context window control." },
    setup: [CLONE, { t: "Open the prompt pairs", d: "exercises/m3-context/PROMPTS.md has the exact prompts." }],
    before: [
      { t: "New chat, vague prompt", d: "“The price formatting looks broken somewhere, can you look into it?”" },
      { t: "Let it finish", d: "Until “TASK S” passes. Count the turns." },
      { t: "Record", d: "Tokens = BEFORE. Note turns and whether it was right first time.", code: "/usage" },
      { t: "Reset the code", code: "git checkout exercises/tasks/cart.ts" },
    ],
    apply: [
      { t: "Use the targeted prompt", d: "“In exercises/tasks/cart.ts, formatPrice(1905) returns $19.5 instead of $19.05. Fix formatPrice only. Proof: npm run exercises → test \"TASK S\" passes.”" },
    ],
    after: [
      { t: "New chat, targeted prompt, let it finish", code: "/usage" },
      { t: "Record", d: "Tokens = AFTER. Turns? Right first time?" },
      { t: "See your daily pattern", code: "npx ccusage@latest copilot daily" },
      { t: "Reset", code: "git checkout exercises/tasks/cart.ts" },
    ],
    expect: "Fewer turns and fewer tokens; usually right first time. The checklist: Files · Error · Proof · Fence.",
    discuss: "Fill exercises/m7-measure/measurement-sheet.csv — it's the team's baseline for next month.",
  },
  {
    id: "overbuild",
    lane: "build",
    emoji: "🎀",
    title: "The agent writes more code than you asked for",
    problem: "You ask for a bug fix; you get a refactor, a new helper class and three paragraphs of explanation. You pay for every token of it.",
    technique: "An output-discipline skill (Ponytail) — the smallest complete change.",
    repos: ["ponytail", "caveman"],
    time: "20 min",
    where: "Copilot CLI (plugin) or VS Code (AGENTS.md rules)",
    metric: { name: "Output tokens for the same fix", unit: "tokens", how: "/usage at the end (output tokens), plus git diff --stat for lines changed. Tests must pass." },
    setup: [CLONE],
    before: [
      { t: "New chat, no skill", d: "“Fix the failing tests in exercises/tasks/cart.ts.”" },
      { t: "Record", d: "Output tokens = BEFORE. Lines changed:", code: "/usage\ngit diff --stat" },
      { t: "Check and reset", code: "npm run exercises\ngit checkout exercises/tasks/cart.ts" },
    ],
    apply: [
      { t: "Install Ponytail (Copilot CLI)", code: "copilot plugin marketplace add DietrichGebert/ponytail\ncopilot plugin install ponytail@ponytail" },
      { t: "VS Code instead?", d: "Copy Ponytail's AGENTS.md rules into .github/copilot-instructions.md (see its INSTALL.md)." },
    ],
    after: [
      { t: "New chat, same prompt", d: "“Fix the failing tests in exercises/tasks/cart.ts.”" },
      { t: "Record", d: "Output tokens = AFTER. Lines changed? Tests pass?", code: "/usage\ngit diff --stat\nnpm run exercises" },
      { t: "Reset", code: "git checkout exercises/tasks/cart.ts" },
    ],
    expect: "Smaller diff and fewer output tokens with all tests passing. Output tokens are the priciest kind.",
    discuss: "When do you WANT the agent to go broad? (prototypes, exploring options)",
  },
  {
    id: "big-codebase",
    lane: "build",
    emoji: "🗺️",
    title: "The agent searches and reads too much of a big codebase",
    problem: "For “how does pricing work?” the agent greps, opens file after file, and fills the chat with code it didn't need.",
    technique: "Give it a map: a code graph (Graphify), symbol navigation (Serena) or semantic search (Claude Context).",
    repos: ["graphify", "serena", "claude-context", "repomix"],
    time: "25 min",
    where: "Copilot CLI or VS Code — best on YOUR largest repo",
    metric: { name: "Tokens to answer one structural question", unit: "tokens", how: "/usage after the answer. Also note how many files it read." },
    setup: [
      { t: "Pick a big repo", d: "This course repo is small — the graph may not win here, and that's a lesson too. For a real test, use your team's largest repo." },
      { t: "Write one structural question", d: "Example for this repo: “Which functions decide the final price of a cart, and in what order are discounts applied?”" },
    ],
    before: [
      { t: "New chat, no map", d: "Ask the question." },
      { t: "Record", d: "Tokens = BEFORE, files read, answer correct?", code: "/usage" },
    ],
    apply: [
      { t: "Install Graphify", code: "uv tool install graphifyy\ngraphify install --platform copilot   # or: graphify vscode install" },
      { t: "Build the graph (once)", code: "/graphify ." },
      { t: "Look at it", d: "Open graphify-out/graph.html — great to show the room." },
    ],
    after: [
      { t: "New chat, same question", d: "Let it use the graph." },
      { t: "Record", d: "Tokens = AFTER, files read, answer correct?", code: "/usage" },
      { t: "Remember the one-off cost", d: "Building the graph is free for code (no LLM); docs/images cost once. It pays back over many questions." },
    ],
    expect: "On a large repo: far fewer files read and tokens per question. On a tiny repo: maybe no win — say so honestly.",
    discuss: "How many “where is X / how does Y work” questions does your team ask per week?",
  },
  {
    id: "re-explain",
    lane: "build",
    emoji: "🧠",
    title: "You re-explain the same project every session",
    problem: "Every new chat starts with 5 messages of “this is a Next.js app, we decided X, don't touch Y…”.",
    technique: "Write it down once: a short handoff/memory note the agent reads at the start.",
    repos: ["memory-setup", "claudesidian", "claude-obsidian", "graphify"],
    time: "15 min",
    where: "🤝 Handoff page + X-ray tokenizer + Copilot",
    metric: { name: "Tokens spent bringing a new session up to speed", unit: "tokens", how: "Paste the text into the X-ray tokenizer and read the token count." },
    setup: [{ t: "Think of a real project you work on" }],
    before: [
      { t: "Write your usual intro", d: "Everything you normally type to get a new chat going — project, stack, decisions, rules." },
      { t: "Count it", d: "Paste it into X-ray step 1. Tokens = BEFORE. (It's also re-sent with every later message.)", link: XRAY },
    ],
    apply: [
      { t: "Turn it into a structured note", d: "Use 🤝 Handoff: paste your intro or a long chat, get Goal / Current state / Decisions / Next step in under 250 words.", link: HANDOFF },
      { t: "Store it where the agent finds it", d: "e.g. docs/NOTES.md, linked from .github/copilot-instructions.md — or an Obsidian vault (Claudesidian)." },
    ],
    after: [
      { t: "Count the note", d: "Paste the note into X-ray. Tokens = AFTER.", link: XRAY },
      { t: "Test it", d: "New Copilot chat: “Read docs/NOTES.md, then continue with the next step.” Did it get it right?" },
    ],
    expect: "A shorter, structured start that doesn't drift — and no forgotten decisions.",
    discuss: "Who updates the note? (Answer: the agent, at the end of each session — ask it to.)",
  },

  // ─────────────── ⚙️ RUN-TIME (the agent you ship) ───────────────
  {
    id: "json-payloads",
    lane: "run",
    emoji: "🧾",
    title: "Your agent sends big JSON tables to the model",
    problem: "Every record repeats every field name: {\"id\":…,\"customer\":…,\"status\":…} × 24. You pay for the braces and quotes.",
    technique: "Encode uniform arrays as TOON — same data, far fewer tokens, no LLM needed.",
    repos: ["toon", "headroom"],
    time: "5 min",
    where: "⚙️ Run-time agent (needs one API key)",
    metric: { name: "Prompt actually sent (step 6, blue bar)", unit: "tokens", how: "Step 6 → “Prompt actually sent”." },
    setup: [{ t: "Add one API key (step 1)", link: AGENT }],
    before: [
      { t: "Click ⬜ Run 1 · Baseline (step 3)" },
      { t: "Pick the sample 📦 JSON data (24 orders) (step 4) and Run" },
      { t: "Record", d: "Step 6 → Prompt actually sent = BEFORE." },
    ],
    apply: [{ t: "Switch on ONLY 🧾 JSON → TOON", d: "Tick it in step 3 (or click the TOON card in step 8)." }],
    after: [
      { t: "Same sample, Run" },
      { t: "Record", d: "Prompt actually sent = AFTER. Open “What the model actually received” to see TOON." },
      { t: "Check correctness", d: "Is the answer the same as the Baseline answer?" },
      { t: "Try it on your own data", code: "cat your-data.json | npx @toon-format/cli --stats" },
    ],
    expect: "On this sample we measured 1,264 → 415 tokens (−67%).",
    discuss: "Where does your product send lists of records? Search results, orders, tickets, rows…",
  },
  {
    id: "long-prompts",
    lane: "run",
    emoji: "🗜️",
    title: "Users or RAG send very long prompts",
    problem: "Long, chatty input — greetings, repetition, filler — is billed word for word.",
    technique: "Compress long prompts with a small model before the strong model sees them.",
    repos: ["llmlingua", "headroom"],
    time: "5 min",
    where: "⚙️ Run-time agent",
    metric: { name: "Total tokens billed (step 6)", unit: "tokens", how: "Step 6 → Tokens billed. Compression itself costs small-model tokens — it's included." },
    setup: [{ t: "Add one API key", link: AGENT }],
    before: [
      { t: "⬜ Baseline, sample 💬 Chatty question, Run" },
      { t: "Record", d: "Tokens billed = BEFORE. Note the answer." },
    ],
    apply: [{ t: "Switch on ONLY 🗜️ Compress long prompts", d: "Keep the threshold at 80 tokens." }],
    after: [
      { t: "Same sample, Run" },
      { t: "Record", d: "Tokens billed = AFTER. Compare Original prompt vs Prompt actually sent in step 6." },
      { t: "Judge quality", d: "Is the answer as good? Compression is lossy." },
    ],
    expect: "The prompt shrinks; the total saving depends on how long the input is — on short input the compression call can cost more than it saves. That's the threshold's job.",
    discuss: "Which of your inputs are long but low-information? (email threads, transcripts, RAG chunks)",
  },
  {
    id: "repeat-questions",
    lane: "run",
    emoji: "🗄️",
    title: "The same questions arrive again and again",
    problem: "Support/FAQ agents answer “how do I reset my password?” hundreds of times — paying every time.",
    technique: "Cache answers: a hit costs zero model tokens.",
    repos: ["gptcache"],
    time: "5 min",
    where: "⚙️ Run-time agent",
    metric: { name: "Tokens for asking the same question twice", unit: "tokens", how: "Add the two runs' tokens from step 7." },
    setup: [{ t: "Add one API key", link: AGENT }],
    before: [
      { t: "⬜ Baseline, sample 🪶 Simple task — Run it TWICE" },
      { t: "Record", d: "Step 7: add both runs' tokens = BEFORE." },
    ],
    apply: [{ t: "Switch on ONLY 🗄️ Cache answers" }],
    after: [
      { t: "Same sample — Run it TWICE" },
      { t: "Record", d: "Both runs' tokens = AFTER. The 2nd run shows 🗄️ cache and 0 tokens." },
    ],
    expect: "The repeat costs 0. With 1,000 repeats a day, that's the whole bill for those questions.",
    discuss: "What must NEVER be cached in your product? (prices, stock, personal data)",
  },
  {
    id: "verbose-answers",
    lane: "run",
    emoji: "🦴",
    title: "Answers are longer than users need",
    problem: "The model writes an intro, three options and a summary when the user wanted one line. Output tokens are the most expensive.",
    technique: "Output-style instructions (Caveman, Ponytail) and output limits.",
    repos: ["caveman", "ponytail"],
    time: "5 min",
    where: "⚙️ Run-time agent",
    metric: { name: "Output tokens of the answer (step 6, respond row “out”)", unit: "tokens", how: "Step 6 → the respond line shows “in … / out …”." },
    setup: [{ t: "Add one API key", link: AGENT }],
    before: [
      { t: "⬜ Baseline (Output style: 😐 Normal), sample 💬 Chatty question, Run" },
      { t: "Record", d: "respond → out = BEFORE." },
    ],
    apply: [{ t: "Change only the Output style", d: "Try 🦴 Caveman, then 🎀 Ponytail (step 3)." }],
    after: [
      { t: "Same sample, Run for each style" },
      { t: "Record", d: "respond → out = AFTER (use the best one). Rate 👍/👎 in the Answer box." },
    ],
    expect: "Noticeably fewer output tokens. Fair test: also try Normal with “Answer concisely.” added to the prompt.",
    discuss: "Which of your screens need a sentence, not an essay?",
  },
  {
    id: "one-big-model",
    lane: "run",
    emoji: "🔀",
    title: "Every request goes to the biggest model",
    problem: "“What's 2+2?” and “design our data model” both go to the strongest, priciest model.",
    technique: "Route: a small model classifies; simple → small model, complex → strong model.",
    repos: ["langgraph"],
    time: "10 min",
    where: "⚙️ Run-time agent",
    metric: { name: "Cost of the simple request (step 6)", unit: "$ (or tokens)", how: "Step 6 → Cost (list price). Use tokens if your provider shows no price." },
    setup: [{ t: "Add a key; in step 2 pick a small and a strong model", d: "Mixing providers works too: Groq small + Claude strong.", link: AGENT }],
    before: [
      { t: "⬜ Baseline (Auto routing off → strong model answers everything)" },
      { t: "Sample 🪶 Simple task, Run. Record cost = BEFORE", d: "Step 6 shows which model answered." },
    ],
    apply: [{ t: "Switch on ONLY 🔀 Auto routing" }],
    after: [
      { t: "Same simple sample, Run. Record cost = AFTER", d: "Step 6: “Model that answered” should be the small one." },
      { t: "Safety check: run 🧠 Complex task", d: "It must still go to the strong model." },
    ],
    expect: "Simple requests get much cheaper; complex ones stay on the strong model. The router call is small but not free.",
    discuss: "Copilot's Auto model does the same for your build-time bill. What share of your requests are simple?",
  },
  {
    id: "measure-run",
    lane: "run",
    emoji: "📏",
    title: "You can't see cost per request — measure per SUCCESS",
    problem: "Cheap answers that are wrong aren't cheap. Without measuring, “optimised” can mean “broken”.",
    technique: "Count tokens per request and per successful task; compare setups on the same requests.",
    repos: ["tiktoken", "langgraph", "ccusage"],
    time: "15 min",
    where: "⚙️ Run-time agent, step 7",
    metric: { name: "Tokens per successful task (step 7)", unit: "tokens", how: "Step 7 → “Tokens / success” after rating each answer 👍/👎." },
    setup: [{ t: "Add one API key; click reset in step 7", link: AGENT }],
    before: [
      { t: "⬜ Baseline: run all 4 samples", d: "Rate each answer 👍 or 👎." },
      { t: "Record", d: "Step 7 → Tokens / success = BEFORE. Then click reset." },
    ],
    apply: [{ t: "Click ✨ Optimised (step 3)" }],
    after: [
      { t: "Run the same 4 samples and rate them" },
      { t: "Record", d: "Tokens / success = AFTER. Did any answer get worse?" },
    ],
    expect: "Fewer tokens per success. If a technique breaks answers, success drops and this number shows it.",
    discuss: "What is “success” for your product? Define it before you optimise.",
  },
];

export const labById = (id: string) => LABS.find((l) => l.id === id);
