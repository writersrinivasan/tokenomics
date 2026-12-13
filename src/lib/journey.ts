// Scripts for the 📡 Live prompt journey. Sizes are realistic examples, not measurements;
// prices are list prices per 1M tokens (Claude, Dec 2026). Cache reads on Sonnet/Opus 5.5 = 0.05× input.

export type NodeId =
  | "you" | "client" | "net" | "gateway" | "cache" | "tokenizer" | "gpu" | "answer"
  | "terminal" | "files" | "mcp" | "vectordb" | "db" | "local";

export type JStep = {
  node: NodeId;
  title: string; // what's happening now (big headline)
  detail: string; // plain explanation for the audience
  log: string; // log line
  secs: number; // simulated real-world seconds
  ctx?: number; // tokens in the request after this step
  full?: number; // input tokens billed at full price
  cached?: number; // input tokens read from the prompt cache
  out?: number; // output tokens generated
  gpu?: number; // GPU load % during the step
  tps?: number; // tokens per second shown on the meter
  stream?: string; // text the model writes during the step
  round?: number;
  waste?: boolean; // highlight as avoidable spend
};

export type Price = { model: string; inp: number; cached: number; out: number };
export type Script = { prompt: string; price: Price; steps: JStep[]; perDay: number; perDayLabel: string };
export type ScenarioId = "coding" | "support";
export type Mode = "unopt" | "opt";

const SONNET: Price = { model: "Claude Sonnet 5.5", inp: 2, cached: 0.1, out: 10 };
const OPUS: Price = { model: "Claude Opus 5.5", inp: 4, cached: 0.2, out: 20 };
const HAIKU: Price = { model: "Claude Haiku 5.5", inp: 0.1, cached: 0.01, out: 0.5 };

const n = (x: number) => x.toLocaleString("en-US");

/** One model round trip: send → gateway → cache → tokenizer → prefill → decode. */
function round(r: number, total: number, ctx: number, hit: number, gen: { tokens: number; text: string; kind: "tool" | "answer" }, cacheNote = ""): JStep[] {
  const miss = ctx - hit;
  const pct = ctx ? Math.round((hit / ctx) * 100) : 0;
  const prefill = 0.25 + miss / 9000;
  return [
    {
      node: "net", round: r, secs: 0.12, ctx,
      title: `Round ${r}/${total}: the WHOLE conversation is sent again`,
      detail: `The model has no memory. Every round trip re-sends everything: ${n(ctx)} tokens travel over the internet.`,
      log: `NET      → POST /v1/messages · ${n(ctx)} tokens · round ${r}`,
    },
    {
      node: "gateway", round: r, secs: 0.06,
      title: "API gateway: who are you, and are you allowed?",
      detail: "Checks the key or Copilot token, your rate limit and quota, then picks a GPU cluster that runs the model.",
      log: "GATEWAY  auth ✓ · rate limit ✓ · route → GPU cluster",
    },
    {
      node: "cache", round: r, secs: 0.05, cached: hit,
      title: `Prompt cache: ${pct}% of the prompt already processed`,
      detail: hit
        ? `The first ${n(hit)} tokens match a previous request exactly, so their work is reused at ~5% of the price. Only ${n(miss)} tokens are new.${cacheNote ? " " + cacheNote : ""}`
        : `Nothing matches a previous request${cacheNote ? " — " + cacheNote : ""}. Every token is processed at full price.`,
      log: `CACHE    prefix hit ${n(hit)} (${pct}%) · miss ${n(miss)}`,
    },
    {
      node: "tokenizer", round: r, secs: 0.04,
      title: "Tokenizer: text → token IDs",
      detail: "The text is chopped into tokens and turned into numbers. Code, logs and JSON produce more tokens per character than plain English.",
      log: `TOKENIZE ${n(miss)} new tokens → IDs`,
    },
    {
      node: "gpu", round: r, secs: prefill, full: miss, gpu: 96, tps: Math.round(miss / prefill),
      title: `GPU prefill: reading ${n(miss)} new tokens at once`,
      detail: "The model reads every new token in parallel — a burst of heavy compute. This is why long prompts make you wait for the first word (time-to-first-token).",
      log: `GPU      prefill ${n(miss)} tok in ${prefill.toFixed(2)}s · first token ready`,
      waste: miss > 20000,
    },
    {
      node: "gpu", round: r, secs: gen.tokens / 85, out: gen.tokens, gpu: 48, tps: 85, stream: gen.text,
      title: gen.kind === "tool" ? "GPU decode: the model decides it needs a tool" : `GPU decode: writing the answer, one token at a time`,
      detail:
        gen.kind === "tool"
          ? "It predicts token after token — here the tokens spell out a tool call. The model can't run anything itself; it asks the client to."
          : "Each output token is a full pass through the model, ~85 tokens per second. Output costs 5× input — every extra sentence is billed.",
      log: `GPU      decode ${n(gen.tokens)} tok @85/s → ${gen.kind === "tool" ? "tool call" : "final answer"}`,
      waste: gen.tokens > 1000,
    },
  ];
}

