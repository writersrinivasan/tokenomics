import Handoff from "@/components/Handoff";
import { LaneBanner } from "@/components/LaneBadge";

const OPTIONS = [
  {
    emoji: "🏃",
    name: "A. Keep going",
    how: "Just keep chatting. When the chat fills up (Copilot CLI: about 80%), Copilot summarises it for you automatically.",
    good: "Zero effort.",
    risk: "You don't choose what's kept. It can kick in mid-task, and a finished compaction can't be undone.",
    when: "Short tasks that will finish soon.",
    color: "from-rose-400 to-orange-500",
  },
  {
    emoji: "🗜️",
    name: "B. Compact it yourself",
    how: "Type /compact (optionally with a focus: “/compact focus on the pricing decisions”) at a natural break.",
    good: "You pick the moment and the focus. Same chat continues.",
    risk: "Still a summary the agent writes; old noise can survive.",
    when: "Same task continues, you just hit a milestone.",
    color: "from-amber-300 to-yellow-500",
  },
  {
    emoji: "🤝",
    name: "C. Handoff note + new chat",
    how: "Write a short note — goal, current state, decisions, next step — then start a fresh chat and paste it in.",
    good: "You control exactly what carries over. Smallest, cleanest context.",
    risk: "Takes a minute (this page makes it 10 seconds).",
    when: "Long sessions, end of day, switching person or tool, or the agent seems confused.",
    color: "from-emerald-400 to-cyan-500",
  },
];

export default function HandoffPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-4">
        <p className="text-sm font-bold text-cyan-200">Module 4 · Context compaction and session handoffs</p>
        <h1 className="text-3xl font-black">
          Don&apos;t drag a 60-turn chat around. <span className="rainbow-text">Hand it off.</span>
        </h1>
        <LaneBanner lane="build">
          this page saves tokens your <b>coding agent</b> (Copilot) spends while you develop.
        </LaneBanner>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-black/25 p-4">
            <h2 className="font-black">😩 The problem</h2>
            <p className="mt-1 text-sm text-white/80">
              A coding agent has no memory between messages. So on <b>every</b> new message it re-sends the{" "}
              <b>whole chat so far</b> — every question, every file it read, every test log, every dead end. By message 40
              you pay for 39 messages of history again, and the agent gets distracted by old, already-solved problems.
            </p>
          </div>
          <div className="rounded-2xl bg-black/25 p-4">
            <h2 className="font-black">🏥 Think of a hospital shift change</h2>
            <p className="mt-1 text-sm text-white/80">
              The night doctor doesn&apos;t hand over the full 12-hour log. They give a one-page note:{" "}
              <b>what we&apos;re treating, how the patient is now, what we decided, what to do next.</b> The next doctor
              starts fresh — and better informed. A <b>handoff note</b> does the same for your coding agent.
            </p>
          </div>
        </div>

        <div>
          <h2 className="font-black">🔀 When a chat gets long, you have three options</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {OPTIONS.map((o) => (
              <div key={o.name} className={`rounded-2xl bg-gradient-to-br ${o.color} p-[1.5px]`}>
                <div className="h-full rounded-2xl bg-[#140f2e]/92 p-4 text-sm">
                  <div className="text-2xl">{o.emoji}</div>
                  <h3 className="mt-1 font-black">{o.name}</h3>
                  <p className="mt-1 text-white/80">{o.how}</p>
                  <p className="mt-2 text-xs"><b className="text-emerald-300">👍 Good:</b> {o.good}</p>
                  <p className="mt-1 text-xs"><b className="text-rose-300">⚠️ Risk:</b> {o.risk}</p>
                  <p className="mt-1 text-xs"><b className="text-yellow-200">🕐 Use when:</b> {o.when}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-white/70">
            This page does <b>option C</b> for you: paste a long session, and a small AI agent writes the handoff note.
          </p>
        </div>
      </section>
      <Handoff />
    </div>
  );
}
