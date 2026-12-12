// The core idea of the course: there are TWO token bills.
export type Lane = "build" | "run" | "both";

export const LANES = {
  build: {
    emoji: "🛠️",
    name: "Build-time tokens",
    short: "Build-time",
    who: "Your coding agent (GitHub Copilot) while you develop",
    paidBy: "Your Copilot plan — GitHub AI Credits",
    when: "Every prompt, file read, test run and tool call during development",
    levers: "Targeted prompts · smallest context · right model · compaction & handoffs · lean tools/skills/MCP · Graphify",
    color: "from-sky-400 to-indigo-500",
    chip: "bg-sky-500/25 text-sky-100 ring-sky-300/40",
  },
  run: {
    emoji: "⚙️",
    name: "Run-time tokens",
    short: "Run-time",
    who: "The AI agent you built, every time it processes a request",
    paidBy: "Your API bill — OpenAI, Anthropic, Groq (per token)",
    when: "Every user request, in production, forever",
    levers: "Routing · caching · prompt compression · compact data (TOON) · shorter outputs · token budgets",
    color: "from-amber-400 to-pink-500",
    chip: "bg-amber-500/25 text-amber-100 ring-amber-300/40",
  },
  both: {
    emoji: "🔁",
    name: "Both bills",
    short: "Both",
    who: "Applies while building and in production",
    paidBy: "Both",
    when: "",
    levers: "",
    color: "from-emerald-400 to-cyan-500",
    chip: "bg-emerald-500/25 text-emerald-100 ring-emerald-300/40",
  },
} as const;