function tool(node: NodeId, title: string, detail: string, log: string, ctx: number, waste = false): JStep[] {
  return [
    { node: "client", secs: 0.05, title: "Back at the client: run the tool", detail: "The tool call comes back to Copilot / your app, which runs it locally.", log: "CLIENT   tool call received → executing" },
    { node, secs: 0.6, ctx, title, detail, log, waste },
    { node: "client", secs: 0.05, ctx, title: "Tool result added to the conversation", detail: "The result is appended — so it will be re-sent on every following round trip.", log: `CLIENT   conversation is now ${n(ctx)} tokens` },
  ];
}

function build(blocks: [string, number, string, boolean?][], start: number): { steps: JStep[]; ctx: number } {
  let ctx = start;
  const steps: JStep[] = blocks.map(([label, tok, why, waste]) => {
    ctx += tok;
    return {
      node: "client" as NodeId, secs: 0.02, ctx,
      title: `Building the request: + ${label}`,
      detail: why,
      log: `CLIENT   + ${label.padEnd(30)} ${n(tok).padStart(7)} tok`,
      waste,
    };
  });
  return { steps, ctx };
}

function typed(prompt: string, tokens: number, who = "Copilot"): JStep {
  return {
    node: "you", secs: 1.5, ctx: tokens,
    title: "You type a prompt and press Enter",
    detail: `“${prompt}” — about ${tokens} tokens. That's all you see. Now watch what ${who} actually sends.`,
    log: `YOU      prompt: ${tokens} tokens`,
  };
}

function finish(price: Price): JStep {
  return {
    node: "answer", secs: 0.3,
    title: "✅ Answer delivered — and billed",
    detail: `Billed at ${price.model} list prices: full-price input, cached input and output tokens — summed over every round trip.`,
    log: "DONE     response complete · usage recorded",
  };
}

