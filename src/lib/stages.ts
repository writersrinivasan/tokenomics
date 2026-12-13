// Where each repo acts in the life of one request. Covers every repo in the catalog.
// Shared by the repo map (step 8 of the Run-time agent) and the Repo manuals page.
export const STAGES: { emoji: string; title: string; question: string; ids: string[] }[] = [
  {
    emoji: "🧭",
    title: "Context & memory",
    question: "What does the agent know before it starts?",
    ids: ["graphify", "serena", "claude-context", "repomix", "awesome-copilot", "memory-setup", "claudesidian", "claude-obsidian"],
  },
  { emoji: "🗄️", title: "Cache", question: "Have we answered this before?", ids: ["gptcache"] },
  { emoji: "🔀", title: "Route", question: "Which model is cheap enough?", ids: ["langgraph"] },
  { emoji: "📥", title: "Shrink the input", question: "Can we send fewer tokens?", ids: ["toon", "llmlingua", "headroom", "rtk"] },
  { emoji: "📤", title: "Shrink the output", question: "Can the answer be shorter?", ids: ["caveman", "ponytail"] },
  { emoji: "📏", title: "Measure", question: "What did it cost?", ids: ["tiktoken", "ccusage", "tokless"] },
];
