"use client";

import { useState } from "react";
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

type View = "last" | "next";

export default function RepoMap(props: {
  next: Set<string>; // repos the current step-3 setting will use
  last: Set<string> | null; // repos the most recent run used
  lastLabel?: string;
  notes: Record<string, string>; // what each repo did in the most recent run (this visit only)
  canToggle: (id: string) => boolean;
  onToggle: (id: string) => void;
}) {
  const [picked, setView] = useState<View | null>(null);
  // Default to the last run once one exists (runs load from the browser after the first render).
  const view: View = picked ?? (props.last ? "last" : "next");
  const showing = view === "last" && props.last ? props.last : props.next;
  const live = REPOS.filter((r) => showing.has(r.id)).length;
  const toggle = (id: string) => {
    props.onToggle(id);
    setView("next");
  };

  return (
    <section id="step-8" className="glass scroll-mt-40 p-5">
      <Step n={8} title={`🗺️ Which repos did the work? All ${REPOS.length} repos on one request's journey`}>
        Each column is one stage a request passes through, left to right. Each card is an open-source repo that saves tokens at
        that stage.
      </Step>

      {/* HOW TO USE */}
      <div className="mt-4 grid gap-2 md:grid-cols-3">
        <HowTo n="①" title="Look" text="🟢 green cards = repos that saved tokens in the run you picked below. Read what each one did." />
        <HowTo n="②" title="Try one" text="Click a ⚪ white card to switch that technique ON (click a green one to switch it off). Then Run again in step 4 and compare in step 7." />
        <HowTo n="③" title="Take home" text="🛠️ blue cards don't run here — they work inside Copilot / your IDE. Open them with ↗ and note the ones that fit your team." />
      </div>

      {/* VIEW SWITCH */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold">Show:</span>
        <button
          disabled={!props.last}
          onClick={() => setView("last")}
          className={`rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-40 ${view === "last" && props.last ? "bg-yellow-300 text-black" : "bg-white/10 hover:bg-white/20"}`}
        >
          🔍 Your last run {props.lastLabel ? `(${props.lastLabel})` : props.last ? "" : "— run one first"}
        </button>
        <button
          onClick={() => setView("next")}
          className={`rounded-full px-3 py-1.5 text-xs font-bold ${view === "next" ? "bg-yellow-300 text-black" : "bg-white/10 hover:bg-white/20"}`}
        >
          🎛️ Your next run (step-3 setting)
        </button>
        <span className="ml-auto rounded-xl bg-gradient-to-br from-emerald-500/40 to-cyan-500/30 px-3 py-1.5 text-sm">
          <b className="font-mono text-yellow-200">{live}/{REPOS.length}</b> repos {view === "last" ? "worked in your last run" : "will run next"}
        </span>
      </div>
      {live <= 1 && (
        <p className="mt-2 rounded-lg bg-white/10 p-2 text-xs text-white/80">
          Only 📏 tiktoken is on: that&apos;s ⬜ <b>Baseline</b>. The agent just counts tokens and saves nothing. Click ✨ Optimised in
          step 3, or click white cards below, to switch savings on.
        </p>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map((s, i) => (
          <div key={s.title} className="rounded-2xl bg-black/30 p-3">
            <div className="flex items-center text-[10px] font-bold uppercase tracking-wide text-white/50">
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
                const on = showing.has(id);
                const clickable = props.canToggle(id);
                const kind = on ? "on" : r.inApp ? "off" : "ide";
                const style =
                  kind === "on"
                    ? "bg-emerald-500/25 ring-2 ring-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                    : kind === "off"
                      ? "bg-white/5 ring-1 ring-white/30"
                      : "bg-sky-500/10 ring-1 ring-sky-300/30";
                const note = view === "last" && on ? props.notes[id] : undefined;
                return (
                  <div
                    key={id}
                    role={clickable ? "button" : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    onClick={clickable ? () => toggle(id) : undefined}
                    onKeyDown={clickable ? (e) => e.key === "Enter" && toggle(id) : undefined}
                    title={`${r.what}\n\n✅ Best for: ${r.bestFor}\n⛔ Skip when: ${r.notFor}\n\nInstall: ${r.install}`}
                    className={`rounded-lg p-2 transition ${style} ${clickable ? "cursor-pointer hover:bg-white/15" : ""}`}
                  >
                    <div className="flex items-center gap-1 text-xs font-bold">
                      <span>{kind === "on" ? "🟢" : kind === "off" ? "⚪" : "🛠️"}</span>
                      <span className="truncate">{r.name}</span>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="ml-auto shrink-0 rounded px-1 text-[10px] text-white/60 hover:bg-white/20 hover:text-white"
                        aria-label={`Open ${r.name} on GitHub`}
                      >
                        ↗
                      </a>
                    </div>
                    <div className="mt-0.5 text-[10px] leading-tight text-yellow-200/90">{r.claim}</div>
                    {note && <div className="mt-1 rounded bg-emerald-400/20 px-1.5 py-0.5 text-[10px] text-emerald-50">✅ {note}</div>}
                    {clickable && (
                      <div className="mt-1 text-[9px] font-semibold text-white/55">
                        {props.next.has(id) ? "click to switch OFF for next run" : "click to switch ON for next run"}
                      </div>
                    )}
                    {kind === "ide" && <div className="mt-1 text-[9px] text-sky-200/70">use in Copilot / your IDE</div>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-sm ring-1 ring-emerald-300/30">
        <b>💡 The point:</b> no single repo saves everything. Each one works at one stage. You get the big savings by
        stacking one per stage that fits your situation. Not sure which fit yours? Step 9 (Tool advisor) picks for you.{" "}
        <span className="text-white/60">Savings shown are each project&apos;s own claims; measure on your own work.</span>
      </p>
    </section>
  );
}

function HowTo({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="rounded-xl bg-yellow-300/10 p-3 ring-1 ring-yellow-300/30">
      <p className="text-sm font-black text-yellow-200">
        {n} {title}
      </p>
      <p className="mt-0.5 text-xs text-white/80">{text}</p>
    </div>
  );
}