export function buildScript(sc: ScenarioId, mode: Mode): Script {
  if (sc === "coding" && mode === "unopt") {
    const prompt = "Tests are failing, can you fix it?";
    const b = build(
      [
        ["Copilot system prompt", 3000, "Copilot's own instructions. Sent with every message."],
        ["built-in tool definitions", 4000, "Descriptions of read-file, terminal, search… so the model knows what it can ask for."],
        ["3 MCP servers (GitHub, Jira, Playwright)", 18000, "Every tool of every enabled MCP server — even though this task needs none of them.", true],
        ["AGENTS.md (long)", 6000, "A 6,000-token instruction file, re-sent with every message.", true],
        ["3 open editor files", 9000, "Files open in your editor get attached as context.", true],
        ["chat history (long session)", 25000, "Two hours of earlier conversation in the same chat. All of it, every time.", true],
      ],
      9
    );
    let c = b.ctx;
    const steps: JStep[] = [typed(prompt, 9), ...b.steps];
    steps.push(...round(1, 4, c, 19500, { tokens: 45, kind: "tool", text: '→ run_in_terminal("npm test")\n' }, "An MCP server was switched on mid-session, so only part of the prefix matches."));
    c += 45 + 24000;
    steps.push(...tool("terminal", "💻 Terminal: npm test — the FULL output", "713 lines of test output, mostly passing tests. All 24,000 tokens go back to the model.", "TERMINAL npm test → 713 lines · 24,000 tokens", c, true));
    steps.push(...round(2, 4, c, c - 24000, { tokens: 50, kind: "tool", text: '→ github.search_issues("cart test failing")\n' }));
    c += 50 + 5500;
    steps.push(...tool("mcp", "🔌 GitHub MCP: searching issues", "The vague prompt makes the model go looking for context. 5,500 tokens of issue JSON come back.", "MCP      github.search_issues → 12 issues · 5,500 tokens", c, true));
    steps.push(...round(3, 4, c, c - 5500, { tokens: 40, kind: "tool", text: '→ read_file("src/cart.ts")\n' }));
    c += 40 + 3500;
    steps.push(...tool("files", "📁 Files: read the whole file", "It doesn't know which function, so it reads all of cart.ts: 3,500 tokens.", "FILES    read cart.ts (whole file) · 3,500 tokens", c));
    steps.push(...round(4, 4, c, c - 3500, { tokens: 1400, kind: "answer", text: "I found several issues and refactored the cart module for clarity. First, let me explain the overall architecture… [patch to 3 functions + a new helper class + 6 paragraphs of explanation]" }));
    steps.push(finish(SONNET));
    return { prompt, price: SONNET, steps, perDay: 40, perDayLabel: "40 tasks/day per developer" };
  }

  if (sc === "coding") {
    const prompt = "In cart.ts, formatPrice(1905) returns $19.5 not $19.05. Fix formatPrice only. Proof: TASK S passes.";
    const b = build(
      [
        ["Copilot system prompt", 3000, "Copilot's own instructions. Same as always — and cached."],
        ["built-in tool definitions", 4000, "Built-in tools only. No MCP servers this repo doesn't need."],
        ["AGENTS.md (lean)", 300, "A 300-token instruction file with only the rules the model doesn't already follow."],
      ],
      45
    );
    let c = b.ctx;
    const steps: JStep[] = [typed(prompt, 45), ...b.steps];
    steps.push(...round(1, 3, c, 7000, { tokens: 40, kind: "tool", text: '→ read_file("cart.ts", lines 1-20)\n' }, "Same tools and system prompt as the last session → the stable start is reused."));
    c += 40 + 260;
    steps.push(...tool("files", "📁 Files: read only the named function", "The prompt named the file and function, so it reads 20 lines: 260 tokens.", "FILES    read cart.ts L1-20 · 260 tokens", c));
    steps.push(...round(2, 3, c, c - 260, { tokens: 40, kind: "tool", text: '→ run_in_terminal("npm run exercises")\n' }));
    c += 40 + 180;
    steps.push(...tool("terminal", "💻 Terminal via RTK: only the failures", "RTK filters the test output: the 3 failing lines instead of 713. 180 tokens.", "TERMINAL npm run exercises (rtk) → 3 lines · 180 tokens", c));
    steps.push(...round(3, 3, c, c - 180, { tokens: 220, kind: "answer", text: "Fixed formatPrice: pad cents to 2 digits (`String(c).padStart(2, \"0\")`). TASK S passes. Not touched: other tests." }));
    steps.push(finish(SONNET));
    return { prompt, price: SONNET, steps, perDay: 40, perDayLabel: "40 tasks/day per developer" };
  }

  if (mode === "unopt") {
    const prompt = "Hi, I returned my shoes two weeks ago and still haven't got my refund for order 4521, can you check?";
    const steps: JStep[] = [typed(prompt, 25, "your support agent")];
    const b = build(
      [
        ["system prompt + timestamp at the top", 2500, "“Current time: 14:03:27…” at the very top — it changes every request, so the cache never matches.", true],
        ["all 16 tool definitions", 2880, "Billing, delivery, account, technical… all 16 tools on every request.", true],
        ["full returns policy document", 1800, "The whole policy, pasted in every time.", true],
      ],
      25
    );
    steps.push(...b.steps);
    let c = b.ctx + 6000;
    steps.push({ node: "vectordb", secs: 0.4, ctx: c, title: "🗂️ Vector DB: RAG search — top 10 chunks", detail: "The question is embedded and searched against 50,000 help-centre chunks. The top 10 are pasted in: 6,000 tokens, most irrelevant.", log: "VECTORDB embed query → search 50k chunks → top-10 · 6,000 tokens", waste: true });
    c += 1200;
    steps.push({ node: "client", secs: 0.05, ctx: c, title: "Building the request: + chat history", detail: "The earlier conversation with this customer.", log: "CLIENT   + chat history                        1,200 tok" });
    steps.push(...round(1, 2, c, 0, { tokens: 30, kind: "tool", text: "→ get_order(4521)\n" }, "no cache_control, and the timestamp changes the first line"));
    c += 30 + 1800;
    steps.push(...tool("db", "🗄️ Your database: get_order(4521)", "The raw order JSON — every field, every nested object: 1,800 tokens.", "DB       get_order(4521) → raw JSON · 1,800 tokens", c, true));
    steps.push(...round(2, 2, c, 0, { tokens: 450, kind: "answer", text: "Hello! Thank you so much for reaching out, and I completely understand how frustrating it must be to wait for a refund. I've looked into your order #4521 in detail… [long, friendly, 450 tokens]" }, "the cache is still never used"));
    steps.push(finish(OPUS));
    return { prompt, price: OPUS, steps, perDay: 10000, perDayLabel: "10,000 support chats/day" };
  }

  const prompt = "Hi, I returned my shoes two weeks ago and still haven't got my refund for order 4521, can you check?";
  const steps: JStep[] = [typed(prompt, 25, "your support agent")];
  steps.push({ node: "local", secs: 0.05, title: "🧩 Local NLP: extract order #4521 + intent “refund status”", detail: "Named-entity recognition and rules run on your own server in milliseconds. 0 LLM tokens.", log: "LOCAL    NER → order=4521 · intent=refund_status (0 tokens)" });
  steps.push({ node: "local", secs: 0.03, title: "🧩 Answer cache: checked — order-specific, so no reuse", detail: "Generic questions (“what is your refund policy?”) would be answered from cache here for 0 tokens.", log: "LOCAL    semantic cache → miss (order-specific)" });
  steps.push({ node: "gpu", secs: 0.2, full: 60, out: 2, gpu: 20, tps: 60, title: "🔀 Router: tiny model says “simple”", detail: "A small, cheap model classifies the request → it goes to the small model, not the flagship.", log: "ROUTER   haiku-5-5 → simple (60 in / 2 out)" });
  const b = build(
    [
      ["system prompt (stable, cached)", 600, "Short, no timestamp — so it matches the cache on every request."],
      ["3 billing tools only", 540, "The classifier said “billing”, so only 3 tools are sent."],
    ],
    25
  );
  steps.push(...b.steps);
  let c = b.ctx + 500;
  steps.push({ node: "vectordb", secs: 0.3, ctx: c, title: "🗂️ Vector DB: top 2 relevant sentences", detail: "Same search, but only the 2 sentences about refund timing are sent: 500 tokens.", log: "VECTORDB top-2 sentences · 500 tokens" });
  steps.push(...round(1, 2, c, 1140, { tokens: 30, kind: "tool", text: "→ get_order(4521)\n" }, "System prompt and tools are identical to every other request."));
  c += 30 + 600;
  steps.push(...tool("db", "🗄️ Your database: get_order(4521) as TOON", "Only the needed fields, in a compact format: 600 tokens.", "DB       get_order(4521) → TOON · 600 tokens", c));
  steps.push(...round(2, 2, c, c - 630, { tokens: 120, kind: "answer", text: "Your refund for order #4521 was issued on 3 Dec and reaches your card within 5 business days — by 10 Dec at the latest." }));
  steps.push(finish(HAIKU));
  return { prompt, price: HAIKU, steps, perDay: 10000, perDayLabel: "10,000 support chats/day" };
}

export function costOf(p: Price, full: number, cached: number, out: number) {
  return (full * p.inp + cached * p.cached + out * p.out) / 1e6;
}
