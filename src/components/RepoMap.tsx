"use client";

import { REPOS, repoById } from "@/lib/repos";
import { Step } from "./LaneBadge";

// Where each repo acts in the life of one request. Covers every repo in the catalog.
const STAGES: { emoji: string; title: string; question: string; ids: string[] }[] = [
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

export default function RepoMap({ active }: { active: Set<string> }) {
  const live = REPOS.filter((r) => active.has(r.id)).length;
  const wired = REPOS.filter((r) => r.inApp).length;

  return (
    <section id="step-8" className="glass scroll-mt-40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <Step n={8} title={`🗺️ Which repos did the work? All ${REPOS.length}, on one request's journey`}>
            Read left to right: the life of one request. 🟢 chips are the repos your current step-3 setting uses, so switch
            between Baseline and Optimised and watch them light up. Hover a chip for when to use it; click to open the repo.
          </Step>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500/40 to-cyan-500/30 px-4 py-2 text-center">
          <div className="font-mono text-2xl font-black text-yellow-200">
            {live}/{REPOS.length}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wide">running in your next request</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
        <span className="rounded-full bg-emerald-500/30 px-2 py-0.5 ring-1 ring-emerald-300">🟢 ON — runs in your next request</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 ring-1 ring-white/30">⚪ Built into this app, switched off ({wired} in total)</span>
        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 ring-1 ring-sky-300/40">🛠️ Coding-agent tool — same idea, used in Copilot / your IDE</span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map((s, i) => (
          <div key={s.title} className="relative rounded-2xl bg-black/30 p-3">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-white/50">
              <span>stage {i + 1}</span>
              {i < STAGES.length - 1 && <span className="ml-auto hidden xl:inline">→</span>}
            </div>
            <p className="font-black">
              {s.emoji} {s.title}
            </p>
            <p className="text-[11px] text-white/60">{s.question}</p>
            <div className="mt-2 space-y-1.5">
              {s.ids.map((id) => {
                const r = repoById(id);
                if (!r) return null;
                const on = active.has(id);
                const style = on
                  ? "bg-emerald-500/25 ring-2 ring-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                  : r.inApp
                    ? "bg-white/5 ring-1 ring-white/25"
                    : "bg-sky-500/10 ring-1 ring-sky-300/30";
                const badge = on ? "🟢" : r.inApp ? "⚪" : "🛠️";
                return (
                  <a
                    key={id}
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    title={`${r.what}\n\n✅ Best for: ${r.bestFor}\n⛔ Skip when: ${r.notFor}\n\nInstall: ${r.install}`}
                    className={`block rounded-lg p-2 transition hover:bg-white/15 ${style}`}
                  >
                    <div className="flex items-center gap-1 text-xs font-bold">
                      <span>{badge}</span>
                      <span className="truncate">{r.name}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] leading-tight text-yellow-200/90">{r.claim}</div>
                    {r.inApp && <div className="mt-0.5 text-[9px] text-white/50">here: {r.inApp}</div>}
                  </a>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm ring-1 ring-emerald-300/30">
        <b>💡 The point:</b> no single repo saves everything. Each one works at one stage. You get the big savings by
        stacking one per stage that fits your situation. Not sure which? Use the 🧭 Tool advisor below, or the Situation
        finder in 🧰 Toolbox. <span className="text-white/60">Savings shown are each project&apos;s own claims; measure on your own work.</span>
      </p>
    </section>
  );
}
