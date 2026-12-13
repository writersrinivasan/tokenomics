import type { Lane } from "./lanes";

export type AgendaItem = {
  time: string;
  title: string;
  lane: Lane | null;
  doing: string; // what attendees actually do
  page?: { href: string; label: string };
  handsOn: boolean;
};

export const SESSIONS: { name: string; theme: string; items: AgendaItem[] }[] = [
  {
    name: "Session 1 · 0:00 – 1:30",
    theme: "Understand where build-time tokens go, and steer them",
    items: [
      { time: "0:00", title: "Opening: the two token bills", lane: null, doing: "Live: /context on an empty session. Build-time vs run-time explained.", page: { href: "/", label: "Overview" }, handsOn: false },
      { time: "0:08", title: "Module 1 · Tokens and where they go", lane: "build", doing: "How an LLM predicts the next token and why that sets the price. Tokenizer: prose vs code vs logs vs lockfiles. Then 🔬 X-ray: what Copilot sends every turn.", page: { href: "/how-llms-think", label: "🧠 How LLMs think" }, handsOn: true },
      { time: "0:35", title: "Module 2 · Automatic model routing", lane: "both", doing: "Same tasks with Auto, a strong and a small model in Copilot — then see routing inside a run-time agent.", page: { href: "/routing", label: "⚙️ Run-time agent" }, handsOn: true },
      { time: "1:00", title: "Module 3 · Prompting and context engineering", lane: "build", doing: "Vague vs targeted prompts, lean AGENTS.md, filter a 71 KB log to 180 characters.", page: { href: "/xray", label: "🔬 X-ray" }, handsOn: true },
      { time: "1:27", title: "Recap: one change you'll make on Monday", lane: null, doing: "Everyone writes one habit down.", handsOn: false },
    ],
  },
  {
    name: "Session 2 · 1:30 – 3:00",
    theme: "Control long sessions, extend wisely, and measure both bills",
    items: [
      { time: "1:30", title: "Recall", lane: null, doing: "Two people share what they changed at the break.", handsOn: false },
      { time: "1:35", title: "Module 4 · Compaction and session handoffs", lane: "build", doing: "Continue a long session three ways: keep going, /compact, new chat + handoff note.", page: { href: "/handoff", label: "🤝 Handoff" }, handsOn: true },
      { time: "2:00", title: "Module 5 · Skills, plugins and MCP servers", lane: "build", doing: "Measure context with and without MCP servers and skills. Remove what you don't use.", page: { href: "/xray", label: "🔬 X-ray" }, handsOn: true },
      { time: "2:22", title: "Module 6 · Graphify and agent workflows", lane: "both", doing: "Graph vs grep. Subagents, bounded loops, short tool output. Pick the right tool per situation.", page: { href: "/resources", label: "🧰 Toolbox" }, handsOn: true },
      { time: "2:42", title: "Module 7 · Measuring token usage", lane: "both", doing: "Tokens, cache hits, cost, model mix and cost per successful task — for both bills.", page: { href: "/routing", label: "⚙️ Run-time agent · step 7" }, handsOn: true },
      { time: "2:55", title: "Wrap-up and next steps", lane: null, doing: "Seven habits, take-home list, leaderboard winners, feedback.", handsOn: false },
    ],
  },
];
