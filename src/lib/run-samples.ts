// Sample requests for the run-time agent. Each one shows off a different technique.
const regions = ["North", "South", "East", "West"];
const channels = ["web", "app", "store"];
const orders = Array.from({ length: 24 }, (_, i) => ({
  orderId: `ORD-${1001 + i}`,
  region: regions[i % 4],
  channel: channels[i % 3],
  amountUsd: 40 + ((i * 37) % 210),
  status: i % 5 === 0 ? "refunded" : "delivered",
  refundReason: i % 5 === 0 ? (i % 2 ? "damaged in transit" : "late delivery") : null,
}));

export const RUN_SAMPLES: { id: string; label: string; shows: string; text: string }[] = [
  {
    id: "chatty",
    label: "💬 Chatty question",
    shows: "Compression + output style",
    text: "Hi there! I hope you're doing well today. I was wondering if you could possibly help me out with something. I'm working on a Next.js project and, honestly, I'm a bit confused. Could you please explain to me, in simple terms, what the difference is between server components and client components, and when I should use each one? Thanks so much in advance, I really appreciate it!",
  },
  {
    id: "json",
    label: "📦 JSON data (24 orders)",
    shows: "TOON",
    text: `Which region has the highest refund rate, and what is the most common refund reason there? Answer in 2 lines.\n\n\`\`\`json\n${JSON.stringify(orders, null, 2)}\n\`\`\``,
  },
  {
    id: "simple",
    label: "🪶 Simple task",
    shows: "Auto routing → small model",
    text: "Rename the variable tmp to total: let tmp = price * qty; return tmp;",
  },
  {
    id: "complex",
    label: "🧠 Complex task",
    shows: "Auto routing → strong model",
    text: "Design a token budget system for a multi-agent customer-support platform: per-tenant monthly budgets, per-request limits, graceful degradation to smaller models when a tenant is near its limit, and an audit trail. Give the data model, the request flow and the main failure modes.",
  },
];
